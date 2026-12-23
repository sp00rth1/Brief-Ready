# BriefReady

## Live Demo

**Try it here:** https://brief-ready-six-psi.vercel.app/

> **Note:** The backend is hosted on Render's free tier. If it has been idle, the first **Analyze** request may take **30–60 seconds** to wake up. Subsequent requests will be fast.

> Because every great project starts with the right questions.

**BriefReady** turns messy, vague client messages (emails, WhatsApp chats, rough briefs) into a structured **Requirements Audit**, an editable **Draft Brief**, a live **Checklist**, a **Quote & Timeline Estimator**, and a ready-to-send clarifying reply—while catching sensitive data and scope-creep traps before you quote.

Built by **Special Devs** (Smruti Ranjan Behera, Praneeth S C and Spoorthi B A) for **CodeWarriors India 2026**.

---

## Key Features

- **3-Panel Interactive Workflow:**
  1. **Raw Client Request (`SourcePanel`)** — Paste any message or load the built-in sample. Automatically highlights vague wording and scans for sensitive data (emails, phones, API keys, passwords) with one-click **Redact all**.
  2. **Requirements Audit (`AuditPanel`)** — Breaks down the request into **Confirmed**, **Unclear**, and **Missing** slots with linked quote evidence. Clicking any quote jumps straight to the matching highlight in the source text.
  3. **Draft Brief & Checklist (`BriefPanel`)** — Generates a live **Scope clarity score**, **Draft Brief**, interactive **Checklist**, and prioritized **Client Questions** (`blocker`, `important`, `nice`).
- **Quote & Timeline Estimator** — Converts confirmed scope and risk level into estimated hours, ballpark cost, and timeline with a scope-risk buffer.
- **Scope Creep & Risk Radar** — Flags vague timelines, flexible budgets, and unscoped add-ons early.
- **One-Click Client Reply (`ReplyBar`)** — Switch between **Email** (`mailto:`) and **WhatsApp/Slack** (`wa.me`) modes and copy or send clarifying questions—blockers first.
- **First-Time User Friendly** — Includes an interactive **How to use?** guide modal, a floating scroll-down hint, and four selectable themes (*Dark Blue*, *Dark*, *Light*, *Pastel Pink*).

---

## Tech Stack

- **Frontend:** React, Vite, CSS (`src/styles.css`)
- **Backend:** Python (Flask) via `app.py`
- **AI Gateway:** Prune API (`PRUNE_API_KEY`, `PRUNE_BASE_URL`, `LLM_MODEL`)

---

## Environment Setup (`.env`)
BriefReady uses **Prune** as an OpenAI-compatible AI gateway to connect the Flask backend to an LLM.
In the `.env` file in the root project folder (next to `app.py` and `package.json`) and fill in your credentials:

```env

VITE_USE_MOCK=false
VITE_API_URL=[https://api.withprune.com/v1](https://api.withprune.com/v1)
PRUNE_API_KEY=your_prune_api_key_here
LLM_MODEL=your_model_name_here
```

Don't have a Prune key? You can still test the entire frontend locally without any API key by setting VITE_USE_MOCK=true (runs on built-in sample/mock data), or swap VITE_API_URL, PRUNE_API_KEY, and LLM_MODEL for any other OpenAI-compatible API endpoint you use.

Use this if you want to run locally:
VITE_API_BASE_URL=http://127.0.0.1:5000
