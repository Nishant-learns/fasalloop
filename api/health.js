export default function handler(req, res) {
  res.status(200).json({
    ok: true,
    service: 'FasalLoop API',
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    timestamp: new Date().toISOString(),
  });
}
