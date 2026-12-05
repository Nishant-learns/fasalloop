import { callGeminiJson } from './_gemini.js';
import { sanitizeText, validateImageInput } from './_security.js';

const SYSTEM_PROMPT = `You are FasalLoop's Agricultural Trade & Sale-Slip (Parchi) Auditor for Bihar, India.
Extract structured grain offer details from messy farmer/trader text OR an image of a handwritten mandi slip (parchi).

Strict Rules:
1. Respond ONLY in clear, simple English.
2. NEVER invent numbers that are not stated or written. Use null for missing fields.
3. NEVER estimate grain moisture % visually from a crop photo — only extract moisture % if stated or written.
4. Recognize Bihar trade terms: karda/kadta (extra kg cut per 50 kg bag), bhada/tempo (transport), palledari (loading), sukhai (drying).
5. Output valid JSON matching this exact schema:
{
  "extractedSummary": "1 crisp English sentence summarizing the quote or parchi",
  "fields": {
    "cropId": "maize" | "paddy" | "wheat" | null,
    "initialWeightQ": number | null,
    "initialMoisture": number | null,
    "targetMoisture": number | null,
    "wetPricePerQ": number | null,
    "wetKardaKgPerBag": number | null,
    "wetTransportTotal": number | null,
    "dryPricePerQ": number | null,
    "dryKardaKgPerBag": number | null,
    "dryingCostPerQ": number | null,
    "dryTransportTotal": number | null,
    "mandiName": string | null,
    "mandiPricePerQ": number | null
  },
  "hiddenTraps": ["short bullet on any deduction, karda, or unfavorable term found"],
  "missingQuestions": ["short bullet on missing info to ask the buyer before loading"]
}`;

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { text = '', imageBase64 = '', mimeType = 'image/png', currentCropId = 'maize' } = req.body || {};
    const safeText = sanitizeText(text);
    const imgCheck = validateImageInput(imageBase64, mimeType);
    if (!imgCheck.ok) {
      return res.status(400).json({ error: imgCheck.error });
    }
    if (!safeText && !imgCheck.valid) {
      return res.status(400).json({ error: 'Provide trader quote text or a parchi image.' });
    }

    const userPrompt = [
      `Current selected crop context: ${sanitizeText(currentCropId, 32)}.`,
      safeText ? `Trader quote / note:\n"""${safeText}"""` : 'Inspect the attached handwritten parchi image carefully.',
    ].join('\n\n');

    const result = await callGeminiJson({
      systemPrompt: SYSTEM_PROMPT,
      userText: userPrompt,
      imageBase64: imgCheck.valid ? imageBase64 : undefined,
      mimeType: imgCheck.valid ? imgCheck.mime : mimeType,
      temperature: 0.1,
    });

    return res.status(200).json({ source: 'gemini', ...result });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to parse offer' });
  }
}
