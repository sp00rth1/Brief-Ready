# BriefReady

*Because every great project starts with the right questions.*

Turn a messy client message into a structured, priced project brief before you quote. BriefReady checks what the client has confirmed, what is unclear and what is missing, quotes their exact words as evidence, and exports a scope and estimate PDF with a client approval block.

**Team Special Devs:** Smruti Ranjan Behera, Praneeth S C, Spoorthi B A

**Live app:** https://brief-ready-six-psi.vercel.app/

> **Note for judges:** the backend runs on Render's free tier. If the first **Analyze** takes up to a minute, the server is waking up. Please wait rather than refreshing.

## The three improvements

### 1. Multi-Model AI Router with automatic fallback
One Flask endpoint serves Gemini, ChatGPT and Claude styles, so the frontend sends the same request whichever mode is chosen.

- Users can add their own OpenAI or Anthropic key in the Key Vault. Keys stay in the browser.
- If a user's key fails, the server retries with its Gemini key.
- If that also fails, or no AI is configured, keyword rules still produce a basic brief and the app shows a warning.

### 2. Editable Hourly Rate + Live FX + PDF Export
- Choose a market tier (India Freelance ₹800/hr, India Agency ₹2,000/hr, Global ₹4,000/hr) or type your own rate.
- Currencies: INR, USD, EUR, GBP, CAD, AUD and AED. Live rates come from Frankfurter through the backend and are cached for 6 hours. Built-in rates are used if the service is unavailable.
- The ambiguity buffer follows the Clarity Score (below 60: 25%, 60–84: 15%, 85+: 10%) and can be overridden.
- One click exports a PDF with the readiness status, MVP and v1 scope, the estimate, and a client approval block (name, signature, date).
- **Installable web app (PWA):** install from Chrome or Edge on desktop, or add it to the home screen on Android and iPhone. The app shell opens offline. Analysing a new message still needs a connection.

### 3. Saved Brief History & Revision Comparison
- The last 30 briefs are saved in the browser, so work survives a refresh. Reopen, delete or compare them from the **History** window.
- Paste a client's follow-up reply to re-analyse it with the original message. The comparison shows the change in Clarity Score, the status of each requirement slot, blocker questions and estimated hours.

## Features

- Clarity Score (0–100) and readiness status: **Ready to start**, **Conditional** or **Do not quote yet**
- Six requirement slots: Pages, Features, Content Owner, Deadline, Budget and Definition of Done
- Evidence from the client's exact words. A "Confirmed" item without a matching quote is marked Unclear.
- Rejected scope ("no login", "no blog") is listed as out of scope and never priced
- Vague-wording flags and budget or rush risk warnings
- MVP and v1 scope tiers, with at least one v1 item in every brief
- Clarifying questions ranked blocker, important or nice, with a draft reply
- Four AI modes: Auto (Balanced), Fast & Concise, Strict PM and Client-Friendly
- Redaction of emails, phone numbers, API keys and PAN numbers before sharing
- Project plan with in-scope and out-of-scope lists, a Guided mode and a Strict Stack mode
- Guided tour, four colour themes, and a phone-friendly layout

## Quick start (run locally)

**You need:** Python 3.10 or newer, and Node.js 20.19+ (or 22.12+). A Gemini API key from Google AI Studio is optional; without one, keyword rules are used.

1. Clone the repository and open the folder:
   ```
   git clone <repository-url>
   cd BriefReady
   ```
2. Copy the example settings file and add your key:
   ```
   cp .env.example .env
   ```
   Open `.env` and set `GEMINI_API_KEY`. Never commit `.env`.
3. Install the backend and start it:
   ```
   pip install -r requirements.txt
   python app.py
   ```
   The backend runs on http://127.0.0.1:8000.
4. In a second terminal, install and start the frontend:
   ```
   npm install
   npm run dev
   ```
5. Open http://localhost:5173.

**Windows:** double-click `run_windows.bat`. It installs the requirements, creates `.env` from the example if needed, and starts both servers.

## Run as one server

```
npm run build
python app.py
```

Open http://127.0.0.1:8000. The app is served from the built files.

## Testing on a phone on your own Wi-Fi

```
npm run dev:lan
```

This shares the app on your local network. Anyone on that network can then use your AI quota (limited to 30 requests a minute), so only do this on Wi-Fi you trust.

## Hosting

- **Frontend (Vercel):** set `VITE_API_URL` to the backend's `https://` address, with no trailing slash, then redeploy. The variable is read at build time.
- **Backend (Render):** build command `pip install -r requirements.txt`, start command `gunicorn app:app`. Set:
  - `GEMINI_API_KEY`: your Gemini key
  - `ALLOWED_ORIGINS`: your Vercel address, for example `https://your-app.vercel.app`
  - `TRUST_PROXY=1`: so the request limit counts each visitor separately

## Tests

```
python -m unittest discover tests
npm test
```

- Backend: 17 tests covering rules, request checks, the rate limit, key handling, the fallback chain, FX caching, quote checks, MVP/v1 tiers and the readiness rule.
- Frontend: 4 tests covering redaction, the buffer rule, readiness and pricing.

## Project layout

```
app.py                 Flask routes, request limit, FX cache
briefready/            AI providers, prompts, output cleanup, rules, PII, config
src/                   React frontend (components, utilities, styles)
public/                Manifest, icons, service worker
tests/                 Backend and frontend tests
```

## Known limits

- **No login.** History is stored per browser, not per account. Clearing site data deletes it.
- **Shared AI quota.** Anyone with the backend address can use the server's Gemini key, within the 30-requests-a-minute limit per visitor.
- **Keyword fallback is basic** and can miss unusual wording.
- **Offline is partial.** The app and saved briefs work offline; new analysis and live rates need a connection.
- **Strict PM and Client-Friendly** use different instructions on the same Gemini model unless the user adds an OpenAI or Anthropic key, respectively. They are not separate models.
- **History** opens as a pop-up window rather than a sidebar.
- **Signatures** are completed on paper or in a PDF app. BriefReady does not verify them.

## Roadmap

1. **Next (1–2 weeks):** tell users when their own key fails, instead of falling back silently; make tier rates editable; test the install flow on a range of phones.
2. **Later (1–3 months):** accounts with synced history; a shareable client approval link; a test set of real client messages to measure AI accuracy.
3. **Longer term (3+ months):** team workspaces for agencies; stronger offline analysis; languages beyond English.
