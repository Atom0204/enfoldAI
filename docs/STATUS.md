# Status (2026-12-04)

## Done
- Stage 1: scaffold, safety module, bilingual content, LLM wrapper, Part A backend + frontend.
- Stage 2: filter rewritten to block only requests (see decisions); verdict-specific fixed reasons; Part B (urgent page text, fixed question script, `/api/report`, template summary, read-out/share screen).
- Model layer switched to Gemini (`@google/genai`, `gemini-3.5-flash-lite`).
- Stage 3: filter gaps closed (Hindi question forms, "code"); Part C drill (`/api/drill`, two scenarios in `data/drills.json`, code-built debrief, scenario picker, PRACTICE banner, caller voice pitch 0.8).
- Stage 4 (live-run fixes) done. First live run (flash-lite): A1-A8, B2 and the 4 drill classifier cases all PASS, 1-4 s per call (A8 9 s, B2 full flow 16 s).
- Stage 6: iPhone fixes (listening UI, language switch keeps state, smoother speech). Tested in the built-in browser with a fake recognizer; real iPhone NOT yet re-tested.
- Stage 7: Part A answers are bilingual from the server (language switch swaps text with no model call; Repeat uses the text's own voice); spoken numbers normalised to digits and the transcript is editable. Live (flash-lite): A2, A3, A4, A7, A8, B2 and drill cases pass; A1 passed on a second try after a 503. Latency 1.2-11 s (Gemini load varies).
- Stage 10: Part B question tracks by situation (lost_money, shared_details, clarify; asked_not_shared/service_problem get fixed help). Live (flash-lite) B2, B-frozen-shared, B-frozen-not-shared, B-frozen-unclear all PASS on 2026-12-04; some Part A/C calls hit 429/503 in the same run. UI flow by voice NOT re-tested on a phone.
- Stage 11: iPhone second-tap mic fix (recogniser teardown/reuse, post-speech gap, mic watchdog with one retry). Checked in the built-in browser with a fake recogniser only; real iPhone NOT yet tested: open `?debug=1` on the phone to see the event log (start, audiostart, result, end) and report it.
- Deployed on Render (free web service, auto-deploy from `main`): https://enfoldai-ywpe.onrender.com. Checked 2026-12-04: page loads (HTTP 200, `Cache-Control: no-cache`), `/api/check` returns `help` for "My account is blocked, what do I do?" and `scam` for the SwiftShip courier-fee message.
- `npm test`: 127 tests, stubbed model / fake client only.

## Not verified
- iPhone second-tap microphone fix on a real iPhone (open the live link with `?debug=1` and check the event log).
- `navigator.share` and `tel:1930` on a real phone after the latest changes.
- Hosted build lags `main` until Render finishes its auto-deploy after a push.

## Blockers
- None.

## Next
1. Re-test the second mic tap on the iPhone using the live link with `?debug=1`.
2. Record the demo video and link it in the README.
3. Optional: photo upload (Part A), link checking, rate limiting on API routes.
