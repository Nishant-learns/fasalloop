const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const MAX_BASE64_CHARS = 3_500_000; // ~2.5 MB decoded image cap
const MAX_TEXT_CHARS = 4000;

/**
 * Strips ASCII control characters and caps text length for safe downstream prompting.
 */
export function sanitizeText(value, maxLen = MAX_TEXT_CHARS) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, maxLen);
}

/**
 * Enforces HTTP POST for mutation/inference endpoints. Returns false and sends 405 if invalid.
 */
export function requirePostMethod(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return false;
  }
  return true;
}

/**
 * Validates optional base64/data-URL image payloads for allowlisted MIME types and max byte size.
 */
export function validateImageInput(dataUrlOrBase64, declaredMime = 'image/jpeg') {
  if (!dataUrlOrBase64) return { ok: true, valid: false };
  if (typeof dataUrlOrBase64 !== 'string') {
    return { ok: false, error: 'Invalid image payload format.' };
  }
  if (dataUrlOrBase64.length > MAX_BASE64_CHARS) {
    return { ok: false, error: 'Image exceeds maximum compressed upload size (2.5 MB).' };
  }

  let mime = String(declaredMime || 'image/jpeg').toLowerCase();
  const dataPrefixMatch = dataUrlOrBase64.match(/^data:([^;]+);base64,/i);
  if (dataPrefixMatch) {
    mime = dataPrefixMatch[1].toLowerCase();
  }

  if (!ALLOWED_MIME_TYPES.has(mime)) {
    return { ok: false, error: `Unsupported image type (${mime}). Allowed: JPEG, PNG, WEBP.` };
  }

  return { ok: true, valid: true, mime };
}
