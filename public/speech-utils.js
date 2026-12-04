// Pure helpers for speech in the browser. Imported by app.js and by tests/speech-utils.test.js.

export const LISTEN = { idleMs: 1800, noSpeechMs: 8000, capMs: 30000, stopFallbackMs: 1500 };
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
