'use strict';
(() => {
  const T = {
    hi: {
      title: 'स्कैम साथी', check: 'संदेश जाँचें', report: 'मेरे साथ धोखा हुआ', drill: 'अभ्यास',
      back: '← वापस', typeInstead: 'लिखकर बताइए', mic: 'बोलने के लिए दबाइए',
      listening: 'सुन रहा हूँ… बोलिए।',
      prompt: 'संदेश पढ़कर सुनाइए, या बताइए कि फ़ोन पर क्या कहा गया।',
      typePh: 'यहाँ लिखिए', send: '✔ जाँचिए', again: '↻ दोबारा बोलिए', repeat: '🔊 फिर सुनिए',
      working: 'जाँच रहा हूँ… कृपया रुकिए।', heardLabel: 'मैंने सुना: ',
      kyc: '🏦 नकली बैंक KYC कॉल', arrest: '👮 नकली पुलिस वीडियो कॉल', otherDrill: '🎭 दूसरा अभ्यास कीजिए',
      practice: 'PRACTICE / अभ्यास', callerSays: 'कॉलर:',
      soon: 'यह जल्दी आ रहा है। अगर आपके साथ धोखा हुआ है, तो अभी 1930 पर फ़ोन कीजिए।',
      call1930: '📞 1930 पर फ़ोन करें', doneNext: 'हो गया, आगे →', readOut: '🔊 पढ़कर सुनाइए',
      share: '📤 परिवार को भेजिए', home: '🏠 होम', copied: 'कॉपी हो गया। अब परिवार को चिपकाकर भेज सकते हैं।',
      shareFail: 'भेज नहीं पाया। कृपया ऊपर लिखा सारांश दिखाइए या लिख लीजिए।',
      v_scam: '⚠ धोखा लगता है', v_looks_safe: '✔ सुरक्षित लगता है', v_not_sure: '? पक्का नहीं पता', v_help: 'मदद',
      eNoSpeech: 'मुझे आवाज़ सुनाई नहीं दी। कृपया दोबारा कोशिश कीजिए।', bRetry: '🎤 दोबारा कोशिश कीजिए',
      eBlocked: 'माइक बंद है। कृपया लिखकर बताइए, या ब्राउज़र में माइक की अनुमति दीजिए।', bType: '⌨ लिखकर बताइए',
      eUnsupported: 'इस फ़ोन में बोलकर बताना काम नहीं करता। कृपया लिखकर बताइए।',
      eNetwork: 'इंटरनेट की दिक्कत है। कृपया जाँचकर दोबारा कोशिश कीजिए।',
      eServer: 'कुछ गड़बड़ हो गई। कृपया दोबारा कोशिश कीजिए।', bAgain: '↻ दोबारा कोशिश कीजिए',
      noVoice: 'इस फ़ोन में हिंदी आवाज़ नहीं मिली, इसलिए जवाब सिर्फ़ लिखा दिख रहा है। हिंदी आवाज़ जोड़ने के लिए: Settings → Accessibility → Text-to-speech → Install voice data → Hindi',
    },
    en: {
      title: 'Scam Saathi', check: 'Check message', report: 'I was cheated', drill: 'Practice',
      back: '← Back', typeInstead: 'Type instead', mic: 'Tap to speak',
      listening: 'Listening… please speak.',
      prompt: 'Read out the message, or tell me what was said on the call.',
      typePh: 'Type here', send: '✔ Check it', again: '↻ Try again', repeat: '🔊 Repeat',
      working: 'Checking… please wait.', heardLabel: 'I heard: ',
      kyc: '🏦 Fake bank KYC call', arrest: '👮 Fake police video call', otherDrill: '🎭 Try the other drill',
      practice: 'PRACTICE / अभ्यास', callerSays: 'Caller:',
      soon: 'Coming soon. If you have been cheated, call 1930 right now.',
      call1930: '📞 Call 1930', doneNext: 'Done, next →', readOut: '🔊 Read it out',
      share: '📤 Share with family', home: '🏠 Home', copied: 'Copied. You can now paste it and send it to your family.',
      shareFail: 'Could not share. Please show the summary above or write it down.',
      v_scam: '⚠ Looks like a scam', v_looks_safe: '✔ Looks safe', v_not_sure: '? Not sure', v_help: 'Help',
      eNoSpeech: "I didn't hear you. Please try again.", bRetry: '🎤 Try again',
      eBlocked: 'The microphone is blocked. Please type instead, or allow the microphone in your browser.', bType: '⌨ Type instead',
      eUnsupported: 'Speaking does not work on this phone. Please type instead.',
      eNetwork: 'There is an internet problem. Please check and try again.',
      eServer: 'Something went wrong. Please try again.', bAgain: '↻ Try again',
      noVoice: 'No English voice found on this phone, so the answer is shown as text only. To add a voice: Settings → Accessibility → Text-to-speech → Install voice data',
    },
  };
  const TAG = { hi: 'hi-IN', en: 'en-IN' };
  const $ = (id) => document.getElementById(id);
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

  let lang = 'hi';
  try { lang = localStorage.getItem('lang') === 'en' ? 'en' : 'hi'; } catch (e) { /* storage blocked */ }

  let original = null;      // first message text
  let followups = [];       // [{q, a}]
  let pendingQ = null;      // question waiting for an answer
  let lastSpoken = '';
  let netRetried = false;
  let voiceCache = null;
  let errAction = null;
  let recognizing = false;
  let mode = 'check';       // 'check' (A), 'report' (B) or 'drill' (C)
  let drill = null;         // { id, outcomes, stepId, caller, line, lastReply }
  let report = null;        // { facts, qid, steps, lastAnswer, summary }
  const BC = window.B_CONTENT;
  const bQuestion = (id) => BC.questions.find((q) => q.id === id)[lang];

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
    $('listening').textContent = t('listening');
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
    $('prompt').textContent = mode === 'drill' && drill ? drillPrompt() : mode === 'report' && report && report.qid ? bQuestion(report.qid) : (pendingQ || t('prompt'));
    $('urgent-text').textContent = BC.urgent[lang];
    $('urgent-call').textContent = t('call1930');
    $('urgent-next').textContent = t('doneNext');
    $('urgent-repeat').textContent = t('repeat');
    $('read-summary').textContent = t('readOut');
    $('share-summary').textContent = t('share');
    $('summary-home').textContent = t('home');
  }
  function setLang(l) {
    lang = l;
    try { localStorage.setItem('lang', l); } catch (e) { /* ignore */ }
    voiceCache = null;
    stopSpeech();
    if (mode === 'drill' && $('home').hidden && drill) startDrill(drill.id);
    else if (mode === 'report' && $('home').hidden) openReport();
    else if (!$('check').hidden) openCheck();
    else applyLang();
    show('soon', false); show('call1930', false);
  }

  // ---------- speech output ----------
  function stopSpeech() { if ('speechSynthesis' in window) speechSynthesis.cancel(); }

  function loadVoices() {
    if (voiceCache) return Promise.resolve(voiceCache);
    return new Promise((resolve) => {
      const ss = window.speechSynthesis;
      const done = () => { voiceCache = ss.getVoices(); resolve(voiceCache); };
      if (ss.getVoices().length) return done();
      ss.addEventListener('voiceschanged', done, { once: true });
      setTimeout(done, 1500);
    });
  }
  function pickVoice(voices) {
    const norm = (v) => v.lang.replace('_', '-').toLowerCase();
    const want = TAG[lang].toLowerCase();
    return voices.find((v) => norm(v) === want) || voices.find((v) => norm(v).startsWith(lang)) || null;
  }
  // `input` is a string (helper voice) or [{ text, pitch }] segments (caller voice uses a lower pitch).
  async function speak(input) {
    lastSpoken = input;
    const segments = typeof input === 'string' ? [{ text: input, pitch: 1.0 }] : input;
    if (!('speechSynthesis' in window)) { show('novoice', false); return; }
    stopSpeech();
    const voice = pickVoice(await loadVoices());
    if (!voice) { $('novoice').textContent = t('noVoice'); show('novoice', true); return; }
    show('novoice', false);
    // Chrome cuts long utterances, so speak sentence by sentence.
    segments.forEach(({ text, pitch }) => text.split(/\n+/).flatMap((l) => l.split(/(?<=[.!?।])\s+/)).forEach((s) => {
      if (!s.trim()) return;
      const u = new SpeechSynthesisUtterance(s.trim());
      u.voice = voice; u.lang = voice.lang; u.rate = 0.9; u.pitch = pitch;
      speechSynthesis.speak(u);
    }));
  }

  // ---------- screens ----------
  function resetCheck() {
    original = null; followups = []; pendingQ = null; netRetried = false;
    ['heard-box', 'type-box', 'working', 'error', 'result', 'novoice', 'listening', 'drill-repeat'].forEach((i) => show(i, false));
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
  }

  function showError(key, btnKey, action, typingOnly) {
    clearTransient();
    $('error-text').textContent = t(key);
    show('error-btn', !!btnKey);
    if (btnKey) $('error-btn').textContent = t(btnKey);
    errAction = action;
    show('error', true);
    if (typingOnly) openTyping();
    speak(t(key));
  }
  function openTyping() { show('type-box', true); $('typed').focus(); }

  // ---------- speech input ----------
  function listen() {
    if (!SR || recognizing) return;
    clearTransient();
    stopSpeech();
    show('listening', true);
    const rec = new SR();
    rec.lang = TAG[lang];
    rec.continuous = false;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    let heard = '';
    let err = null;
    recognizing = true;
    rec.onresult = (e) => { heard = Array.from(e.results).map((r) => r[0].transcript).join(' ').trim(); };
    rec.onerror = (e) => { err = e.error; };
    rec.onend = () => { // always finalise here, even if onresult never fired
      recognizing = false;
      show('listening', false);
      if (err === 'not-allowed' || err === 'service-not-allowed') {
        return showError('eBlocked', 'bType', openTyping, true); // never retry
      }
      if (err === 'network') {
        if (!netRetried) { netRetried = true; return listen(); }
        return showError('eNetwork', 'bRetry', () => { netRetried = false; listen(); });
      }
      if (heard) { showHeard(heard); return; }
      showError('eNoSpeech', 'bRetry', listen); // no-speech, aborted, or silence
    };
    try { rec.start(); } catch (e) { recognizing = false; showError('eUnsupported', null, null, true); }
  }
  function showHeard(text) {
    clearTransient();
    $('heard').textContent = t('heardLabel') + text;
    $('heard').dataset.text = text;
    show('heard-box', true);
  }

  // ---------- server ----------
  function submit(text) {
    text = text.trim();
    if (!text) return;
    if (mode === 'report') return submitReport(text);
    if (mode === 'drill') return submitDrill(text);
    if (original === null) original = text; else followups.push({ q: pendingQ, a: text });
    pendingQ = null;
    callServer();
  }
  async function callServer() {
    clearTransient(); show('type-box', false); showInputControls(false);
    show('working', true);
    let r;
    try {
      const res = await fetch('/api/check', {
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
      pendingQ = r.question;
      $('prompt').textContent = r.question;
      showInputControls(true);
      $('typed').value = '';
      speak(r.spoken);
      return;
    }
    const key = r.kind === 'help' ? 'v_help' : 'v_' + r.verdict;
    $('verdict').textContent = t(key);
    $('verdict').className = 'verdict ' + (r.kind === 'help' ? 'help' : r.verdict);
    $('spoken').textContent = r.spoken;
    show('result', true);
    speak(r.spoken);
  }

  // ---------- Part B: I was cheated ----------
  // Urgent steps come from the page itself (no network) and are spoken the moment the button is tapped.
  function openReport() {
    mode = 'report';
    report = { facts: {}, qid: null, steps: { called1930: false, calledBank: false }, lastAnswer: null, summary: '' };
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
  function askQuestion(id) {
    report.qid = id;
    $('prompt').textContent = bQuestion(id);
    $('typed').value = '';
    clearTransient(); show('type-box', false);
    showInputControls(true);
    if (!SR) openTyping();
    speak(bQuestion(id));
  }
  function submitReport(text) {
    report.lastAnswer = text;
    callReport();
  }
  async function callReport() {
    clearTransient(); show('type-box', false); showInputControls(false);
    show('working', true);
    let r;
    try {
      const res = await fetch('/api/report', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lang, facts: report.facts, answer: report.lastAnswer, question_id: report.qid, steps: report.steps }),
      });
      if (!res.ok) throw new Error('server');
      r = await res.json();
    } catch (e) {
      return showError(e.message === 'server' ? 'eServer' : 'eNetwork', 'bAgain', callReport);
    }
    show('working', false);
    report.facts = r.facts;
    if (r.next_question_id) return askQuestion(r.next_question_id);
    report.summary = r.summary;
    $('summary-text').textContent = r.summary;
    show('check', false); show('summary', true);
    speak(r.summary);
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
  const drillPrompt = () => '📞 ' + t('callerSays') + ' ' + drill.caller + '\n' + drill.line;
  async function startDrill(id) {
    mode = 'drill'; stopSpeech();
    ['home', 'urgent', 'summary', 'debrief', 'drill-pick'].forEach((i) => show(i, false));
    show('check', true); show('banner', true);
    resetCheck();
    drill = { id, outcomes: [], stepId: null, caller: '', line: '', lastReply: null };
    clearTransient(); showInputControls(false); show('working', true);
    let r;
    try {
      const res = await fetch('/api/drill', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lang, scenario_id: id }),
      });
      if (!res.ok) throw new Error('server');
      r = await res.json();
    } catch (e) {
      return showError(e.message === 'server' ? 'eServer' : 'eNetwork', 'bAgain', () => startDrill(id));
    }
    show('working', false);
    setCallerLine(r.caller, r.step, [{ text: r.framing, pitch: 1.0 }]);
  }
  function setCallerLine(caller, step, before = []) {
    if (caller) drill.caller = caller;
    drill.stepId = step.id; drill.line = step.line;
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
    clearTransient(); show('type-box', false); showInputControls(false); show('drill-repeat', false);
    show('working', true);
    let r;
    try {
      const res = await fetch('/api/drill', {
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
    showDebrief(r.stop_line, r.debrief);
  }
  function showDebrief(stopLine, text) {
    show('check', false); show('debrief', true);
    $('debrief-text').textContent = (stopLine ? stopLine + '\n\n' : '') + text;
    speak([...(stopLine ? [{ text: stopLine, pitch: 1.0 }] : []), { text, pitch: 1.0 }]);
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
  $('read-summary').onclick = () => speak(report.summary);
  $('share-summary').onclick = shareSummary;
  $('go-drill').onclick = () => { $('drill-pick').hidden = !$('drill-pick').hidden; };
  $('kyc-btn').onclick = () => startDrill('KYC');
  $('arrest-btn').onclick = () => startDrill('ARREST');
  $('drill-other').onclick = () => startDrill(drill.id === 'KYC' ? 'ARREST' : 'KYC');
  $('drill-repeat').onclick = () => speak([{ text: drill.line, pitch: CALLER_PITCH }]);
  $('read-debrief').onclick = () => speak($('debrief-text').textContent);
  $('debrief-home').onclick = goHome;
  $('back').onclick = goHome;
  $('mic').onclick = () => { netRetried = false; listen(); };
  $('again').onclick = () => { netRetried = false; listen(); };
  $('send').onclick = () => submit($('heard').dataset.text || '');
  $('type-instead').onclick = openTyping;
  $('send-typed').onclick = () => submit($('typed').value);
  $('repeat').onclick = () => { if (lastSpoken) speak(lastSpoken); };
  $('error-btn').onclick = () => { show('error', false); if (errAction) errAction(); };

  applyLang();
})();
