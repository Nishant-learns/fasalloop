# FasalLoop — Crop-Season Operating System for Bihar Farmers

[![CI Status](https://github.com/Nishant-learns/fasalloop/actions/workflows/ci.yml/badge.svg)](https://github.com/Nishant-learns/fasalloop/actions/workflows/ci.yml)
![React](https://img.shields.io/badge/React-18-143325?style=flat-square)
![Vite](https://img.shields.io/badge/Vite-6-C98A12?style=flat-square)
![Tests](https://img.shields.io/badge/Unit_Tests-16_Passing-15803D?style=flat-square)
![Offline](https://img.shields.io/badge/Offline_Ready-0_Kbps-1E4A36?style=flat-square)

**Live Deployed Portal:** https://fasalloop.vercel.app  
**Public GitHub Repository:** https://github.com/Nishant-learns/fasalloop  

> **FasalLoop** (*"Your field has a memory"*) is an intelligent, offline-resilient **Crop-Season Operating System** built for farmers in Bihar (*PromptWars x Quad Patna 2026*). Instead of disconnected calculators or disease chatbots, FasalLoop models the full lifecycle:
>
> `Field → Crop Season → Crop-Specific Stage Workspace → Proactive Tasks → Health Follow-Up Loop → Expense Ledger → Harvest & Parchi Audit`

---

## Executive Summary & Multi-Tiered Execution Architecture

FasalLoop pairs deterministic agronomic/financial rules with multimodal AI perception so large language models never invent rupee totals, growth transitions, or chemical dosages:

1. **Tier 1 — Deterministic Rules, Shrinkage Physics & Task Engine (`src/lib/`):**
   - **Proactive Task Engine ([`taskEngine.js`](src/lib/taskEngine.js)):** Combines crop-specific lifecycle definitions ([`stageDefinitions.js`](src/lib/stageDefinitions.js)), Days After Sowing (DAS), live Open-Meteo 7-day forecasts ([`weather.js`](src/lib/weather.js)), and open health incidents to suggest stage actions explaining *What, Why, Trigger, Source, and Outcome*.
   - **NamiMandi Grain Economics ([`moistureMath.js`](src/lib/moistureMath.js)):** Evaluates immediate wet sale vs. sun-drying ($W_f = W_i \times \frac{100 - M_i}{100 - M_f}$), hidden *karda* cuts per 50 kg bag, break-even dry price, and storage spoilage windows against verified GoI 2026–27 MSPs.
2. **Tier 2 — Resilient Dual-Provider Multimodal AI Router (`api/_gemini.js`):**
   - Tries **OpenRouter** first (`nvidia/nemotron-3.5-super-vl:free` / `google/gemma-4-26b-a4b-it:free` / `openrouter/free`) with a 9-second timeout, and automatically hands over to **Google Gemini** (`gemini-2.5-flash` → `gemini-2.5-flash-lite` → `gemini-2.0-flash`) on rate-limits or transient failures.
   - Powers handwritten *parchi* Vision OCR (`api/parse-offer.js`), preliminary health observation & 2-image follow-up comparison (`api/health-case.js`), voice/text journal structuring (`api/parse-journal.js`), and full field-memory Q&A (`api/ask-field.js`).
3. **Tier 3 — Farmer Sovereignty & Safety Guardrails (`api/_security.js`):**
   - **Human Stage & Record Confirmation:** Never auto-advances crop stages purely from elapsed days or saves AI-extracted journal rows without farmer approval.
   - **Medical/Agronomic Boundaries:** Never claims laboratory-confirmed diagnoses, never invents numeric confidence percentages or pesticide dosages, and states clearly that follow-up photo comparisons do not prove treatment causation.

---

## How the System Works

```mermaid
sequenceDiagram
    autonumber
    actor Farmer as Farmer / Advisor
    participant UI as FasalLoop Workspace (React + Router)
    participant Engine as Deterministic Core (Stage / Task / NamiMandi)
    participant Weather as Open-Meteo 7-Day + RSS Feed
    participant AI as Dual Router (OpenRouter -> Gemini)
    participant Store as LocalStorage + Service Worker

    Farmer->>UI: Open Field & Click Stage (/stages/:stageId)
    UI->>Weather: Fetch Live District/GPS Forecast & Agri News
    UI->>Engine: Evaluate Stage Checklist, Weather Rules & Open Cases
    Engine-->>UI: Render Proactive Tasks (What / Why / Trigger / Source)
    Farmer->>UI: Upload Crop Photo / Handwritten Parchi / Voice Note
    UI->>AI: Validate MIME/Size -> Extract Structured JSON
    AI-->>UI: Preliminary Findings / Extracted Offer Terms
    Farmer->>Store: Confirm Record, Intervention Cost, or Stage Transition
    Store->>Engine: Sync Season Spend directly into Harvest P&L
```

---

## Clean Engineering & System Architecture

```mermaid
flowchart TD
    Shell["AppShell (Sidebar + GPS/District + 0-Kbps Toggle + Bottom Nav)"] --> Overview["/ Command Centre (OverviewPage)"]
    Shell --> Stage["/fields/:fieldId/seasons/:seasonId/stages/:stageId (StageWorkspace)"]
    Shell --> Health["/health (HealthCasesPanel)"]
    Shell --> Ledger["/ledger (Cost Ledger)"]
    Shell --> Harvest["/harvest (NamiMandi + Parchi OCR + Season P&L)"]
    Shell --> Advisory["/advisory (7-Day Weather + RSS News + Schemes)"]

    Stage --> TaskEng["taskEngine.js"]
    Stage --> StageDef["stageDefinitions.js (Maize 8 / Wheat 7 / Paddy 7)"]
    Harvest --> Math["moistureMath.js + crops.js"]
    Health --> Vision["api/health-case.js -> api/_gemini.js"]
    Harvest --> Parchi["api/parse-offer.js -> api/_gemini.js"]
```

| Engineering Principle | Implementation in FasalLoop | Location |
|---|---|---|
| **Separation of State & Routing** | Centralized store hook manages fields, seasons, offline queues, and weather separately from routing UI; global `ErrorBoundary` + 404 recovery guard runtime safety. | [`useFasalStore.js`](src/hooks/useFasalStore.js), [`ErrorBoundary.jsx`](src/components/ErrorBoundary.jsx) |
| **Shared Client Utilities** | Unified `postJson` API wrapper (with timeouts) and shared `startVoiceDictation` speech helper eliminate duplicated logic across panels. | [`apiClient.js`](src/lib/apiClient.js), [`speech.js`](src/lib/speech.js) |
| **Crop-Specific Lifecycle Polymorphism** | Separate stage definitions configured cleanly per crop (e.g., Wheat *Crown Root Initiation* vs. Maize *Tasseling & Silking*). | [`stageDefinitions.js`](src/lib/stageDefinitions.js) |
| **Single Reusable Stage Template** | One `StageWorkspace` component renders all contextual stage sections dynamically from route params and config—zero duplicated stage pages. | [`StageWorkspace.jsx`](src/pages/StageWorkspace.jsx) |
| **Deterministic Accounting & Physics** | Grain shrinkage, *karda* deductions, break-even pricing, and season P&L execute purely in unit-tested JS. | [`moistureMath.js`](src/lib/moistureMath.js) |

---

## Security, Privacy & Verified Data Boundaries

- **Server-Side Input Hardening ([`api/_security.js`](api/_security.js)):** Enforces `POST`-only checks (`requirePostMethod`), image MIME allowlisting (`JPEG`, `PNG`, `WEBP`), control-character sanitization, bounded text lengths, and `2.5 MB` upload caps across all API routes.
- **Defense-in-Depth HTTP Headers ([`vercel.json`](vercel.json)):** Configures `Strict-Transport-Security` (HSTS), `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `X-XSS-Protection: 1; mode=block`, `Referrer-Policy`, and `Permissions-Policy`.
- **Key Isolation:** `OPENROUTER_API_KEY` and `GEMINI_API_KEY` live strictly in server environment variables—never bundled into frontend JavaScript.
- **Data Integrity & Honest Demo Markers:** Real Open-Meteo forecasts, Google News RSS headlines, and PIB GoI 2026–27 MSPs (`Maize ₹2,410/qtl`, `Paddy ₹2,441/qtl`, `Wheat ₹2,585/qtl`) are kept distinct from clearly marked sample demo field records and sample reference images in [`public/images/`](public/images).

---

## Accessibility & Inclusive Design (WCAG 2.1 AA)

| WCAG Principle | Implementation in FasalLoop |
|---|---|
| **Perceivable** | High-contrast Harvest Ledger palette (`#143325` forest, `#F2B830` AAA gold on dark surfaces, `#F7F5EE` stone paper), `tabular-nums` ledger alignment, and semantic `aria-live="polite"` status announcements. |
| **Operable** | Skip-to-main-content link, `Escape` drawer dismissal, `:focus-visible` keyboard rings, voice dictation input, and `>= 44px` mobile touch targets. |
| **Understandable** | Crisp English copy with Hinglish voice/text support, plain explanations (*Why / Trigger / Source*) on every proactive task, and explicit confirmation before AI records save. |
| **Robust** | Semantic HTML5 landmarks (`role="main"`, `role="navigation"`, `role="complementary"`), accessible 404 fallback ([`NotFoundPage.jsx`](src/pages/NotFoundPage.jsx)), and `0-Kbps` offline fallback. |

---

## Testing, CI/CD & Quality Assurance

- **16 Automated Unit & API Contract Tests ([`tests/core.test.js`](tests/core.test.js), [`tests/api.test.js`](tests/api.test.js)):** Covers grain shrinkage math, *karda* cuts, break-even pricing, 3-crop stage divergence, task deduplication, weather thresholds, offline heuristics, expense totals, and HTTP `405`/`400`/MIME endpoint contracts.
- **ESLint Code Quality ([`eslint.config.js`](eslint.config.js)):** Enforces clean code checks across `src/`, `api/`, `tests/`, and `public/sw.js`.
- **Continuous Integration ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)):** Automatically runs `npm ci`, `npm run lint`, `npm test`, and `npm run build` on every push to `main`.

## Local Setup

```bash
npm install
cp .env.example .env.local
# Add OPENROUTER_API_KEY and/or GEMINI_API_KEY in .env.local
npm test
npm run dev
```
