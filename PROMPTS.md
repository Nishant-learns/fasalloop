# FasalLoop — Prompt Architecture & Guardrails

FasalLoop keeps deterministic accounting, weather thresholds, and moisture shrinkage inside unit-tested JavaScript (`src/lib/`), while AI inference uses a **resilient dual-provider router** (`api/_gemini.js`): **OpenRouter** (`nvidia/nemotron-3.5-super-vl:free` / `openrouter/free`) responds first, and **Google Gemini** (`gemini-2.5-flash` → `gemini-2.5-flash-lite` → `gemini-2.0-flash`) automatically takes charge if OpenRouter fails or rate-limits:

- `POST /api/ask-field`: Receives full field context (crop, DAS, stage, live weather, open health cases, expenses) and answers farmer questions specifically for that plot without inventing chemical dosages.
- `POST /api/parse-journal`: Extracts structured timeline/expense entries from voice or text updates without inventing unstated numbers.
- `POST /api/health-case`:
  - `mode: "initial"` inspects up to 3 photos + notes strictly non-diagnostically.
  - `mode: "compare"` compares Initial vs. Follow-Up images side-by-side (`improved | persisted | worsened`) while explicitly clarifying visual comparison is not causation proof.
- `POST /api/parse-offer` & `POST /api/explain-decision`: Audits trader quotes/handwritten *parchis* and explains pre-computed ledger outputs.
