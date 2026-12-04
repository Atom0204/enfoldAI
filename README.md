# enfoldAI

## What it is
A voice-first scam-safety helper for 50-65 year-old users in India. It speaks and listens in Hindi (hi-IN) and English (en-IN) and runs in the phone browser. Principle: judge the message, never the person ("My account is blocked, what do I do?" gets help, not a scam verdict).

## Features
- **A. Check message**: speak or type a message or call. At most 2 follow-up questions, then a spoken verdict (scam / looks safe / not sure) with one reason and one next step, in under 20 s of speech.
- **B. I've been cheated**: urgent steps (call 1930, then the bank) are spoken instantly from the page. Then six fixed questions, one at a time, and a complaint summary to read out or share.
- **C. Scam drill**: practise saying no to a fake KYC call or a fake "digital arrest" call. A PRACTICE banner stays on. The drill stops if digits are spoken. The debrief names the warning sign you missed.

## Safety (enforced in code, `server/safety.js`)
- Never asks for an OTP, PIN, CVV, password, or card/account number.
- Never says to install an app, share the screen, or move money.
- Only these contacts survive: 1930, cybercrime.gov.in, and "the number printed on your card or passbook".
- Digits (6+) are masked before anything reaches the model.
- The model only fills fixed fields; next steps come from a fixed list; drill caller lines come only from `data/drills.json`.

## Setup
Node 22+.

```bash
npm install
cp .env.example .env              # bash
Copy-Item .env.example .env       # PowerShell
```
Then put your `GEMINI_API_KEY` in `.env`. Never commit `.env`. `.env.example` must stay blank (a real key was once committed there by mistake and GitHub push protection blocked it).

## Commands
| Command | What it does |
|---|---|
| `npm start` | Server on http://localhost:3000 |
| `npm test` | Offline, stubbed model, 111 tests |
| `npm run live` | Real Gemini checks (needs a key) |

## Try it on a phone
The microphone needs HTTPS. Use Chrome on Android.
1. `winget install --id Cloudflare.cloudflared`
2. `cloudflared tunnel --url http://localhost:3000`
3. Open the printed `https://....trycloudflare.com` URL on the phone.

Alternative: Render free tier (build `npm install`, start `npm start`, set `GEMINI_API_KEY` as an environment variable; it sleeps after 15 minutes idle and takes 30-60 s to wake).

No Hindi voice? Android: Settings -> Accessibility -> Text-to-speech. iPhone: Settings -> Accessibility -> Spoken Content -> Voices -> Hindi -> download the Enhanced voice. On iPhone, tap "Done" when you finish speaking (its own end-of-speech detection is unreliable); if speech input is missing the app falls back to typing.

## Model
Default `MODEL=gemini-3.5-flash-lite` (1-4 s per call). `gemini-3.6-flash` is higher quality but measured 6-14 s per call, too slow for spoken answers.

Measured live on 2026-12-04 with gemini-3.5-flash-lite: Part A took 1.5-3.9 s per call. All live checks passed (A1-A4 scam, A7 looks safe, A8 help, B2 summary, 4 drill classifier cases). The server retries once when Gemini is busy.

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
Phone voice (Hindi speech in and out, `tel:1930`, share) is not yet tested on a real device. See [docs/STATUS.md](docs/STATUS.md).

## Docs
See [docs/INDEX.md](docs/INDEX.md).
