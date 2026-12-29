# BriefReady — AI Client Brief Analyzer & Project Scoping PWA

Turn messy, vague client messages into structured, priced, scope-protected project briefs before writing a single line of code.

## The three improvements
1. **Multi-model AI router.** One Flask endpoint for Gemini, ChatGPT and Claude styles. It runs on a
   Gemini key; users can add their own keys. If a user or server key fails, it uses the base Gemini key,
   and if that fails too, keyword rules.
2. **Pricing, live FX and PDF.** Pick a market tier or type a rate. Exchange rates come from Frankfurter
   and are cached for 6 hours. The ambiguity buffer follows the Clarity Score (below 60: 25%,
   60-84: 15%, 85+: 10%) and can be overridden. One-click PDF export.
3. **History and revision comparison.** Briefs are saved in the browser. Compare before and after to see
   the change in Clarity Score, slot status, blockers and effort.

Also included: installable web app (PWA), sensitive data redaction, MVP / full v1 scope tiers.

## Quick Setup
1. Copy `.env.example` to `.env` and paste your Gemini API key into it. Never share `.env`.
2. Install: `pip install -r requirements.txt` and `npm install` (Node 20.19+ or 22.12+).
3. Run `python app.py` and `npm run dev` in two terminals (or double-click `run_windows.bat`).
4. Open `http://localhost:5173`.

## Single-server mode and offline use
`npm run build`, then `python app.py`, then open `http://127.0.0.1:8000`.
The app shell is cached and opens offline. Analyzing a message still needs the server.

## Testing on a phone
`npm run dev:lan` shares the app on your network. Anyone on that network can then use your
AI quota (limited to 30 requests a minute), so only do this on Wi-Fi you trust.

## Tests
`python -m unittest discover tests` and `npm test`

## Layout
- `app.py`: HTTP routes, rate limit
- `briefready/`: config, AI providers, rule-based fallback, output cleanup, PII detection
- `src/`: React frontend

## Hosting
Frontend (Vercel): set `VITE_API_URL` to the backend's https address, then redeploy.

Backend: build `pip install -r requirements.txt`, start `gunicorn app:app`, and set
`GEMINI_API_KEY`, `ALLOWED_ORIGINS` (your Vercel address) and `TRUST_PROXY=1`.

## Known limits
- The keyword fallback is basic and can miss unusual wording.
- No login: anyone with the backend address can use the AI quota, within the request limit.
- History stays in one browser.
- Analyzing a message needs an internet connection.

## Roadmap
1. **Next:** tell users when their own key fails; editable tier rates.
2. **Later:** accounts and synced history; shareable client approval link.
3. **Longer term:** better offline analysis, more languages, team workspaces.
