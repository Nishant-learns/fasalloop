const OPENROUTER_ENDPOINT = 'https://openrouter.ai/api/v1/chat/completions';
const OPENROUTER_VISION_MODELS = ['nvidia/nemotron-3.5-super-vl:free', 'google/gemma-4-26b-a4b-it:free'];
const OPENROUTER_TEXT_MODELS = ['nvidia/nemotron-3.5-super-vl:free', 'openrouter/free'];
const GEMINI_MODELS = ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.0-flash'];

function extractJsonObject(rawText = '') {
  const trimmed = String(rawText)
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();

  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1));
    }
    throw new Error('Response was not valid JSON.');
  }
}

async function tryOpenRouter({ systemPrompt, userText, imageBase64, mimeType, extraImages, temperature }) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) return null;

  const allImages = [imageBase64, ...(extraImages || [])].filter(Boolean);
  const hasImages = allImages.length > 0;
  const models = hasImages ? OPENROUTER_VISION_MODELS : OPENROUTER_TEXT_MODELS;

  const userContent = hasImages
    ? [
        { type: 'text', text: `${userText}\n\nRespond ONLY with valid JSON.` },
        ...allImages.map((img) => ({
          type: 'image_url',
          image_url: {
            url: img.startsWith('data:') ? img : `data:${mimeType || 'image/jpeg'};base64,${img}`,
          },
        })),
      ]
    : `${userText}\n\nRespond ONLY with valid JSON.`;

  for (const model of models) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 9000);
    try {
      const resp = await fetch(OPENROUTER_ENDPOINT, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': 'https://fasalloop.vercel.app',
          'X-Title': 'FasalLoop',
        },
        body: JSON.stringify({
          model,
          temperature,
          max_tokens: 1800,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userContent },
          ],
        }),
      });
      clearTimeout(timeoutId);

      if (!resp.ok) continue;
      const data = await resp.json();
      const content = data?.choices?.[0]?.message?.content;
      if (!content) continue;
      return extractJsonObject(content);
    } catch {
      clearTimeout(timeoutId);
      continue;
    }
  }
  return null;
}

async function requestGeminiModel({ model, apiKey, systemPrompt, parts, temperature }) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
  return fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: systemPrompt }] },
      contents: [{ role: 'user', parts }],
      generationConfig: {
        temperature,
        responseMimeType: 'application/json',
      },
    }),
  });
}

/**
 * Primary AI Router:
 * 1) Tries OpenRouter first for fast free-tier throughput.
 * 2) If OpenRouter fails, rate-limits, or returns invalid JSON, Gemini takes charge automatically.
 */
export async function callGeminiJson({
  systemPrompt,
  userText,
  imageBase64,
  mimeType,
  extraImages = [],
  temperature = 0.2,
}) {
  const openRouterResult = await tryOpenRouter({
    systemPrompt,
    userText,
    imageBase64,
    mimeType,
    extraImages,
    temperature,
  });
  if (openRouterResult) {
    return openRouterResult;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('Both OpenRouter and GEMINI_API_KEY failed or are not configured.');
  }

  const parts = [{ text: userText }];
  if (imageBase64) {
    parts.push({
      inline_data: {
        mime_type: mimeType || 'image/jpeg',
        data: imageBase64.replace(/^data:[^;]+;base64,/, ''),
      },
    });
  }
  for (const img of extraImages) {
    if (!img) continue;
    parts.push({
      inline_data: {
        mime_type: 'image/jpeg',
        data: img.replace(/^data:[^;]+;base64,/, ''),
      },
    });
  }

  let lastError = null;
  for (const model of GEMINI_MODELS) {
    const response = await requestGeminiModel({ model, apiKey, systemPrompt, parts, temperature });

    if (response.status === 503 || response.status === 429) {
      lastError = `Model ${model} busy (${response.status})`;
      continue;
    }

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Gemini API error (${response.status}): ${errText.slice(0, 220)}`);
    }

    const data = await response.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      lastError = `Model ${model} returned empty output`;
      continue;
    }

    return extractJsonObject(rawText);
  }

  throw new Error(lastError || 'All AI providers are currently busy.');
}
