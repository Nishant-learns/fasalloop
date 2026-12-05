import { callGeminiJson } from './_gemini.js';
import { requirePostMethod } from './_security.js';

const SYSTEM_PROMPT = `You are FasalLoop's Post-Harvest Financial & Storage Decision Advisor for Bihar farmers.
You receive pre-computed, verified numbers from a deterministic grain calculator.

Strict Rules:
1. Respond ONLY in clear, accessible English.
2. NEVER recalculate or invent rupee amounts — cite ONLY the exact numbers provided in the input JSON.
3. Output valid JSON matching this exact schema:
{
  "headlineVerdict": "1 crisp sentence stating best option and exact net rupee advantage",
  "whyItWins": ["2 to 3 short bullets citing shrinkage weight, karda cuts, and costs"],
  "buyerNegotiationPoints": ["3 specific verification points before loading grain"],
  "storageAndRiskPlan": ["2 practical steps based on moisture % and safe holding window"]
}`;

export default async function handler(req, res) {
  if (!requirePostMethod(req, res)) return;

  try {
    const { analysisSummary } = req.body || {};
    if (!analysisSummary || typeof analysisSummary !== 'object') {
      return res.status(400).json({ error: 'Missing analysisSummary payload.' });
    }

    const result = await callGeminiJson({
      systemPrompt: SYSTEM_PROMPT,
      userText: `Verified deterministic calculation:\n${JSON.stringify(analysisSummary, null, 2)}`,
      temperature: 0.25,
    });

    return res.status(200).json({ source: 'gemini', ...result });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to generate decision brief' });
  }
}
