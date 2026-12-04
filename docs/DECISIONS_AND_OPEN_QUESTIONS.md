# Decisions and open questions

## Decisions (2026-12-04, source: user-approved plan)
- Node + Express backend; static frontend (index.html + plain JS + CSS, no build, no framework). Dependencies: `express`, `@google/genai` only (was `@anthropic-ai/sdk`; see Gemini decision below). Tests: `node:test`.
- (Superseded 2026-12-04, Gemini switch) Originally Claude `claude-opus-5-5` with server-side refusal fallback. All model access stays in `server/llm.js`.
- Safety in code: sentence filter (banned request terms allowed only with negation), URL/phone allowlist (only cybercrime.gov.in and 1930), digit masking, fixed next-step strings, max 2 follow-ups, spoken answer <= 40 words assembled in code.
- Judge the message, never the person; user describing their own problem gets `help`, not a verdict.
- Hindi default; en-IN/hi-IN; 50+ UX (>=22px font, >=72px buttons, TTS sentence by sentence, rate 0.9).
- Stage 1 scope: Part A only; B and C show "coming soon" plus a 1930 call link.
- Report-quickly copy stays generic ("call 1930 right away; the sooner, the better the chance to stop the money"); no specific "golden hour" claim.

## Decisions (2026-12-04, stage 2, source: lead engineer review)
- Filter blocks a banned term only as the object of a request verb (within 5 words); negation counts only directly before the verb; descriptive framings (asks for, wants, माँग रहा) are allowed.
- Blocked Part A reason: scam -> "This has clear warning signs of a scam."; looks_safe -> "I see no warning signs."; not_sure -> fallback.
- Part B: urgent text hardcoded on the page and spoken on tap; fixed 6-question script; server masks digits before the model; summary from a code template; only what_happened is model-written and filtered.

## Decision (2026-12-04, source: user request, relayed by lead engineer)
- Switched the model layer to Google Gemini: `@google/genai`, default `MODEL=gemini-3.6-flash` (`gemini-3.5-flash-lite` is the lower-latency option), JSON output via `responseMimeType` + `responseJsonSchema`, `thinkingLevel: MINIMAL` on flash models, 20 s timeout. No server-side refusal fallback exists: a blocked prompt, non-STOP finish or empty text returns '' and becomes the safe not_sure reply. Schemas use only type/properties/required/enum/items/additionalProperties (Gemini drops other keywords; word limits are enforced in code).

## Decisions (2026-12-04, stage 3, source: lead engineer)
- Drill caller lines may ask for a code or money because this is practice; they come only from `data/drills.json`, are spoken as written and are not filtered. Framing is spoken first and a PRACTICE / अभ्यास banner stays visible.
- Any digit (ASCII or Devanagari) or 4+ spoken digit words in a reply stops the drill at once with a fixed line (no model call); the step counts as COMPLIED.
- The model only classifies replies (REFUSED / COMPLIED / HESITATED); unparseable or blocked output is HESITATED. The debrief is built in code from per-tag sentences (<= 3 missed points).
- Stateless drill API: the client sends earlier outcomes back each turn.

## Decisions (2026-12-04, stage 4, source: first live Gemini run)
- Default model is `gemini-3.5-flash-lite`. Measured: gemini-3.6-flash took 6-14 s per Part A call (too slow for the 20 s spoken budget); flash-lite took 1.5-4 s with the same correct verdicts. `gemini-3.6-flash` stays as the commented higher-quality, slower option.
- llm.js retries once (after ~600 ms, inside the 20 s backstop) on HTTP 503/429 or UNAVAILABLE/RESOURCE_EXHAUSTED.
- Part B: Q4 (method + app) is asked when EITHER is missing; a relative time ("ten minutes ago") is stored as `minutes_ago` and rendered as an absolute IST time from the server clock; `what_happened` is written in first person.
- Filter: "<someone> ... you to <verb>" and pressure/urge/push words count as descriptions (not requests) unless the speaker is "I/we".

## Decisions (2026-12-04, stage 7, source: iPhone test)
- Part A answers are bilingual from the server so switching language never needs another model call and cannot change the verdict; a block in either language gives the fixed fallback in both.
- The voice is always chosen by the language of the text being spoken, never by the UI language.
- Recognised speech is normalised (number words to digits) and shown in an editable box before it is sent.

## Implementation choices (not in the plan; review)
- Question text from the model is also run through the filter; a blocked question becomes the not_sure fallback.
- `start`/`live` use `--env-file-if-exists=.env` so a missing `.env` does not crash.
- Mic: one utterance per tap, no-speech -> retry prompt, one auto retry on `network`, never retry on `not-allowed`.

- Part B: next question is the first LATER question with a null fact (never goes back), so "no" answers cannot loop.
- "What is your PIN?"-style English questions count as requests ("what" acts as a request word); Hindi "PIN क्या है?" is not caught.
- Summary adds a "Prepared on" date line (server clock, IST). "Called bank: yes" is set when the user taps Done (self-report).

## Open questions
- Part B masks 6+ digit runs, so the transaction reference and scammer phone number appear as XXXX1234 in the summary; the user must add the full numbers when filing. Is that acceptable?
- Is the keyword filter too strict for useful Hindi/English reasons (e.g. "asks for your UPI PIN" is replaced by the fallback)? Check with `npm run live`.
- Rate limiting / cost cap for the public `/api/check` endpoint.
- App name (placeholder "Scam Saathi").

## Decision (2026-12-04, source: user, deployed link)
- Hosted on the Render free web service at https://enfoldai-ywpe.onrender.com, auto-deployed from `main`. Secrets (`GEMINI_API_KEY`) live only in Render's environment variables. Accepted trade-off: it sleeps after 15 min idle and takes 30-60 s to wake; open it shortly before a demo.

- Stage 9: Part B first answer is classified (`situation`). Non-fraud cases get fixed bilingual help from code, never model text. Only Q1 decides; invalid or unparseable output = unclear (keeps the safe default of asking the questions).

- 2026-12-04 (user test: "account frozen, they asked for an OTP" was asked "what time did you pay?"): Part B uses situation-based question tracks. The situation is decided by the first answer and re-decided once by a clarify question; the server stays stateless, the client carries `situation`. Shared-details cases get a fixed "call your bank, then 1930" line before the next question. No question asks for a code, PIN or number value (tested). English question wording avoids the verb+secret patterns the safety filter blocks (for example "told anyone an OTP" rather than "share an OTP").
