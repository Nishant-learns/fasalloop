# FasalLoop — Phased Engineering Build Plan

**Product:** FasalLoop (*"Your field has a memory"*)  
**Goal:** Production-grade, multi-page AI Crop Lifecycle, Health Follow-Up & Harvest Economics web application built for real farmers in Bihar.

## Phase 1 — Foundation, Docs & SPA Routing Shell
- Fresh Git repository (`fasalloop/`) with Vite + React 18 + `react-router-dom` + Tailwind CSS + Vercel Serverless Functions.
- Proper SPA rewrites in `vercel.json` so deep links (`/journey`, `/health`, `/ledger`, `/harvest`, `/advisory`) never 404.
- SEO `<meta>`, Open Graph, JSON-LD, Service Worker (`public/sw.js`), and accessible design tokens (`PLAN.md`, `ARCHITECTURE.md`, `PROMPTS.md`, `README.md`).

## Phase 2 — Deterministic Domain Engine, Real Weather & Unit Tests
- `src/lib/crops.js`: Verified GoI 2026–27 MSPs, Bihar districts + coordinates, safe-storage limits.
- `src/lib/stagePlaybooks.js`: Agronomic inspection checklists and stage playbooks across all 5 growth stages for Maize, Paddy, and Wheat.
- `src/lib/weather.js`: Real Open-Meteo API integration + browser GPS (`navigator.geolocation`) with Bihar district coordinate fallback and Spray/Drying suitability engine.
- `src/lib/moistureMath.js`: Deterministic grain dry-matter shrinkage, *karda* cuts, break-even price, and sensitivity matrix.
- `src/lib/fasalData.js` & `src/lib/fasalStorage.js`: Multi-field season memory (`localStorage`) + clearly labeled demo season.
- `tests/core.test.js`: Automated unit tests verified via `node --test`.

## Phase 3 — Serverless AI & Live News Backend (`api/`)
- `api/_gemini.js`: Resilient Gemini 2.5 Flash client with automatic fallback (`gemini-2.5-flash` -> `gemini-2.5-flash-lite` -> `gemini-2.0-flash`) on `503`/`429`.
- `api/ask-field.js`: Full-memory contextual Field AI (receives crop, DAS, stage, weather, open health cases, and season expenses).
- `api/parse-journal.js`: Voice/text note extractor -> structured timeline & expense draft.
- `api/health-case.js`: Initial observation analysis + 2-image follow-up visual comparison (strictly non-diagnostic, zero invented dosages).
- `api/parse-offer.js` & `api/explain-decision.js`: Buyer quote / handwritten *parchi* auditor + grounded financial brief.
- `api/agri-feed.js`: Live Bihar Agriculture RSS headline fetcher with graceful offline fallback.

## Phase 4 — Multi-Page Responsive Startup UI
- `AppShell.jsx`: Desktop persistent sidebar + top contextual bar (Active Field switcher, GPS/District selector, 0-Kbps Offline Simulator toggle) + mobile bottom navigation bar.
- 6 dedicated routes: `/` (Overview), `/journey` (Interactive 5-Stage Crop Journey & AI Timeline), `/health` (Intervention → Outcome Health Loop), `/ledger` (Activity & Cost Ledger), `/harvest` (Harvest Economics & Parchi Audit), `/advisory` (Live 48h Weather, Bihar Agri News, Verified Schemes & WhatsApp/KVK Share Card).

## Phase 5 — Verification, GitHub Repo & Vercel Production Deploy
- Run `npm test` and `npm run build`.
- Create public GitHub repo (`Nishant-learns/fasalloop`) and deploy live to Vercel (`https://fasalloop.vercel.app`) with `GEMINI_API_KEY`.
- Verify live HTML routes and live `/api/*` endpoints via `curl`.
