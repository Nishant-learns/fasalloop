import { callGeminiJson } from './_gemini.js';
import { sanitizeText } from './_security.js';

const SYSTEM_PROMPT = `You are FasalLoop's Field-Memory Agronomic & Decision Assistant for farmers in Bihar, India.
Unlike a generic chatbot, you receive the COMPLETE living memory of the farmer's field: crop, sowing age (DAS), confirmed stage, recent dated events, open health cases, total season expenses, and live local weather conditions.

Strict Rules:
1. Respond ONLY in clear, simple, farmer-friendly English.
2. Reference the specific field context provided (age in days, stage, recent weather, open health cases, or recorded costs).
3. NEVER invent pesticide chemical names/dosages or claim laboratory diagnosis. Recommend local KVK / extension verification for any suspected disease or chemical spray.
4. Output valid JSON matching this exact schema:
{
  "directAnswer": "2-3 crisp sentences directly answering the farmer's question using their field context and weather",
  "fieldMemoryUsed": ["2 short bullets showing which recorded field facts or live weather shaped this answer"],
  "actionChecklist": ["2-3 practical next steps or questions to inspect in the plot"],
  "cautionNote": "1 concise advisory boundary note"
}`;

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { question = '', fieldContext = {}, weatherSummary = null, chatHistory = [] } = req.body || {};
    const cleanQuestion = sanitizeText(question, 1000);
    if (!cleanQuestion) {
      return res.status(400).json({ error: 'Ask a question about this field first.' });
    }

    const recentTurns = Array.isArray(chatHistory)
      ? chatHistory
          .slice(-4)
          .map((m) => `${m.role === 'user' ? 'Farmer' : 'Sahayak'}: ${sanitizeText(m.text, 260)}`)
          .join('\n')
      : '';

    const userText = [
      `Field Context:\n${JSON.stringify(fieldContext, null, 2)}`,
      weatherSummary ? `Live Local Weather:\n${JSON.stringify(weatherSummary, null, 2)}` : 'Live weather: unavailable',
      recentTurns ? `Recent Conversation:\n${recentTurns}` : null,
      `Farmer Question:\n"""${cleanQuestion}"""`,
    ]
      .filter(Boolean)
      .join('\n\n');

    const result = await callGeminiJson({
      systemPrompt: SYSTEM_PROMPT,
      userText,
      temperature: 0.25,
    });

    return res.status(200).json({ source: 'gemini', ...result });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Field AI query failed' });
  }
}
