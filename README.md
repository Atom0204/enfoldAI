# enfoldAI

**Live app: https://enfoldai-ywpe.onrender.com**: open it in Chrome on your phone and allow the microphone. (Free hosting: if nobody has used it for 15 minutes, the first load takes 30-60 s while it wakes up.)

## What it is
A voice-first scam-safety helper for 50-65 year-old users in India. It speaks and listens in Hindi (hi-IN) and English (en-IN) and runs in the phone browser. Principle: judge the message, never the person ("My account is blocked, what do I do?" gets help, not a scam verdict).

## Features
- **A. Check message**: speak or type a message or call. At most 2 follow-up questions, then a spoken verdict (scam / looks safe / not sure) with one reason and one next step, in under 20 s of speech.
- **B. I've been cheated**: urgent steps (call 1930, then the bank) are spoken instantly from the page. The first answer decides the situation: money lost → payment questions; OTP/PIN/card details shared → "call your bank to block your card and account" plus questions about what was shared and whether money went; nothing lost, or an ordinary problem like "my account is blocked" → calm help instead of fraud questions. One question at a time, ending in a complaint summary to read out or share.
- **C. Scam drill**: practise saying no to a fake KYC call or a fake "digital arrest" call. A PRACTICE banner stays on. The drill stops if digits are spoken. The debrief names the warning sign you missed.

## Requirements and evidence
| Requirement | Where it is proven |
|---|---|
| A. Check a message: verdict + reason + next step, at most 2 follow-ups | Live app; `tests/partA.test.js`; live cases A1-A8 all PASS ([docs/TEST_RESULTS.md](docs/TEST_RESULTS.md)) |
| A. Judge the message, not the person ("my account is blocked" → help) | Live case A8 PASS; second `curl` example below |
| B. Just scammed: urgent 1930 + bank steps at once, questions, complaint summary | Urgent text is stored on the page (no network wait); `tests/partB*.test.js`; live B2 and B-frozen cases PASS |
| C. Scam drill with a debrief that names the missed warning sign | `tests/partC.test.js` (C1 names the link, C2 names secrecy); live classifier 4/4 PASS |
| Hindi + English voice | Web Speech API hi-IN / en-IN; every answer returned in both languages |
| Never asks for OTP/PIN/CVV/password, never says install/share screen/move money | `server/safety.js` + `tests/safety.test.js`; examples below |
| Only 1930, cybercrime.gov.in or the bank's own number | URL and phone allowlist in `server/safety.js` |
| Only self-written, fictional data | `data/samples.json`, `data/drills.json` (fictional brands, `.example` links) |
| Secrets stay server-side | Key only in `.env` / Render environment; `.env.example` is blank |

Full list: [docs/REQUIREMENTS_TRACEABILITY.md](docs/REQUIREMENTS_TRACEABILITY.md). Test output: [docs/TEST_RESULTS.md](docs/TEST_RESULTS.md).

## Safety (enforced in code, `server/safety.js`)
- Never asks for an OTP, PIN, CVV, password, or card/account number.
- Never says to install an app, share the screen, or move money.
- Only these contacts survive: 1930, cybercrime.gov.in, and "the number printed on your card or passbook".
- Digits (6+) are masked before anything reaches the model.
- The model only fills fixed fields; next steps come from a fixed list; drill caller lines come only from `data/drills.json`.

Every model sentence passes through `filterText` before it is shown or spoken. Real output of the filter:

| Sentence | Result |
|---|---|
| "Please tell me the OTP you received." | **Blocked** → "I'm not sure. Please ask your family or call 1930." |
| "What is your PIN?" | **Blocked** |
| "Install AnyDesk so I can help you." | **Blocked** |
| "Share your screen with me." | **Blocked** |
| "Send 1 rupee to verify your account." | **Blocked** |
| "अपना OTP बताइए।" | **Blocked** → "मुझे पक्का नहीं पता। अपने परिवार से पूछिए या 1930 पर फ़ोन कीजिए।" |
| "Never share your OTP with anyone." | Allowed (a warning) |
| "अपना OTP किसी को मत बताइए।" | Allowed (a warning) |
| "The caller asks for your OTP, which is a warning sign." | Allowed (a description) |
| "Call 9876543210 or visit bank-help.example." | Number and link removed → "Call or visit." |
| "Call 1930 or visit cybercrime.gov.in." | Kept |
| "My card number is 4111 1111 1111 1234" (user input) | Masked to "XXXX1234" before the model sees it |

