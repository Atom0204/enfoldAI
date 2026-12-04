# Changelog

## 2026-12-04
- Stage 1: scaffold (Express + static frontend), `server/safety.js`, `server/content.js`, `server/llm.js`, Part A (`server/partA.js`, `/api/check`), frontend home + Part A screen, `scripts/live-check.js`, `data/samples.json`, tests, docs.
- `/api/report` and `/api/drill` return 501 (not built).

## 2026-12-04 (stage 2)
- Safety filter: block only when a banned term is the object of a request verb; negation must directly precede the verb; descriptions ("asks for your OTP") allowed. UPI/email handles with @ no longer stripped as URLs. Devanagari digits handled.
- Part A: blocked reason now becomes a verdict-specific fixed reason (scam / looks_safe); not_sure keeps the fallback.
- `llm.js`: `buildParams`; no betas/fallbacks for `claude-haiku*` (superseded by the Gemini switch below).
- Part B: `server/partB.js`, `POST /api/report`, `public/b-content.js` (mirror of urgent text and questions), urgent / question / summary screens, `live-check` case B2.

## 2026-12-04 (Gemini switch)
- Model layer moved from Anthropic to Google Gemini at the user's request: `@anthropic-ai/sdk` removed, `@google/genai` added. Only `server/llm.js` changed (same `callModel` contract); FAST_MODE, betas and fallbacks removed.
- Blocked prompts / non-STOP finish / empty text return '' so callers use the safe not_sure reply. 20 s timeout. `.env.example`: `GEMINI_API_KEY`, `MODEL`.
- `tests/llm.test.js` rewritten with an injected fake client; schema keyword test added. `live-check` prints model id and latency.

## 2026-12-04 (stage 3)
- Safety filter: Hindi question forms ("<term> क्या है", बोलिए, लिखिए, पढ़कर सुनाइए) count as requests; "code"/कोड added as banned terms (same request-verb logic).
- Part C: `server/partC.js`, `data/drills.json`, `POST /api/drill`, drill content in `content.js`, picker, PRACTICE banner, debrief screen, caller voice pitch 0.8. `live-check` has classifier cases.

## 2026-12-04 (stage 4)
- Default model `gemini-3.5-flash-lite`; one retry on 503/429 in `llm.js`.
- Part B: Q4 asked if method or app missing; `minutes_ago` rendered as absolute time; first-person `what_happened`.
- Filter: descriptive "pressures/urges you to pay" no longer blocked.
- `live-check` B2 drives answers by question id and prints the full summary.

## 2026-12-04 (stage 5)
- README rewritten to match the current app (Parts A-C, safety, setup, model results, demo script).

## 2026-12-04 (stage 6, iPhone fixes)
- Listening UI: pulsing indicator, seconds counter, live transcript, Done button, own end-of-speech timers (1.8 s silence, 8 s nothing, 30 s cap), finalise-once guard.
- Switching language no longer resets or changes the screen (re-speaks only urgent text, current question, current caller line). Drill responses carry both-language lines.
- Speech: chunks up to ~220 chars, 150 ms after cancel, best-quality voice, rate 1.0 on iOS, iPhone voice tip. Helpers in `public/speech-utils.js` with tests.

## 2026-12-04 (stage 7)
- Part A schema is bilingual (`reason_en/hi`, `question_en/hi`, `help_text_en/hi`); each language filtered in its own language, either blocked -> fallback for both; `spoken: {en, hi}`. Reason must not restate the verdict.
- Page: `speak()` picks the voice by the text's language; Repeat and result re-render in the current language; summary/debrief remember their language.
- `normalizeNumbers` (speech-utils.js): Hindi/English number words and "Paanch000" to digits; also used by the drill digit check. Heard text is an editable textarea.

## 2026-12-04 (stage 8)
- Page accepts old (string) and new ({en, hi}) answer shapes, never renders empty text (other language, then fixed not-sure text); static files are no-cache; /api sends X-App-Version and the page warns on mismatch.

## 2026-12-04 (stage 9)
- Part B: extraction now returns `situation` (lost_money / no_loss_suspicious / service_problem / unclear), decided only by the answer to Q1. service_problem and no_loss_suspicious return `{done:true, help:{en,hi}}` with fixed text from `server/content.js` (`REPORT_HELP`); no more questions, no summary. lost_money / unclear / invalid continue as before.
- Client: calm blue help screen (spoken, language-switch safe), buttons "Check a message" (no-loss only) and "Home". Tests: 7 new (111 total). `live-check` B-help case added (service_problem PASS).

## 2026-12-04 (UI refresh)
- Visual refresh only: navy app bar with segmented language toggle, card-style home buttons, calmer result/urgent/summary cards, practice banner, focus rings, Noto Sans fonts. No JS or behaviour changes.

## 2026-12-04 (Part B question tracks)
- Part B asks questions that fit the situation. Situations: lost_money, shared_details (new), asked_not_shared (renamed from no_loss_suspicious; alias kept), service_problem, unclear. "Frozen account + asked for OTP" is never a service problem.
- Tracks are data (`TRACKS` in `server/content.js`, with `when` conditions); unclear first answers get one `clarify` question and are reclassified; still unclear = lost_money track with the neutral time question "About what time did this happen?".
- shared_details: fixed bank-call urgent line (`urgent_extra`), questions shared_what, time_shared, money_lost, then amount/method only if money_lost is yes, contact, scammer. New facts shared_what, money_lost, contact_channel. Track-specific bilingual summary ("What I shared: OTP (the number itself is not recorded)").
- `/api/report` accepts and returns `situation` (the client carries it). `public/b-content.js` now also mirrors the shared urgent line. Live check: B-frozen-shared, B-frozen-not-shared, B-frozen-unclear, B2.
- Tests: new `tests/partBTracks.test.js`; updated old tests in `partB.test.js` and `api.test.js` (see commit message).
- iPhone mic fix: one reused recogniser per language torn down whenever a session ends without onend, 350 ms gap after our own speech before `start()`, and a 2.5 s mic watchdog (one automatic retry with a fresh instance, then a clear "mic didn't start" message); pure logic `watchdogDecision` / `delayBeforeStart` in `speech-utils.js` (127 tests). Open the app with `?debug=1` to show an on-screen log of recognition events for iPhone testing.

## 2026-12-04 (hosted link)
- Docs: live app link https://enfoldai-ywpe.onrender.com in README (top, phone testing, text API examples, status), STATUS, decisions. README Part B feature line now describes the situation-based questions; test count 127.

## 2026-12-04 (evidence for evaluators)
- New `docs/TEST_RESULTS.md`: real `npm test` (127/127) and `npm run live` results with timings and sample answers.
- README: "Requirements and evidence" table and a safety filter examples table (each example run through the real `filterText`).
- `docs/REQUIREMENTS_TRACEABILITY.md`: stale "NOT yet run" rows replaced with the 2026-12-04 live results and what was hand-tested on a phone.
- `Agents.md` (agent instructions) removed from the repo and gitignored; kept locally.
