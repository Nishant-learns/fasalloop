# FasalLoop System Architecture

## Core Data Model
`Field -> Crop Season -> Dated Events + Health Cases + Expense Ledger + Harvest Economics`

All state persists locally in browser `localStorage` so farmers retain their complete field memory even at `0 Kbps` in rural Bihar.

## Separation of Concerns (Safety & Reliability)
1. **Deterministic Rules (`src/lib/`):** Handles grain shrinkage physics, *karda* bag weight cuts, Days After Sowing (DAS), seasonal expense totals, and spray/drying weather thresholds.
2. **Real Live Environmental Data:** Open-Meteo forecast API (`src/lib/weather.js`) + browser GPS + live Bihar Agri RSS feed (`api/agri-feed.js`).
3. **Structured GenAI (`api/*.js`):** Gemini 2.5 Flash handles unstructured Hinglish/English voice notes, *parchi* Vision OCR, preliminary health observations, side-by-side visual follow-up comparisons, and context-aware Field AI Q&A.
4. **Offline-First Resilience:** Service Worker caches static routes/assets; heuristic parsers and deterministic math operate seamlessly when offline.
