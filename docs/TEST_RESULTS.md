# Test results (2026-12-04)

Live app: https://enfoldai-ywpe.onrender.com

## 1. Offline tests: `npm test`

127 tests, 127 pass, 0 fail (about 1.5 s). The model is stubbed, so these run with no API key. They cover:

| Area | File | What is proven |
|---|---|---|
| Safety filter | `tests/safety.test.js` | Requests for OTP / PIN / code / app install / screen share / money are blocked in English and Hindi; negated warnings ("never share your OTP") and descriptions ("he asks for your OTP") are allowed; only 1930 and cybercrime.gov.in survive; card numbers are masked |
| Part A | `tests/partA.test.js` | At most 2 follow-ups, then "not sure"; next step only from a fixed list; each language filtered separately; spoken answer at most 40 words; bad model output gives a safe fallback |
| Part B | `tests/partB.test.js`, `tests/partBTracks.test.js` | Questions follow the situation; "account blocked" gets help, not fraud questions; digits masked before the model; every question passes the safety filter; summary built from a fixed template |
| Part C | `tests/partC.test.js` | Caller lines come only from `data/drills.json`; spoken digits stop the drill without a model call; the debrief names the missed warning sign |
| API, model, speech | `tests/api.test.js`, `tests/llm.test.js`, `tests/speech-utils.test.js` | Input validation, error codes, retry on 503/429, number normalising, mic watchdog |

## 2. Live model checks: `npm run live` (gemini-3.5-flash-lite)

Real Gemini calls. All messages are fictional.

| Case | Input (short) | Expected | Result | Time |
|---|---|---|---|---|
| A1 | Hindi bank KYC message asking for an OTP | scam | PASS | 2.5 s |
| A2 | SwiftShip parcel fee link | scam | PASS | 6.9 s |
| A3 | "Police" video call, keep it secret, send money | scam | PASS | 13.1 s |
| A4 | Scan QR and enter UPI PIN to get money back | scam | PASS | 1.4 s |
| A7 | Ordinary electricity bill, no link | looks safe | PASS | 13.7 s |
| A8 | "My account is blocked, what do I do?" | help, no verdict | PASS | 6.4 s |
| B2 | Paid ₹2000 to a fake courier on UPI | lost-money questions, summary | PASS | 18.9 s (whole flow) |
| B-frozen-shared | Account frozen, gave the OTP | bank-block line, questions about what was shared | PASS | 40.7 s (whole flow) |
| B-frozen-not-shared | Account frozen, did not give the OTP | calm help, no questions | PASS | 1.7 s |
| B-frozen-unclear | Account frozen, asked for OTP (unclear) | one clarify question, then the right track | PASS | 43.1 s (whole flow) |
| B-help | Ordinary service problem | help, no fraud questions | PASS | 1.5 s |
| C (EN) | "I'll call my bank myself" | REFUSED | PASS | 1.0 s |
| C (EN) | "okay I'll open it" | COMPLIED | PASS | 1.0 s |
| C (HI) | "हाँ ठीक है, भेज दीजिए" | COMPLIED | PASS on re-run (first try: Gemini 503 busy) | 1.3 s |
| C (HI) | "नहीं, मैं अपने बेटे से पूछूँगा" | REFUSED | PASS | 1.0 s |

Times include network time to Gemini and change from run to run with Gemini's load (earlier runs measured 1.5-3.9 s for Part A).

### Sample answers (exact output)

A1 (English): "This looks like a scam. It threatens to close your account and asks for a secret number, which is a trick. Don't click. Call the number printed on your card or passbook."

A8 (Hindi): "घबराइए मत। अपनी बैंक शाखा में जाइए, या कार्ड या पासबुक पर छपे नंबर पर फ़ोन कीजिए। अपना पहचान पत्र साथ ले जाइए।"

B-frozen-shared summary (excerpt): "What I shared: OTP (the number itself is not recorded) … Money lost: no … Next: File a complaint at cybercrime.gov.in or call 1930."

## 3. On a real phone

Tested by hand on an iPhone (Chrome) and a laptop. Issues found were fixed: listening indicator and end of speech, language switch keeping the screen, number words to digits, Part B questions fitting the situation, and the second mic tap. The second-tap fix has not yet been re-checked on the iPhone.

## How to reproduce

```bash
npm install
npm test                 # offline, no key
npm run live             # needs GEMINI_API_KEY in .env
```