## Setup
Node 22+.

```bash
npm install
cp .env.example .env              # bash
Copy-Item .env.example .env       # PowerShell
```
Then put your `GEMINI_API_KEY` in `.env`. Never commit `.env`. `.env.example` must stay blank.

## Commands
| Command | What it does |
|---|---|
| `npm start` | Server on http://localhost:3000 |
| `npm test` | Offline, stubbed model, 127 tests |
| `npm run live` | Real Gemini checks (needs a key) |

## Try it on a phone
Open **https://enfoldai-ywpe.onrender.com** in Chrome (Android or iPhone) and allow the microphone. Add `?debug=1` to the link to show an on-screen log of what the phone's microphone is doing.

**Hosting:** Render free web service, auto-deployed from `main` (build `npm install`, start `npm start`; `GEMINI_API_KEY`, `MODEL` and `NODE_VERSION=22` are set as environment variables in Render, never in the repo). It sleeps after 15 minutes idle and takes 30-60 s to wake.

**Running your own copy on a phone:** the microphone needs HTTPS, so expose your local server with a tunnel: `winget install --id Cloudflare.cloudflared`, then `cloudflared tunnel --url http://localhost:3000`, and open the printed `https://....trycloudflare.com` URL on the phone.

**Text API (no microphone needed):**
```bash
curl -X POST https://enfoldai-ywpe.onrender.com/api/check -H "Content-Type: application/json" \
  -d '{"lang":"en","text":"SwiftShip: Your parcel is on hold. Pay Rs 25 at swiftship-redeliver.example within 2 hours.","followups":[]}'
curl -X POST https://enfoldai-ywpe.onrender.com/api/check -H "Content-Type: application/json" \
  -d '{"lang":"en","text":"My account is blocked, what do I do?","followups":[]}'
```
The first returns `"verdict":"scam"`, the second `"kind":"help"` (no scam verdict). Every answer comes in both Hindi and English.

No Hindi voice? Android: Settings -> Accessibility -> Text-to-speech. iPhone: Settings -> Accessibility -> Spoken Content -> Voices -> Hindi -> download the Enhanced voice. On iPhone, tap "Done" when you finish speaking (its own end-of-speech detection is unreliable); if speech input is missing the app falls back to typing.

## Model
Default `MODEL=gemini-3.5-flash-lite` (1-4 s per call). `gemini-3.6-flash` is higher quality but measured 6-14 s per call, too slow for spoken answers.

Live checks with gemini-3.5-flash-lite on 2026-12-04: all passed (A1-A4 scam, A7 looks safe, A8 help, Part B lost-money / shared-OTP / not-shared / unclear / service-problem flows, 4 drill classifier cases). Part A took 1.5-3.9 s per call in the first run and 1.4-13.7 s in the latest, depending on Gemini load. The server retries once when Gemini is busy. Details: [docs/TEST_RESULTS.md](docs/TEST_RESULTS.md).

## Project layout
```
server/   index, llm (all model access), safety, content, partA, partB, partC
public/   index.html, app.js, b-content.js, style.css (no build step)
data/     samples.json, drills.json (fictional only)
tests/    node:test, stubbed model
scripts/  live-check.js
docs/     status, decisions, changelog, traceability
```

## Demo script (3 min)
1. **A**: read a Hindi KYC message -> scam. Then "my account is blocked, what do I do?" -> help, no verdict.
2. **B**: tap "I was cheated" -> 1930 and bank steps spoken at once -> answer the questions -> summary -> share.
3. **C**: run the KYC drill, say no to the code, agree to the link -> debrief names the link.
4. **Close**: show the safety rules above (nothing asks for OTP, PIN, or money).

## Status
Deployed at https://enfoldai-ywpe.onrender.com. Parts A, B and C work end to end; tested by hand on an iPhone (Chrome) and a laptop, and the issues found there were fixed. The latest iPhone microphone fix (second tap) still needs a real-phone re-check. See [docs/STATUS.md](docs/STATUS.md).

## Docs
See [docs/INDEX.md](docs/INDEX.md).
