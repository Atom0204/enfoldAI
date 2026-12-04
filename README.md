# enfoldAI

Voice-first scam safety helper for older Indian users (Hindi + English). Phone browser app.
Stage 1: Part A "Check message" works. Parts B (I was cheated) and C (Practice) are not built yet.

## Setup
```bash
npm install
cp .env.example .env     # then put your GEMINI_API_KEY in .env (never commit it)
npm test                 # stubbed model, no key needed
npm start                # http://localhost:3000
npm run live             # optional: runs sample cases against the real model (needs key)
```

## Try it on a phone (needs HTTPS for the microphone)
1. `winget install --id Cloudflare.cloudflared`
2. `cloudflared tunnel --url http://localhost:3000`
3. Open the printed `https://....trycloudflare.com` URL in Chrome on the phone.

Alternative: Render free tier (build `npm install`, start `npm start`, set `GEMINI_API_KEY` as an environment variable; it sleeps after 15 minutes idle and takes 30-60 s to wake).

Voice input uses Chrome's speech recognition (needs internet). iPhone Safari support is unreliable; the app falls back to typing.

## Model
Default `MODEL=gemini-3.5-flash-lite` (1-4 s per call). `gemini-3.6-flash` is higher quality but measured 6-14 s per call, too slow for spoken answers. Set `GEMINI_API_KEY` and optionally `MODEL` in `.env`.
