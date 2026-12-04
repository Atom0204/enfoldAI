# Status (2026-12-04)

## Done
- Stage 1: scaffold, safety module, bilingual content, LLM wrapper, Part A backend + frontend.
- Stage 2: filter rewritten to block only requests (see decisions); verdict-specific fixed reasons; Part B (urgent page text, fixed question script, `/api/report`, template summary, read-out/share screen).
- Model layer switched to Gemini (`@google/genai`, `gemini-3.6-flash`).
- `npm test`: 60 tests, stubbed model / fake client only.

## Not verified
- Live model behaviour for A and B (no Gemini key): run `npm run live` (A1-A8, B2).
- Real-phone voice input/output, `navigator.share`, Hindi voice availability.
- Part B UI was exercised in the built-in browser with a stub server (typed input path only); mic and TTS not exercised.

## Blockers
- Need `GEMINI_API_KEY` for the live check.

## Next
1. Run `npm run live`; review prompts and fixed texts.
2. Phone test over HTTPS tunnel.
3. Part C (drill). Optional: photo upload, rate limiting on API routes.
