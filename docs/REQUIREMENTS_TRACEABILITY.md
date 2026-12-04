# Requirements traceability

Live app: https://enfoldai-ywpe.onrender.com. Full test output: [TEST_RESULTS.md](TEST_RESULTS.md).

| Part | Feature | Evidence |
|---|---|---|
| Safety | Banned request terms blocked unless negated (EN+HI) | tests/safety.test.js: "blocks requests for OTP", "allows negated OTP warning", Hindi cases, "blocks app install", "blocks sending money", "blocks screen share" |
| Safety | URL / phone allowlist | "1930 unchanged", "other phone numbers removed", "cybercrime.gov.in kept", "other URLs removed", "rupee amounts and times kept" |
| Safety | Digit masking | "maskDigits masks card numbers", "maskDigits leaves rupee amounts" |
| Content | Next steps <= 15 words, no digits except 1930 | "fixed next steps are <= 15 words..." |
| A | Max 2 follow-ups, then not_sure | partA.test.js: "3rd follow-up is converted..." |
| A | Invalid output -> safe fallback | "invalid JSON -> not_sure + ASK_FAMILY_BEFORE_ACTING" |
| A | Spoken answer <= 40 words | "assembled answer over 40 words is trimmed" |
| A | Help kind has no verdict | "help kind has no verdict" |
| A | Banned text in model output replaced | "banned request in reason, help or question..." |
| A | Next step only from fixed map | "next_step always comes from the fixed map" |
| A | API validation, errors, static files | tests/api.test.js |
| A | Live behaviour A1-A8 | `npm run live` 2026-12-04: A1, A2, A3, A4, A7, A8 PASS (see docs/TEST_RESULTS.md) |
| A | Frontend voice, errors, 50+ UX | Hand-tested on iPhone (Chrome) and laptop; issues found there were fixed (stages 6-8, 11). Second-tap mic fix not yet re-checked on the iPhone |
| A | Descriptions allowed, requests blocked, negation only when it governs the verb | safety.test.js: "descriptions of a request are allowed", "requests are blocked even with a negation elsewhere", Hindi compound verbs, "negation must directly precede the verb" |
| A | Blocked reason keeps verdict-consistent text | partA.test.js: "blocked reason + scam verdict -> fixed scam reason..." |
| Model | Gemini request shape, role mapping, blocked/empty -> '', schema keywords | tests/llm.test.js |
| B | Urgent text has 1930 + card/passbook (EN, HI); page copy matches server | partB.test.js: "urgent text has 1930...", "page copy ... matches server content" |
| B | Fixed question order; answered facts skipped; no loops | "question script order is fixed", "next question: ...", "B4: ..." |
| B | Digits masked before the model | "card number never reaches the model unmasked" |
| B | Template summary, sanitised; what_happened filtered | "summary: only fixed-template content...", "what_happened asking for an OTP...", "B2 fake courier..." |
| B | /api/report validation | api.test.js: "POST /api/report validates input..." |
| B | Live B2 | `npm run live` 2026-12-04: PASS (docs/TEST_RESULTS.md) |
| B | Phone: speaks on tap, Call 1930, share/copy | Urgent text and questions hand-tested on iPhone; Call 1930 and share not yet confirmed on a phone |
| Safety | Hindi question forms and "code" as secrets blocked; warnings allowed | safety.test.js: "Hindi question forms...", "code as a secret...", "unrelated helpful lines stay allowed" |
| C | Caller lines only from the script; model cannot inject | partC.test.js: "every spoken caller line exists in data/drills.json..." |
| C | Digits / spoken digits stop instantly, no model call | "C3 digits..." |
| C | Debrief in code: names missed tag, praises refusals, <= 3 points, praise only when all refused | "C1", "C2", "C4", "debrief has at most 3 missed points" |
| C | Classifier mapping; unparseable -> HESITATED | "C5 classifier...", "unparseable, invalid or blocked model output -> HESITATED" |
| C | API validation and flow | api.test.js: "POST /api/drill starts, validates and plays a turn" |
| C | Live classifier cases | `npm run live` 2026-12-04: 4 of 4 PASS (one after a Gemini 503 retry) |
| C | Banner, caller pitch, TTS on phone | Browser smoke test with stub server (typed input); voice NOT verified |
| Model | One retry on 503/429, then rethrow; others not retried | llm.test.js: "one retry on 503...", "two 503s...", "other errors are not retried" |
| B | Q4 asked if method OR app missing; minutes_ago absolute time; first-person prompt | partB.test.js: "Q4 is asked when EITHER...", "minutes_ago is rendered...", "extraction prompt asks for first person..." |
| A | Descriptions of payment requests pass | safety.test.js: "descriptions of a payment request pass..." |
| Live | A1-A8, B2, C classifier on gemini-3.5-flash-lite | `npm run live` run 2026-12-04: all PASS |
| A | Bilingual answers, independent filtering, both <= 40 words, reason does not restate verdict | partA.test.js: "verdict is bilingual...", "each language is filtered independently...", "spoken.en and spoken.hi are each <= 40 words", "prompt: both languages..." |
| Speech | Number normalisation, false positives, drill digit check | speech-utils.test.js: "normalizeNumbers..." tests |
| Speech | Language switch swaps text; Repeat uses the new language voice | Browser check with stub (fake voices); real iPhone NOT yet re-tested |

- Part B situation triage (account blocked / no loss gets help, not fraud questions): `server/partB.js`, `server/content.js` REPORT_HELP, `public/app.js` callReport; tests in `tests/partB.test.js` (stage 9).

- Part B situation tracks (stage 10): `server/content.js` (TRACKS, REPORT_QUESTIONS, SHARED_URGENT_TEXT), `server/partB.js`, `public/app.js`; tests in `tests/partBTracks.test.js` (frozen+gave OTP, frozen+not given, service problem, clarify, B2, money_lost branching, shared summary, question-text safety) and `npm run live` B-frozen-shared / B-frozen-not-shared / B-frozen-unclear / B2.
