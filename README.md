# FasalLoop — Your Field Has a Memory

**FasalLoop** is a multi-page, offline-resilient AI crop lifecycle and decision intelligence platform built for farmers in Bihar. It connects **crop growth tracking**, **live local weather**, **visual crop health follow-ups**, **season expense ledgers**, and **harvest sale economics** into one continuous field memory from sowing to sale.

---

## Multi-Page Architecture (`/` → `/advisory`)

1. **Overview (`/`):** Active field command center — crop age (Days After Sowing), farmer-confirmed growth stage, latest field photo, open health cases, live weather summary, season expenses, and estimated net season profit.
2. **Crop Journey & AI Memory (`/journey`):** Interactive 5-stage stepper (`Germination` → `Vegetative` → `Tasseling / Flowering` → `Grain Fill` → `Harvest Ready`), stage inspection playbooks, full-context **Ask FasalLoop AI** (`/api/ask-field`), voice/text AI journal logging (`/api/parse-journal`), and chronological photo timeline.
3. **Health Loop (`/health`):** The **Intervention → Outcome Loop** (`/api/health-case`). Upload up to 3 compressed photos + symptom voice/text -> Gemini preliminary non-diagnostic assessment -> record intervention & cost -> upload follow-up photo for side-by-side AI visual comparison (`improved`, `persisted`, `worsened`).
4. **Cost Ledger (`/ledger`):** Tracks Seeds, Fertiliser, Irrigation, Labour, Crop Care, and Transport costs across the season and calculates average cost per Katha.
5. **Harvest Economics & Parchi Audit (`/harvest`):** Evaluates buyer offers, hidden per-bag *karda* cuts, optional moisture shrinkage ($W_f = W_i \times \frac{100 - M_i}{100 - M_f}$), handwritten trader slip (*parchi*) Vision OCR (`/api/parse-offer`), grounded negotiation briefs (`/api/explain-decision`), and total Season P&L.
6. **Weather, News & Support (`/advisory`):** Live Open-Meteo 4-day forecast (with browser GPS or Bihar district selector), real Spray & Sun-Drying windows, live Bihar agriculture RSS headlines (`/api/agri-feed`), verified KVK/scheme helplines, and 1-click WhatsApp/KVK summary export.

---

## Real Data & Honest Boundaries

- **Real Live Data:** Open-Meteo real-time Bihar forecasts, Google News Bihar agriculture RSS headlines (`/api/agri-feed`), and verified GoI 2026–27 MSPs (`Maize ₹2,410/qtl`, `Paddy ₹2,441/qtl`, `Wheat ₹2,585/qtl`).
- **Demo Fixtures Clearly Labeled:** Pre-loaded `Field 01 — Katihar Maize (Demo)` timeline and canvas sample leaf/*parchi* images exist solely so evaluators can test visual comparisons immediately.
- **Safety Boundaries:** Health AI never claims laboratory-confirmed diagnoses, confidence percentages, or chemical dosages, and explicitly states that visual follow-up comparison is not proof of causation.

---

## Local Setup & Verification

```bash
npm install
cp .env.example .env.local
# Set GEMINI_API_KEY in .env.local
npm test
npm run dev
```
