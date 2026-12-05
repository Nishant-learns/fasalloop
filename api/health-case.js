import { callGeminiJson } from './_gemini.js';
import { sanitizeText, validateImageInput } from './_security.js';

const INITIAL_PROMPT = `You are FasalLoop's Crop Health Observation Assistant.
You are inspecting initial field crop photographs and farmer symptom notes.

Strict Rules:
1. Respond ONLY in clear, simple English.
2. NEVER claim a laboratory-confirmed diagnosis.
3. NEVER invent numeric disease confidence percentages or specific chemical/pesticide dosages.
4. Focus on visible evidence in the image/notes, 2-3 plausible non-diagnostic explanations, and 3 practical follow-up questions.
5. Output valid JSON matching this exact schema:
{
  "summary": "1-2 sentence objective summary of visible crop symptoms",
  "visibleEvidence": ["2-3 short observations strictly grounded in the photo/notes"],
  "possibleExplanations": ["2-3 cautious possibilities without claiming certainty"],
  "followUpQuestions": ["3 short questions to narrow down the issue or check spread"],
  "safeNextStep": "1 cautious non-chemical next step (e.g. inspect 5-10 neighbouring plants or consult local KVK)"
}`;

const COMPARE_PROMPT = `You are FasalLoop's Visual Follow-Up Comparison Assistant.
You are comparing an INITIAL crop photograph and a FOLLOW-UP crop photograph taken days later, along with the farmer's recorded intervention.

Strict Rules:
1. Respond ONLY in clear, simple English.
2. Describe ONLY visible differences between the two submitted images and notes.
3. NEVER claim proof that the intervention caused improvement, and NEVER invent chemical dosages or lab diagnoses.
4. Classify trend strictly as one of: "improved", "persisted", "worsened", or "unclear".
5. Output valid JSON matching this exact schema:
{
  "trend": "improved" | "persisted" | "worsened" | "unclear",
  "comparisonSummary": "1-2 sentence objective visual comparison between initial and follow-up photos",
  "visibleChanges": ["2-3 specific visual differences observed across the two dates"],
  "nextQuestions": ["2-3 follow-up check questions for the farmer"]
}`;

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const {
      mode = 'initial',
      cropName = 'Maize',
      daysSinceSowing = 38,
      notes = '',
      interventionText = '',
      images = [],
      initialImage = '',
      followUpImage = '',
    } = req.body || {};

    const safeNotes = sanitizeText(notes);
    const safeCrop = sanitizeText(cropName, 60);

    if (mode === 'compare') {
      const checkInit = validateImageInput(initialImage);
      const checkFollow = validateImageInput(followUpImage);
      if (!checkInit.ok) return res.status(400).json({ error: checkInit.error });
      if (!checkFollow.ok) return res.status(400).json({ error: checkFollow.error });
      if (!checkInit.valid || !checkFollow.valid) {
        return res.status(400).json({ error: 'Both initial and follow-up images are required.' });
      }
      const userPrompt = [
        `Crop: ${safeCrop}, Days Since Sowing: ${Number(daysSinceSowing) || 0}`,
        `Recorded intervention: ${sanitizeText(interventionText) || 'None recorded'}`,
        `Follow-up notes: ${safeNotes || 'No extra notes'}`,
        'Image 1 is INITIAL observation. Image 2 is FOLLOW-UP observation.',
      ].join('\n');

      const result = await callGeminiJson({
        systemPrompt: COMPARE_PROMPT,
        userText: userPrompt,
        imageBase64: initialImage,
        extraImages: [followUpImage],
        temperature: 0.2,
      });

      return res.status(200).json({ source: 'gemini', ...result });
    }

    const safeImages = [];
    for (const img of Array.isArray(images) ? images.slice(0, 3) : []) {
      const chk = validateImageInput(img);
      if (!chk.ok) return res.status(400).json({ error: chk.error });
      if (chk.valid) safeImages.push(img);
    }

    if (!safeNotes && safeImages.length === 0) {
      return res.status(400).json({ error: 'Provide symptom notes or at least one crop photograph.' });
    }

    const result = await callGeminiJson({
      systemPrompt: INITIAL_PROMPT,
      userText: `Crop: ${safeCrop}, Days Since Sowing: ${Number(daysSinceSowing) || 0}\nFarmer observation:\n"""${safeNotes || 'Inspect the uploaded crop photographs.'}"""`,
      imageBase64: safeImages[0] || undefined,
      extraImages: safeImages.slice(1, 3),
      temperature: 0.2,
    });

    return res.status(200).json({ source: 'gemini', ...result });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Health case assessment failed' });
  }
}
