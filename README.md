# FasalLoop — Crop-Season Operating System for Farmers

**FasalLoop** (*"Your field has a memory"*) is a multi-page, offline-resilient **Crop-Season Operating System** built for farmers in Bihar:

`Field → Crop Season → Crop-Specific Growth Stage → Decisions & Tasks → Field Records → Next Stage → Harvest & P&L`

---

## Core Architecture

1. **Crop Command Centre (`/` — `OverviewPage.jsx`):**
   - Answers *Where is my crop now? What needs my attention? What should I do next?*
   - **Field Identity & Spatial Context**, **Crop Status (DAS + Active Stage)**, **Clickable Crop Journey Navigator**, **Environmental Intelligence** (live Open-Meteo), **Attention Required**, **Open Health Cases**, and **Season Financial Picture**.
2. **Crop-Specific Lifecycle & Reusable Stage Workspace (`/fields/:fieldId/seasons/:seasonId/stages/:stageId` — `StageWorkspace.jsx`):**
   - Distinct stage lifecycles configured per crop (`stageDefinitions.js`): **Maize (8 stages)**, **Wheat (7 stages including Crown Root Initiation)**, and **Paddy (7 stages)**.
   - Single reusable workspace template with 8 sections: Context Header, Stage Overview & Checklist, Proactive **Intelligent Task Centre** (`taskEngine.js` answering What / Why / Trigger / Source / Outcome), Crop Health, 7-Day Weather & Advisories, Stage Activities & Expenses, Field Journal (requiring farmer confirmation), and Next Stage Transition (requires explicit farmer confirmation).
3. **Health Loop (`HealthCasesPanel.jsx`, `/health`, `/api/health-case`):**
   - Upload up to 3 compressed photos + symptom voice/text -> preliminary non-diagnostic assessment -> record intervention & cost -> upload follow-up photo for side-by-side AI visual comparison (`improved`, `persisted`, `worsened`).
4. **Harvest & Market (`/harvest` — `NamiMandi` Engine + Parchi OCR):**
   - Compares immediate sale vs. dry-first shrinkage ($W_f = W_i \times \frac{100 - M_i}{100 - M_f}$), detects hidden per-bag *karda* cuts via handwritten *parchi* Vision OCR, and computes Season Net Profit net of all logged expenses.
5. **Resilient Dual-Provider AI + Offline Engine (`api/_gemini.js`):**
   - OpenRouter primary (`nvidia/nemotron-3.5-super-vl:free` / `google/gemma-4-26b-a4b-it:free` / `openrouter/free`) with automatic **Google Gemini** fallback (`gemini-2.5-flash` → `gemini-2.5-flash-lite` → `gemini-2.0-flash`), plus `0-Kbps` offline heuristic fallbacks and `localStorage` persistence.

---

## Local Setup & Tests

```bash
npm install
cp .env.example .env.local
npm test
npm run dev
```
