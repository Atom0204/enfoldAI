// Pure helpers for speech in the browser. Imported by app.js and by tests/speech-utils.test.js.

export const LISTEN = {
  idleMs: 1800, noSpeechMs: 8000, capMs: 30000, stopFallbackMs: 1500,
  watchdogMs: 2500,  // no audio event this long after start() = the mic is not really listening
  speechGapMs: 400,  // speech that ended more recently than this still holds the audio route (iOS)
  restartDelayMs: 350, // wait this long after cancelling speech before start()
};
export const MAX_CHUNK = 220;

/**
 * Merge sentences into chunks of up to `max` characters. Splits only at sentence ends (and line breaks);
 * a single sentence longer than `max` is split at word boundaries so no utterance gets too long.
 */
export function chunkText(text, max = MAX_CHUNK) {
  const sentences = String(text ?? '').split(/\n+/).flatMap((l) => l.split(/(?<=[.!?।])\s+/)).map((s) => s.trim()).filter(Boolean);
  const pieces = [];
  for (const s of sentences) {
    if (s.length <= max) { pieces.push(s); continue; }
    let cur = '';
    for (const w of s.split(/\s+/)) {
      if (cur && (cur + ' ' + w).length > max) { pieces.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w;
    }
    if (cur) pieces.push(cur);
  }
  const chunks = [];
  let cur = '';
  for (const p of pieces) {
    if (cur && (cur + ' ' + p).length > max) { chunks.push(cur); cur = p; } else cur = cur ? cur + ' ' + p : p;
  }
  if (cur) chunks.push(cur);
  return chunks;
}

const QUALITY = /Enhanced|Premium|Natural|Neural|Google|Siri/i;
const norm = (v) => String(v.lang || '').replace('_', '-').toLowerCase();

/** Best voice for a language: high-quality names first, then exact locale (hi-IN) over any hi-*. null if none. */
export function pickBestVoice(voices, lang, tag) {
  const want = tag.toLowerCase();
  const matching = (voices || []).filter((v) => norm(v) === want || norm(v).startsWith(lang + '-') || norm(v) === lang);
  if (!matching.length) return null;
  const score = (v) => (QUALITY.test(v.name || '') ? 2 : 0) + (norm(v) === want ? 1 : 0);
  return matching.reduce((best, v) => (score(v) > score(best) ? v : best), matching[0]);
}

export function isIOS(ua = '', platform = '', touchPoints = 0) {
  return /iP(hone|ad|od)/.test(ua) || (platform === 'MacIntel' && touchPoints > 1); // iPadOS reports as a Mac
}
export const speechRate = (ua, platform, touchPoints) => (isIOS(ua, platform, touchPoints) ? 1.0 : 0.95);

/**
 * Mic watchdog. `alive` = any of audiostart / soundstart / speechstart / result has fired for this
 * session. Returns 'ok' (alive), 'wait' (still inside the grace period), 'retry' (no audio events after
 * the grace period and no retry yet) or 'give_up' (already retried and still nothing).
 */
export function watchdogDecision({ alive = false, elapsedMs = 0, retried = false } = {}, limitMs = LISTEN.watchdogMs) {
  if (alive) return 'ok';
  if (elapsedMs < limitMs) return 'wait';
  return retried ? 'give_up' : 'retry';
}

/** ms to wait before recognition.start(): 350 while speech is playing or only just ended, else 0 (start synchronously). */
export function delayBeforeStart({ speaking = false, msSinceSpeechEnd = Infinity } = {}) {
  return speaking || msSinceSpeechEnd < LISTEN.speechGapMs ? LISTEN.restartDelayMs : 0;
}

/** Text from every result so far, final and interim (iOS often never marks results final). */
export function buildTranscript(results) {
  return Array.from(results || []).map((r) => (r && r[0] ? r[0].transcript : '')).join(' ').replace(/\s+/g, ' ').trim();
}

/** Run `fn` at most once (stop() + onend + timers can all try to finalise a listening session). */
export function once(fn) {
  let done = false;
  return (...args) => {
    if (done) return undefined;
    done = true;
    return fn(...args);
  };
}

// ---------- spoken numbers -> digits ----------
// iPhone's hi-IN recogniser mixes scripts and number words ("Paanch000", "पाँच हज़ार").
const strip = (w) => w.toLowerCase().normalize('NFD').replace(/़/g, ''); // lowercase, drop nukta (हज़ार = हजार)
const D = 'd'; const M = 'm';
const WORDS = new Map();
const add = (type, value, ...words) => words.forEach((w) => WORDS.set(strip(w), { type, value }));
add(D, 0, 'शून्य', 'zero');
add(D, 1, 'एक', 'ek', 'one');
add(D, 2, 'दो', 'do', 'two');
add(D, 3, 'तीन', 'teen', 'three');
add(D, 4, 'चार', 'char', 'chaar', 'four');
add(D, 5, 'पाँच', 'पांच', 'paanch', 'panch', 'five');
add(D, 6, 'छह', 'छः', 'छे', 'chhe', 'chah', 'chhah', 'six');
add(D, 7, 'सात', 'saat', 'seven');
add(D, 8, 'आठ', 'aath', 'eight');
add(D, 9, 'नौ', 'nau', 'nine');
add(D, 10, 'दस', 'das', 'ten');
add(D, 20, 'बीस', 'bees', 'twenty');
add(D, 50, 'पचास', 'pachaas', 'fifty');
add(M, 100, 'सौ', 'sau', 'hundred');
add(M, 1000, 'हज़ार', 'हजार', 'hazaar', 'hazar', 'thousand');
add(M, 100000, 'लाख', 'lakh', 'laakh', 'lac');

// Words that are also ordinary words are only converted inside a number phrase (see below).
const CURRENCY = new Set(['रुपये', 'रुपए', 'रुपया', 'रुपयों', 'rupees', 'rupee', 'rs', 'inr', '₹'].map(strip));

const LITERAL = /^\d+(\.\d+)?$/;
const GLUED = /^(\D+?)(0{2,})$/u; // Paanch000 -> 5000
const splitToken = (t) => {
  const m = /^([^\p{L}\p{M}\p{N}₹]*)(.*?)([^\p{L}\p{M}\p{N}₹]*)$/su.exec(t); // \p{M}: Devanagari vowel signs
  return { pre: m[1], core: m[2], post: m[3] };
};

function evaluate(run) {
  // run: [{ kind: 'd'|'m'|'n', value }] ('n' = numeric literal)
  if (run.some((r) => r.kind === 'm')) {
    let total = 0; let cur = 0;
    for (const r of run) {
      if (r.kind !== 'm') cur += r.value;
      else if (r.value === 100) cur = (cur || 1) * 100;
      else { total += (cur || 1) * r.value; cur = 0; }
    }
    return String(Math.round(total + cur));
  }
  return run.map((r) => r.value).join(''); // "एक दो तीन चार" -> 1234
}

/**
 * Turn spoken number words into digits: "पाँच हज़ार" -> 5000, "two lakh" -> 200000, "Paanch000" -> 5000,
 * "एक दो तीन चार" -> 1234, "2.5 lakh" -> 250000. Ambiguous words (do, char, nau, das, one...) are only
 * converted inside a number phrase (with a multiplier, or two or more number words in a row, or next to
 * rupees), so "do not share" and "Do you know" stay unchanged.
 */
export function normalizeNumbers(text) {
  const tokens = String(text ?? '').split(/(\s+)/); // keep whitespace
  const parts = tokens.map((tok) => (/^\s+$/.test(tok) || tok === '' ? { ws: tok } : { ...splitToken(tok), raw: tok }));
  const classify = (p) => {
    if (p.ws !== undefined) return null;
    const key = strip(p.core);
    if (LITERAL.test(p.core)) return { kind: 'n', value: Number(p.core), literal: true };
    const w = WORDS.get(key);
    if (w) return { kind: w.type, value: w.value };
    return null;
  };
  // glued forms first
  for (const p of parts) {
    if (p.ws !== undefined) continue;
    const g = GLUED.exec(p.core);
    const w = g && WORDS.get(strip(g[1]));
    if (w && w.type === D) { p.core = String(w.value) + g[2]; p.raw = p.pre + p.core + p.post; }
  }
  const out = [];
  let i = 0;
  while (i < parts.length) {
    const first = classify(parts[i]);
    if (!first) { out.push(parts[i].ws !== undefined ? parts[i].ws : parts[i].raw); i += 1; continue; }
    // collect a run of number tokens separated by single whitespace
    const run = [first]; const idx = [i];
    let j = i;
    while (j + 2 < parts.length && parts[j + 1].ws !== undefined && classify(parts[j + 2])) {
      run.push(classify(parts[j + 2])); idx.push(j + 2); j += 2;
    }
    const wordCount = run.filter((r) => !r.literal).length;
    const hasMult = run.some((r) => r.kind === 'm');
    const hasLiteral = run.some((r) => r.literal);
    const next = parts[j + 2] && parts[j + 1]?.ws !== undefined ? strip(parts[j + 2].core ?? '') : '';
    const prevTok = out.length ? String(out[out.length - 1]).trim() : '';
    const nearCurrency = CURRENCY.has(next) || CURRENCY.has(strip(prevTok.slice(-1)));
    let value = null;
    if (wordCount > 0 && (hasMult || (!hasLiteral && wordCount >= 2))) value = evaluate(run);
    else if (wordCount === 1 && !hasLiteral && nearCurrency) value = String(run[0].value);
    if (value === null) {
      // leave the run untouched
      for (let k = i; k <= j; k += 1) out.push(parts[k].ws !== undefined ? parts[k].ws : parts[k].raw);
    } else {
      out.push(parts[i].pre + value + parts[j].post);
    }
    i = j + 1;
  }
  return out.join('');
}

// ---------- robust rendering of Part A answers ----------
// Bump when the /api response shape changes; the server sends it as X-App-Version, the page warns on mismatch.
export const APP_VERSION = '8';

// Same text as FALLBACK_TEXT in server/content.js (a test checks they match).
export const NOT_SURE_TEXT = {
  en: "I'm not sure. Please ask your family or call 1930.",
  hi: 'मुझे पक्का नहीं पता। अपने परिवार से पूछिए या 1930 पर फ़ोन कीजिए।',
};

/**
 * Pick the text to show and speak from either shape: a plain string (old server) or { en, hi }.
 * Falls back to the other language, then to the fixed "not sure" text. Returns { text, lang } where
 * lang is the language of the returned text (for choosing the voice). Never returns empty text.
 */
export function resolveText(value, lang, fallbacks = NOT_SURE_TEXT) {
  const clean = (v) => (typeof v === 'string' && v.trim() ? v : '');
  if (typeof value === 'string') {
    return clean(value) ? { text: value, lang } : { text: fallbacks[lang], lang };
  }
  const other = lang === 'hi' ? 'en' : 'hi';
  if (clean(value?.[lang])) return { text: value[lang], lang };
  if (clean(value?.[other])) return { text: value[other], lang: other };
  return { text: fallbacks[lang], lang };
}
