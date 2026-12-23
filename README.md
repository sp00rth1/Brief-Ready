# BriefReady
npm install && npm run dev   (http://localhost:5173)

- `.env`: VITE_USE_MOCK=true uses the built-in mock analyzer; false calls POST /analyze (dev proxy to http://localhost:8000, or set VITE_API_URL).
- All network code and response mapping: src/services/api.js (normalize).
- src/lib/text.js: sensitive-data scan, vague words, quote matching, brief and reply builders.
