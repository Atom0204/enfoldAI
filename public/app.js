'use strict';
import { chunkText, pickBestVoice, speechRate, buildTranscript, normalizeNumbers, once, LISTEN, resolveText, APP_VERSION, watchdogDecision, delayBeforeStart } from './speech-utils.js';

(() => {
  const T = {
    hi: {
      title: 'स्कैम साथी', check: 'संदेश जाँचें', report: 'मेरे साथ धोखा हुआ', drill: 'अभ्यास',
      back: '← वापस', typeInstead: 'लिखकर बताइए', mic: 'बोलने के लिए दबाइए',
      listening: 'सुन रहा हूँ… अभी बोलिए', done: '✋ बोल लिया', tapMic: 'भाषा बदल गई। माइक दोबारा दबाइए और बोलिए।', secs: 'सेकंड',
      prompt: 'संदेश पढ़कर सुनाइए, या बताइए कि फ़ोन पर क्या कहा गया।',
      typePh: 'यहाँ लिखिए', send: '✔ जाँचिए', again: '↻ दोबारा बोलिए', repeat: '🔊 फिर सुनिए',
      working: 'जाँच रहा हूँ… कृपया रुकिए।', heardHint: 'मैंने सुना। ग़लत है? छूकर ठीक कीजिए',
      kyc: '🏦 नकली बैंक KYC कॉल', arrest: '👮 नकली पुलिस वीडियो कॉल', otherDrill: '🎭 दूसरा अभ्यास कीजिए',
      practice: 'PRACTICE / अभ्यास', callerSays: 'कॉलर:',
      soon: 'यह जल्दी आ रहा है। अगर आपके साथ धोखा हुआ है, तो अभी 1930 पर फ़ोन कीजिए।',
      helpCheck: '🔍 संदेश जाँचें',
      call1930: '📞 1930 पर फ़ोन करें', doneNext: 'हो गया, आगे →', readOut: '🔊 पढ़कर सुनाइए',
      share: '📤 परिवार को भेजिए', home: '🏠 होम', copied: 'कॉपी हो गया। अब परिवार को चिपकाकर भेज सकते हैं।',
      shareFail: 'भेज नहीं पाया। कृपया ऊपर लिखा सारांश दिखाइए या लिख लीजिए।',
      v_scam: '⚠ धोखा लगता है', v_looks_safe: '✔ सुरक्षित लगता है', v_not_sure: '? पक्का नहीं पता', v_help: 'मदद',
      eNoSpeech: 'मुझे आवाज़ सुनाई नहीं दी। कृपया दोबारा कोशिश कीजिए।', bRetry: '🎤 दोबारा कोशिश कीजिए',
      eBlocked: 'माइक बंद है। कृपया लिखकर बताइए, या ब्राउज़र में माइक की अनुमति दीजिए।', bType: '⌨ लिखकर बताइए',
      eUnsupported: 'इस फ़ोन में बोलकर बताना काम नहीं करता। कृपया लिखकर बताइए।',
      eNetwork: 'इंटरनेट की दिक्कत है। कृपया जाँचकर दोबारा कोशिश कीजिए।',
      eServer: 'कुछ गड़बड़ हो गई। कृपया दोबारा कोशिश कीजिए।', bAgain: '↻ दोबारा कोशिश कीजिए',
      micRestart: 'माइक फिर से चालू कर रहे हैं…',
      eMicStart: 'माइक चालू नहीं हुआ। माइक दोबारा दबाइए, या लिखकर बताइए।',
      noVoice: 'इस फ़ोन में हिंदी आवाज़ नहीं मिली, इसलिए जवाब सिर्फ़ लिखा दिख रहा है। हिंदी आवाज़ जोड़ने के लिए: Settings → Accessibility → Text-to-speech → Install voice data → Hindi। iPhone: Settings → Accessibility → Spoken Content → Voices → Hindi → Enhanced आवाज़ डाउनलोड कीजिए।',
    },
    en: {
      title: 'Scam Saathi', check: 'Check message', report: 'I was cheated', drill: 'Practice',
      back: '← Back', typeInstead: 'Type instead', mic: 'Tap to speak',
      listening: 'Listening… speak now', done: '✋ Done', tapMic: 'Language changed. Tap the mic again and speak.', secs: 's',
      prompt: 'Read out the message, or tell me what was said on the call.',
      typePh: 'Type here', send: '✔ Check it', again: '↻ Try again', repeat: '🔊 Repeat',
      working: 'Checking… please wait.', heardHint: 'I heard this. Wrong? Tap to correct',
      kyc: '🏦 Fake bank KYC call', arrest: '👮 Fake police video call', otherDrill: '🎭 Try the other drill',
      practice: 'PRACTICE / अभ्यास', callerSays: 'Caller:',
      soon: 'Coming soon. If you have been cheated, call 1930 right now.',
      helpCheck: '🔍 Check a message',
      call1930: '📞 Call 1930', doneNext: 'Done, next →', readOut: '🔊 Read it out',
      share: '📤 Share with family', home: '🏠 Home', copied: 'Copied. You can now paste it and send it to your family.',
      shareFail: 'Could not share. Please show the summary above or write it down.',
      v_scam: '⚠ Looks like a scam', v_looks_safe: '✔ Looks safe', v_not_sure: '? Not sure', v_help: 'Help',
      eNoSpeech: "I didn't hear you. Please try again.", bRetry: '🎤 Try again',
      eBlocked: 'The microphone is blocked. Please type instead, or allow the microphone in your browser.', bType: '⌨ Type instead',
      eUnsupported: 'Speaking does not work on this phone. Please type instead.',
      eNetwork: 'There is an internet problem. Please check and try again.',
      eServer: 'Something went wrong. Please try again.', bAgain: '↻ Try again',
      micRestart: 'Starting the mic again…',
      eMicStart: "The mic didn't start. Tap the mic again, or type instead.",
      noVoice: 'No English voice found on this phone, so the answer is shown as text only. To add a voice: Settings → Accessibility → Text-to-speech → Install voice data. iPhone: Settings → Accessibility → Spoken Content → Voices → English → download the Enhanced voice.',
    },
  };
  const TAG = { hi: 'hi-IN', en: 'en-IN' };
  const $ = (id) => document.getElementById(id);
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

  let lang = 'hi';
  try { lang = localStorage.getItem('lang') === 'en' ? 'en' : 'hi'; } catch (e) { /* storage blocked */ }

  let original = null;      // first message text
  let followups = [];       // [{q, a}]
  let pendingQ = null;      // Part A question waiting for an answer: { en, hi }
  let resultData = null;    // Part A answer: { spoken: { en, hi }, ... }
  let lastSpoken = null;    // { input, lang }: the language of the TEXT, never the UI language
  let netRetried = false;
  let voiceCache = null;
  const voiceByLang = {};
  let speakToken = 0;
  let active = null;        // current listening session { stop, abort }
  let resultKey = null;     // verdict label key currently shown (Part A)
  let errKey = null;        // error text key currently shown
  let errAction = null;
  let recognizing = false;
  let mode = 'check';       // 'check' (A), 'report' (B) or 'drill' (C)
  let drill = null;         // { id, outcomes, stepId, caller, line, lastReply }
  let report = null;        // { facts, qid, steps, lastAnswer, summary }
  // fetch wrapper: warn (console only) if the server build differs from this page's build
  async function apiFetch(url, init) {
    const res = await fetch(url, init);
    const v = res.headers.get('X-App-Version');
    if (v !== APP_VERSION) console.warn('Server build differs from this page (server ' + v + ', page ' + APP_VERSION + '). Restart the server and reload.');
    return res;
  }
  const BC = window.B_CONTENT;
  const bQuestion = (id) => BC.questions.find((q) => q.id === id)[lang];
  // Prompt shown/spoken for the current question; the one-off bank-call line (shared details) comes first.
  const bPrompt = () => (report.extra ? `${report.extra[lang]} ${bQuestion(report.qid)}` : bQuestion(report.qid));

  const t = (k) => T[lang][k];
  const show = (id, on) => { $(id).hidden = !on; };

  // ---------- language ----------
  function applyLang() {
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-t]').forEach((el) => { el.textContent = t(el.dataset.t); });
    $('title').textContent = t('title');
    $('mic-label').textContent = t('mic');
    $('send').textContent = t('send');
    $('send-typed').textContent = t('send');
    $('again').textContent = t('again');
    $('repeat').textContent = t('repeat');
    $('typed').placeholder = t('typePh');
    $('working').textContent = t('working');
    $('listen-label').textContent = t('listening');
    $('done-btn').textContent = t('done');
    if (resultKey) $('verdict').textContent = t(resultKey);
    if (errKey) $('error-text').textContent = t(errKey);
    $('heard-hint').textContent = t('heardHint');
    if (resultData) $('spoken').textContent = resolveText(resultData.spoken, lang).text;
    $('soon').textContent = t('soon');
    $('call1930').textContent = t('call1930');
    $('lang-hi').setAttribute('aria-pressed', String(lang === 'hi'));
    $('lang-en').setAttribute('aria-pressed', String(lang === 'en'));
    $('banner').textContent = t('practice');
    $('kyc-btn').textContent = t('kyc');
    $('arrest-btn').textContent = t('arrest');
    $('drill-other').textContent = t('otherDrill');
    $('drill-repeat').textContent = t('repeat');
    $('read-debrief').textContent = t('readOut');
    $('debrief-home').textContent = t('home');
    $('help-check').textContent = t('helpCheck');
    $('help-home').textContent = t('home');
    $('prompt').textContent = mode === 'drill' && drill ? drillPrompt() : mode === 'report' && report && report.qid ? bPrompt() : (pendingQ ? resolveText(pendingQ, lang).text : t('prompt'));
    $('urgent-text').textContent = BC.urgent[lang];
    $('urgent-call').textContent = t('call1930');
    $('urgent-next').textContent = t('doneNext');
    $('urgent-repeat').textContent = t('repeat');
    $('read-summary').textContent = t('readOut');
    $('share-summary').textContent = t('share');
    $('summary-home').textContent = t('home');
  }
  // Switching language never resets or changes the screen: it relabels, and re-speaks only where the
  // screen is a prompt (urgent steps, current question, current caller line).
  function setLang(l) {
    if (l === lang) return;
    lang = l;
    try { localStorage.setItem('lang', l); } catch (e) { /* ignore */ }
    stopSpeech();
    const wasListening = !!active;
    if (active) active.abort();
    applyLang();
    if (wasListening) { $('error-text').textContent = t('tapMic'); errKey = 'tapMic'; show('error-btn', false); show('error', true); }
    if (mode === 'report' && report) {
      if (!$('urgent').hidden) speak(BC.urgent[lang]);
      else if (!$('check').hidden && report.qid) speak(bPrompt());
    } else if (mode === 'drill' && drill && !$('check').hidden && drill.stepId && drill.lines) {
      speak([{ text: drill.lines[lang], pitch: CALLER_PITCH }]);
    }
  }

  // ---------- speech output ----------
  let speakAwait = false;          // a speak() is between stopSpeech() and queueing its utterances
  let lastSpeechEndAt = -Infinity; // when our voice last ended or was cancelled (iOS needs a gap before the mic)
  const isSpeaking = () => speakAwait || ('speechSynthesis' in window && (speechSynthesis.speaking || speechSynthesis.pending));
  function stopSpeech() {
    if (isSpeaking()) lastSpeechEndAt = Date.now();
    speakToken++; speakAwait = false;
    if ('speechSynthesis' in window) speechSynthesis.cancel();
  }
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function loadVoices() {
    if (voiceCache && voiceCache.length) return Promise.resolve(voiceCache);
    return new Promise((resolve) => {
      const ss = window.speechSynthesis;
      const done = () => { voiceCache = ss.getVoices(); resolve(voiceCache); };
      if (ss.getVoices().length) return done();
      ss.addEventListener('voiceschanged', done, { once: true });
      setTimeout(done, 1500);
    });
  }
  // `input` is a string (helper voice) or [{ text, pitch }] segments (caller voice uses a lower pitch).
  async function speak(input, textLang = lang) {
    lastSpoken = { input, lang: textLang };
    const segments = typeof input === 'string' ? [{ text: input, pitch: 1.0 }] : input;
    if (!('speechSynthesis' in window)) { show('novoice', false); return; }
    stopSpeech();
    const token = speakToken;
    speakAwait = true;
    // wait ~150 ms after cancel(): speaking straight after cancel() glitches on iOS WebKit
    const [voices] = await Promise.all([loadVoices(), sleep(150)]);
    if (token !== speakToken) return; // a newer speak() or stop took over
    speakAwait = false;
    if (recognizing) return; // never talk over the mic
    const key = textLang; // the voice follows the language of the text, not the UI
    if (!voiceByLang[key]) voiceByLang[key] = pickBestVoice(voices, textLang, TAG[textLang]);
    const voice = voiceByLang[key];
    if (!voice) { $('novoice').textContent = t('noVoice'); show('novoice', true); return; }
    show('novoice', false);
    const rate = speechRate(navigator.userAgent, navigator.platform, navigator.maxTouchPoints);
    // fewer, longer utterances (<= ~220 chars, split at sentence ends) sound smoother; still short enough for Chrome's cutoff
    segments.forEach(({ text, pitch }) => chunkText(text).forEach((chunk) => {
      const u = new SpeechSynthesisUtterance(chunk);
      u.voice = voice; u.lang = voice.lang; u.rate = rate; u.pitch = pitch;
      u.onend = u.onerror = () => { lastSpeechEndAt = Date.now(); };
      speechSynthesis.speak(u);
    }));
  }

  // ---------- screens ----------
  function resetCheck() {
    if (active) active.abort();
    resultKey = null; errKey = null; resultData = null; $('heard').value = '';
    original = null; followups = []; pendingQ = null; netRetried = false;
    ['heard-box', 'type-box', 'working', 'error', 'result', 'novoice', 'listening', 'drill-repeat', 'help-check', 'help-home'].forEach((i) => show(i, false));
    $('typed').value = '';
  }
  function openCheck() {
    mode = 'check'; report = null; drill = null;
    show('banner', false); show('debrief', false); show('drill-pick', false);
    resetCheck(); stopSpeech();
    show('home', false); show('check', true);
    applyLang();
    showInputControls(true);
    if (!SR) { showError('eUnsupported', null, null, true); }
  }
  function goHome() {
    stopSpeech(); resetCheck();
    show('check', false); show('urgent', false); show('summary', false);
    show('home', true); show('soon', false); show('call1930', false);
    show('debrief', false); show('banner', false); show('drill-pick', false);
    mode = 'check'; report = null; drill = null;
  }
  function showInputControls(on) {
    show('mic', on && !!SR);
    show('type-instead', on);
    if (!on) show('type-box', false);
  }
  function clearTransient() {
    ['heard-box', 'error', 'result', 'working', 'listening', 'novoice'].forEach((i) => show(i, false));
    errKey = null;
  }

  function showError(key, btnKey, action, typingOnly) {
    clearTransient();
    $('error-text').textContent = t(key);
    errKey = key;
    show('error-btn', !!btnKey);
    if (btnKey) $('error-btn').textContent = t(btnKey);
    errAction = action;
    show('error', true);
    if (typingOnly) openTyping();
    speak(t(key));
  }
  function openTyping() { show('type-box', true); $('typed').focus(); }

  // ---------- speech input ----------
  // iOS WebKit's own end-of-speech detection is unreliable, so we run our own: live transcript,
  // a Done button, 1.8 s silence after the first result, 8 s with nothing heard, 30 s hard cap.
  // iOS also often never fires onend and can leave the mic silently dead on the next tap, so: one reused
  // recogniser per language (torn down whenever a session did not end cleanly), a short gap after our own
  // voice, and a watchdog that retries once if no audio event arrives.
  let recog = null;      // { rec, lang, busy }: the current/last recogniser
  let sessionId = 0;     // bumped on every start and finalise; events from older sessions are ignored
  const DEBUG = /[?&]debug=1\b/.test(location.search);
  let dbgBox = null;
  const t0 = Date.now();
  function dbg(msg) {
    if (!DEBUG) return;
    if (!dbgBox) {
      dbgBox = document.createElement('pre');
      dbgBox.id = 'debug-log';
      dbgBox.style.cssText = 'position:fixed;left:0;right:0;bottom:0;margin:0;max-height:28vh;overflow:auto;background:rgba(0,0,0,.85);color:#9f9;font:11px/1.3 monospace;padding:4px 6px;z-index:9999;white-space:pre-wrap';
      document.body.appendChild(dbgBox);
    }
    dbgBox.textContent += ((Date.now() - t0) / 1000).toFixed(2) + 's ' + msg + '\n';
    dbgBox.scrollTop = dbgBox.scrollHeight;
  }
  const HANDLERS = ['onresult', 'onend', 'onerror', 'onstart', 'onaudiostart', 'onsoundstart', 'onspeechstart', 'onspeechend', 'onaudioend', 'onsoundend'];
  function teardownRecognizer() {
    if (!recog) return;
    const r = recog.rec; recog = null;
    HANDLERS.forEach((h) => { r[h] = null; });
    try { r.abort(); } catch (e) { /* ignore */ }
  }
  function getRecognizer(fresh) {
    if (fresh || (recog && recog.lang !== lang)) teardownRecognizer();
    if (!recog) {
      const rec = new SR();
      rec.lang = TAG[lang]; rec.continuous = false; rec.interimResults = true; rec.maxAlternatives = 1;
      recog = { rec, lang, busy: false };
    }
    return recog.rec;
  }
  function listen() {
    if (!SR || recognizing) return;
    clearTransient();
    const delay = delayBeforeStart({ speaking: isSpeaking(), msSinceSpeechEnd: Date.now() - lastSpeechEndAt });
    stopSpeech(); // cancel our own voice so the mic does not pick it up
    if (recog && recog.busy) teardownRecognizer(); // previous session never really ended: release the mic
    $('live').textContent = ''; $('listen-secs').textContent = '0' + t('secs');
    $('listen-label').textContent = t('listening');
    show('listening', true);
    let transcript = '';
    let err = null;
    let gotResult = false;
    let aborted = false;
    let alive = false;      // any audio event or result seen in the current attempt
    let retried = false;
    let micDead = false;    // watchdog gave up
    let ended = false;      // the engine fired onend for the current attempt
    let rec = null;
    let secs = 0;
    let idleTimer; let noSpeechTimer; let capTimer; let tick; let stopTimer; let startTimer; let watchTimer;
    recognizing = true;

    const finalise = once(() => { // exactly once: stop(), onend and the timers can all get here
      recognizing = false; active = null; sessionId++; // later events from this session are stale
      [idleTimer, noSpeechTimer, capTimer, stopTimer, startTimer, watchTimer].forEach(clearTimeout);
      clearInterval(tick);
      if (!ended) teardownRecognizer(); // no clean onend (iOS): do not reuse an instance that may still hold the mic
      show('listening', false);
      if (aborted) return;
      if (err === 'not-allowed' || err === 'service-not-allowed') {
        return showError('eBlocked', 'bType', openTyping, true); // never retry
      }
      if (micDead) return showError('eMicStart', 'bType', openTyping);
      if (err === 'network' && !transcript) {
        if (!netRetried) { netRetried = true; return listen(); }
        return showError('eNetwork', 'bRetry', () => { netRetried = false; listen(); });
      }
      if (transcript) return showHeard(transcript);
      showError('eNoSpeech', 'bRetry', listen); // no-speech, aborted, or silence
    });
    const stop = () => {
      if (!rec) return finalise(); // still in the pre-start gap
      try { rec.stop(); } catch (e) { /* already stopped */ }
      stopTimer = setTimeout(finalise, LISTEN.stopFallbackMs); // iOS may never fire onend
    };
    active = { stop, abort: () => { aborted = true; try { if (rec) rec.abort(); } catch (e) { /* ignore */ } finalise(); } };

    const armNoSpeech = () => { clearTimeout(noSpeechTimer); noSpeechTimer = setTimeout(() => { if (!gotResult) stop(); }, LISTEN.noSpeechMs); };
    const markAlive = (name) => {
      dbg(name);
      if (alive) return;
      alive = true; clearTimeout(watchTimer);
      $('listen-label').textContent = t('listening');
    };
    const onWatchdog = () => {
      const d = watchdogDecision({ alive, elapsedMs: LISTEN.watchdogMs, retried });
      if (d === 'retry') {
        retried = true;
        dbg('watchdog: no audio events, retrying with a fresh recogniser');
        $('listen-label').textContent = t('micRestart');
        sessionId++; teardownRecognizer();
        armNoSpeech();
        beginRec(true);
      } else if (d === 'give_up') {
        dbg('watchdog: still no audio events, giving up');
        micDead = true;
        finalise();
      }
    };
    function beginRec(fresh) {
      if (aborted) return;
      alive = false; ended = false; err = null;
      const mine = ++sessionId;
      const ok = () => mine === sessionId && !aborted;
      const attach = (r) => {
        r.onstart = () => { if (ok()) dbg('start'); };
        r.onaudiostart = () => { if (ok()) markAlive('audiostart'); };
        r.onsoundstart = () => { if (ok()) markAlive('soundstart'); };
        r.onspeechstart = () => { if (ok()) markAlive('speechstart'); };
        r.onspeechend = () => { if (ok()) dbg('speechend'); };
        r.onaudioend = () => { if (ok()) dbg('audioend'); };
        r.onsoundend = null;
        r.onresult = (e) => {
          if (!ok()) return;
          markAlive('result');
          gotResult = true;
          transcript = buildTranscript(e.results); // final + interim
          $('live').textContent = transcript;
          clearTimeout(noSpeechTimer); clearTimeout(idleTimer);
          idleTimer = setTimeout(stop, LISTEN.idleMs);
        };
        r.onerror = (e) => { if (!ok()) return; dbg('error(' + e.error + ')'); err = e.error; };
        r.onend = () => { if (!ok()) return; dbg('end'); ended = true; if (recog) recog.busy = false; finalise(); };
      };
      const tryStart = (isFresh) => {
        rec = getRecognizer(isFresh);
        attach(rec);
        recog.busy = true;
        rec.start();
        dbg('start() called' + (isFresh ? ' (fresh instance)' : ''));
      };
      try {
        try { tryStart(fresh); } catch (e) {
          if (fresh) throw e;
          tryStart(true); // a reused instance refused to start: use a new one
        }
      } catch (e) { finalise(); showError('eUnsupported', null, null, true); return; }
      clearTimeout(watchTimer);
      watchTimer = setTimeout(onWatchdog, LISTEN.watchdogMs);
    }
    const first = () => {
      if (aborted) return;
      armNoSpeech();
      capTimer = setTimeout(stop, LISTEN.capMs);
      tick = setInterval(() => { secs += 1; $('listen-secs').textContent = secs + t('secs'); }, 1000);
      beginRec(false);
    };
    // Speech was playing (or only just ended): give iOS time to switch the audio route back to recording.
    // Otherwise start synchronously inside the tap (user gesture).
    if (delay > 0) startTimer = setTimeout(first, delay); else first();
  }
  function showHeard(text) {
    clearTransient();
    $('heard-hint').textContent = t('heardHint');
    $('heard').value = normalizeNumbers(text); // spoken numbers -> digits; the user can still correct it
    show('heard-box', true);
  }

  // ---------- server ----------
  function submit(text) {
    text = text.trim();
    if (!text) return;
    if (mode === 'report') return submitReport(text);
    if (mode === 'drill') return submitDrill(text);
    if (original === null) original = text; else followups.push({ q: pendingQ ? resolveText(pendingQ, lang).text : '', a: text });
    pendingQ = null;
    callServer();
  }
  async function callServer() {
    clearTransient(); show('type-box', false); showInputControls(false);
    show('working', true);
    let r;
    try {
      const res = await apiFetch('/api/check', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: original, lang, followups }),
      });
      if (!res.ok) throw new Error('server');
      r = await res.json();
    } catch (e) {
      showInputControls(false);
      return showError(e.message === 'server' ? 'eServer' : 'eNetwork', 'bAgain', callServer);
    }
    show('working', false);
    if (r.kind === 'question') {
      pendingQ = r.question ?? r.spoken;
      $('prompt').textContent = resolveText(pendingQ, lang).text;
      showInputControls(true);
      $('typed').value = '';
      { const q = resolveText(pendingQ, lang); speak(q.text, q.lang); }
      return;
    }
    const key = r.kind === 'help' ? 'v_help' : 'v_' + r.verdict;
    resultKey = key;
    $('verdict').textContent = t(key);
    $('verdict').className = 'verdict ' + (r.kind === 'help' ? 'help' : r.verdict);
    resultData = r;
    show('help-check', false); show('help-home', false);
    const shown = resolveText(r.spoken, lang); // never empty: other language, then the fixed not-sure text
    $('spoken').textContent = shown.text;
    show('result', true);
    speak(shown.text, shown.lang);
  }

  // ---------- Part B: I was cheated ----------
  // Urgent steps come from the page itself (no network) and are spoken the moment the button is tapped.
  function openReport() {
    mode = 'report';
    report = { facts: {}, qid: null, situation: undefined, extra: null, steps: { called1930: false, calledBank: false }, lastAnswer: null, summary: '' };
    stopSpeech(); resetCheck();
    ['home', 'check', 'summary'].forEach((i) => show(i, false));
    show('urgent', true);
    applyLang();
    speak(BC.urgent[lang]);
  }
  function startQuestions() {
    stopSpeech();
    report.steps.calledBank = true; // "Done" = the user says they did the urgent steps
    show('urgent', false); show('check', true);
    resetCheck(); // clears input boxes only
    askQuestion(BC.questions[0].id);
  }
  function askQuestion(id, extra = null) {
    report.qid = id;
    report.extra = extra; // fixed bilingual line from the server, spoken before this question only
    $('prompt').textContent = bPrompt();
    $('typed').value = '';
    clearTransient(); show('type-box', false);
    showInputControls(true);
    if (!SR) openTyping();
    speak(bPrompt());
  }
  function submitReport(text) {
    report.lastAnswer = text;
    callReport();
  }
  async function callReport() {
    const reqLang = lang; // the summary comes back in this language even if the UI switches meanwhile
    clearTransient(); show('type-box', false); showInputControls(false);
    show('working', true);
    let r;
    try {
      const res = await apiFetch('/api/report', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lang, facts: report.facts, answer: report.lastAnswer, question_id: report.qid, situation: report.situation, steps: report.steps }),
      });
      if (!res.ok) throw new Error('server');
      r = await res.json();
    } catch (e) {
      return showError(e.message === 'server' ? 'eServer' : 'eNetwork', 'bAgain', callReport);
    }
    show('working', false);
    report.facts = r.facts;
    report.situation = r.situation;
    if (r.help) { // not a fraud report (account problem, or suspicious but no loss): calm help, no fraud questions
      show('type-box', false); showInputControls(false);
      resultData = { spoken: r.help }; resultKey = 'v_help';
      const h = resolveText(r.help, lang);
      $('verdict').textContent = t('v_help'); $('verdict').className = 'verdict calm';
      $('spoken').textContent = h.text;
      show('help-check', (r.situation === 'asked_not_shared' || r.situation === 'no_loss_suspicious')); show('help-home', true);
      show('result', true);
      speak(h.text, h.lang);
      return;
    }
    if (r.next_question_id) return askQuestion(r.next_question_id, r.urgent_extra ?? null);
    report.summary = r.summary; report.summaryLang = reqLang;
    $('summary-text').textContent = r.summary;
    show('check', false); show('summary', true);
    speak(r.summary, reqLang);
  }
  async function shareSummary() {
    const text = report.summary;
    try {
      if (navigator.share) { await navigator.share({ text }); return; }
    } catch (e) {
      if (e && e.name === 'AbortError') return; // user closed the share sheet
    }
    try {
      await navigator.clipboard.writeText(text);
      $('share-note').textContent = t('copied'); show('share-note', true); speak(t('copied'));
    } catch (e) {
      $('share-note').textContent = t('shareFail'); show('share-note', true);
    }
  }

  // ---------- Part C: scam drill ----------
  // Caller lines come from the server script only; the page just speaks them in a lower-pitched voice.
  const CALLER_PITCH = 0.8;
  const drillPrompt = () => '📞 ' + t('callerSays') + ' ' + (drill.callers ? drill.callers[lang] : drill.caller) + '\n' + (drill.lines ? drill.lines[lang] : drill.line);
  async function startDrill(id) {
    mode = 'drill'; stopSpeech();
    ['home', 'urgent', 'summary', 'debrief', 'drill-pick'].forEach((i) => show(i, false));
    show('check', true); show('banner', true);
    resetCheck();
    drill = { id, outcomes: [], stepId: null, caller: '', line: '', lastReply: null };
    clearTransient(); showInputControls(false); show('working', true);
    let r;
    try {
      const res = await apiFetch('/api/drill', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lang, scenario_id: id }),
      });
      if (!res.ok) throw new Error('server');
      r = await res.json();
    } catch (e) {
      return showError(e.message === 'server' ? 'eServer' : 'eNetwork', 'bAgain', () => startDrill(id));
    }
    show('working', false);
    drill.callers = r.callers;
    setCallerLine(r.caller, r.step, [{ text: r.framing, pitch: 1.0 }]);
  }
  function setCallerLine(caller, step, before = []) {
    if (caller) drill.caller = caller;
    drill.stepId = step.id; drill.line = step.line; drill.lines = step.lines;
    $('prompt').textContent = drillPrompt();
    $('typed').value = '';
    clearTransient(); show('type-box', false);
    showInputControls(true);
    show('drill-repeat', true);
    if (!SR) openTyping();
    speak([...before, { text: step.line, pitch: CALLER_PITCH }]);
  }
  function submitDrill(text) { drill.lastReply = text; callDrill(); }
  async function callDrill() {
    const reqLang = lang;
    clearTransient(); show('type-box', false); showInputControls(false); show('drill-repeat', false);
    show('working', true);
    let r;
    try {
      const res = await apiFetch('/api/drill', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lang, scenario_id: drill.id, step_id: drill.stepId, reply: drill.lastReply, outcomes: drill.outcomes }),
      });
      if (!res.ok) throw new Error('server');
      r = await res.json();
    } catch (e) {
      return showError(e.message === 'server' ? 'eServer' : 'eNetwork', 'bAgain', callDrill);
    }
    show('working', false);
    drill.outcomes = r.outcomes;
    if (r.next_step && !r.stop) return setCallerLine(null, r.next_step);
    showDebrief(r.stop_line, r.debrief, reqLang);
  }
  function showDebrief(stopLine, text, textLang) {
    drill.debriefLang = textLang;
    show('check', false); show('debrief', true);
    $('debrief-text').textContent = (stopLine ? stopLine + '\n\n' : '') + text;
    speak([...(stopLine ? [{ text: stopLine, pitch: 1.0 }] : []), { text, pitch: 1.0 }], textLang);
  }

  // ---------- wiring ----------
  $('lang-hi').onclick = () => setLang('hi');
  $('lang-en').onclick = () => setLang('en');
  $('go-check').onclick = openCheck;
  $('go-report').onclick = openReport;
  $('urgent-call').onclick = () => { report.steps.called1930 = true; };
  $('urgent-next').onclick = startQuestions;
  $('urgent-repeat').onclick = () => speak(BC.urgent[lang]);
  $('urgent-back').onclick = goHome;
  $('summary-home').onclick = goHome;
  $('read-summary').onclick = () => speak(report.summary, report.summaryLang || lang);
  $('share-summary').onclick = shareSummary;
  $('go-drill').onclick = () => { $('drill-pick').hidden = !$('drill-pick').hidden; };
  $('kyc-btn').onclick = () => startDrill('KYC');
  $('arrest-btn').onclick = () => startDrill('ARREST');
  $('drill-other').onclick = () => startDrill(drill.id === 'KYC' ? 'ARREST' : 'KYC');
  $('drill-repeat').onclick = () => speak([{ text: drill.lines ? drill.lines[lang] : drill.line, pitch: CALLER_PITCH }]);
  $('read-debrief').onclick = () => speak($('debrief-text').textContent, (drill && drill.debriefLang) || lang);
  $('debrief-home').onclick = goHome;
  $('back').onclick = goHome;
  $('mic').onclick = () => { if (active) { active.stop(); return; } netRetried = false; listen(); }; // tapping again = done
  $('done-btn').onclick = () => { if (active) active.stop(); };
  $('again').onclick = () => { netRetried = false; listen(); };
  $('send').onclick = () => submit($('heard').value || '');
  $('type-instead').onclick = openTyping;
  $('send-typed').onclick = () => submit($('typed').value);
  // Repeat speaks the CURRENT language's text (Part A answers are bilingual), with that language's voice.
  $('help-check').onclick = openCheck;
  $('help-home').onclick = goHome;
  $('repeat').onclick = () => {
    if ((mode === 'check' || mode === 'report') && resultData) { const x = resolveText(resultData.spoken, lang); speak(x.text, x.lang); }
    else if (mode === 'check' && pendingQ) { const x = resolveText(pendingQ, lang); speak(x.text, x.lang); }
    else if (lastSpoken) speak(lastSpoken.input, lastSpoken.lang);
  };
  $('error-btn').onclick = () => { show('error', false); if (errAction) errAction(); };

  applyLang();
})();
