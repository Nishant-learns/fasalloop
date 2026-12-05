import React, { useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  FileText,
  Mic,
  MicOff,
  AlertTriangle,
  HelpCircle,
  Sparkles,
  WifiOff,
  ArrowDownToLine,
  Loader2,
} from 'lucide-react';
import { compressImageFile, getSampleParchiImage } from '../lib/sampleParchi.js';
import { parseOfferOfflineHeuristic } from '../lib/offlineHeuristic.js';

const SAMPLE_QUOTES = [
  'Trader Ramesh in Katihar offering Rs 2220/qtl as-is for 20 qtl maize at 20% moisture, or Rs 2560/qtl if dried to 14%. Asking 1.5 kg karda per 50 kg bag. Tempo bhada Rs 800, sukhai Rs 30/qtl.',
];

function formatExtractedTags(fields = {}) {
  const tags = [];
  if (fields.initialWeightQ != null) tags.push(`Lot: ${fields.initialWeightQ} qtl`);
  if (fields.initialMoisture != null) tags.push(`Wet: ${fields.initialMoisture}%`);
  if (fields.targetMoisture != null) tags.push(`Target: ${fields.targetMoisture}%`);
  if (fields.wetPricePerQ != null) tags.push(`Wet Rate: ₹${fields.wetPricePerQ}/qtl`);
  if (fields.dryPricePerQ != null) tags.push(`Dry Rate: ₹${fields.dryPricePerQ}/qtl`);
  if (fields.dryKardaKgPerBag != null) tags.push(`Karda: ${fields.dryKardaKgPerBag} kg/bag`);
  if (fields.dryTransportTotal != null) tags.push(`Transport: ₹${fields.dryTransportTotal}`);
  if (fields.dryingCostPerQ != null) tags.push(`Drying: ₹${fields.dryingCostPerQ}/qtl`);
  return tags;
}

export default function OfferParserPanel({ cropId, isOfflineEffective, onApplyFields, onQueueOffline }) {
  const [quoteText, setQuoteText] = useState('');
  const [previewImage, setPreviewImage] = useState(null);
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [appliedFlash, setAppliedFlash] = useState(false);
  const fileInputRef = useRef(null);

  const handleVoiceInput = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError('Voice dictation is not supported in this browser. Type or paste the quote instead.');
      return;
    }
    setError('');
    const recognition = new SpeechRecognition();
    recognition.lang = 'en-IN';
    setListening(true);
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      setQuoteText((prev) => (prev ? `${prev} ${transcript}` : transcript));
      setListening(false);
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognition.start();
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const compressed = await compressImageFile(file);
      setPreviewImage(compressed);
    } catch (err) {
      setError(err.message || 'Could not process image.');
    }
  };

  const runAudit = async ({ overrideText, overrideImage } = {}) => {
    const activeText = overrideText !== undefined ? overrideText : quoteText;
    const activeImage = overrideImage !== undefined ? overrideImage : previewImage;

    if (!activeText.trim() && !activeImage) {
      setError('Enter a buyer quote or upload/generate a parchi slip first.');
      return;
    }

    setError('');
    setLoading(true);
    setAppliedFlash(false);

    if (isOfflineEffective) {
      const offlineRes = parseOfferOfflineHeuristic(activeText, cropId);
      setResult(offlineRes);
      onQueueOffline({
        text: activeText,
        imageBase64: activeImage?.dataUrl || '',
        mimeType: activeImage?.mimeType || 'image/jpeg',
        cropId,
      });
      setLoading(false);
      return;
    }

    try {
      const resp = await fetch('/api/parse-offer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: activeText,
          imageBase64: activeImage?.dataUrl || '',
          mimeType: activeImage?.mimeType || 'image/jpeg',
          currentCropId: cropId,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Audit failed');
      setResult(data);
    } catch (err) {
      setResult(parseOfferOfflineHeuristic(activeText, cropId));
      onQueueOffline({
        text: activeText,
        imageBase64: activeImage?.dataUrl || '',
        mimeType: activeImage?.mimeType || 'image/jpeg',
        cropId,
      });
      setError(`Live AI unreachable (${err.message}). Switched to 0-Kbps local parser and queued for sync.`);
    } finally {
      setLoading(false);
    }
  };

  const handleTrySampleParchi = async () => {
    setError('');
    setLoading(true);
    try {
      const sample = await getSampleParchiImage();
      setPreviewImage(sample);
      setQuoteText('');
      await runAudit({ overrideText: '', overrideImage: sample });
    } catch (err) {
      setLoading(false);
      setError(err.message || 'Could not load sample parchi image.');
    }
  };

  const handleApply = () => {
    if (!result?.fields) return;
    onApplyFields(result.fields);
    setAppliedFlash(true);
    setTimeout(() => setAppliedFlash(false), 2500);
  };

  const extractedTags = result ? formatExtractedTags(result.fields) : [];

  return (
    <section className="bg-ledger-surface border border-ledger-border rounded-xl p-4 sm:p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-ledger-ink">
            AI Offer &amp; Parchi (Sale Slip) Auditor
          </h3>
          <p className="text-xs sm:text-sm text-ledger-muted">
            Paste a trader message, dictate by voice, or scan a handwritten slip to extract terms and expose hidden karda cuts.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setPreviewImage(null);
              setQuoteText(SAMPLE_QUOTES[0]);
            }}
            className="text-xs font-semibold px-3 py-2 rounded-lg border border-ledger-border bg-ledger-bg hover:bg-ledger-surfaceAlt text-ledger-ink min-h-[38px]"
          >
            Load Sample Quote
          </button>
          <button
            type="button"
            onClick={handleTrySampleParchi}
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg bg-ledger-goldBg border border-ledger-gold/40 text-ledger-ink min-h-[38px]"
          >
            <Camera className="w-3.5 h-3.5 text-ledger-gold" />
            Scan Sample Parchi
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 space-y-3">
          <textarea
            rows={3}
            value={quoteText}
            onChange={(e) => setQuoteText(e.target.value)}
            placeholder="Example: Trader Ramesh offering Rs 2220/qtl wet for 20 qtl maize, or Rs 2560/qtl at 14% moisture with 1.5 kg karda per bag and Rs 800 tempo..."
            className="w-full rounded-lg border border-ledger-border bg-ledger-bg/50 px-3 py-2.5 text-sm text-ledger-ink"
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => runAudit()}
              disabled={loading}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-ledger-forest text-white text-sm font-semibold hover:bg-ledger-forestSoft disabled:opacity-60 min-h-[44px]"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : isOfflineEffective ? <WifiOff className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
              {loading ? 'Auditing...' : isOfflineEffective ? 'Parse Offline (0 Kbps)' : 'Audit with Gemini AI'}
            </button>

            <button
              type="button"
              onClick={handleVoiceInput}
              className={`inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg border text-sm font-medium min-h-[44px] ${
                listening ? 'border-ledger-terracotta bg-ledger-terracottaBg text-ledger-terracotta' : 'border-ledger-border bg-white text-ledger-ink'
              }`}
            >
              {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              {listening ? 'Listening...' : 'Speak Offer'}
            </button>

            <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg border border-ledger-border bg-white text-sm font-medium text-ledger-ink min-h-[44px]"
            >
              <FileText className="w-4 h-4" />
              Upload Parchi
            </button>
          </div>

          {previewImage && (
            <div className="flex items-center gap-3 p-2.5 rounded-lg border border-ledger-border bg-ledger-bg">
              <img src={previewImage.dataUrl} alt="Parchi slip preview" className="w-28 h-20 object-cover rounded border bg-white shrink-0" />
              <div className="flex-1 min-w-0 text-xs text-ledger-muted">
                Compressed slip ready for Gemini Vision OCR.
              </div>
              <button type="button" onClick={() => setPreviewImage(null)} className="text-xs font-semibold text-ledger-terracotta">
                Remove
              </button>
            </div>
          )}

          {error && <p className="text-xs text-ledger-terracotta">{error}</p>}
        </div>

        <div className="lg:col-span-5 rounded-xl border border-ledger-border bg-ledger-bg p-3.5 flex flex-col justify-between">
          {!result ? (
            <div className="text-xs text-ledger-muted space-y-2 my-auto py-3">
              <p className="font-semibold text-ledger-ink">Automatic Audit Checks</p>
              <ul className="space-y-1.5 list-disc pl-4">
                <li>Extracts wet vs. dry rates, weight, and buyer conditions.</li>
                <li>Exposes hidden per-bag <strong>karda</strong> deductions.</li>
                <li>Lists missing buyer questions before loading grain.</li>
              </ul>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold px-2 py-0.5 rounded bg-ledger-forest/10 text-ledger-forest">
                  {result.source === 'gemini' ? 'Gemini Audit' : 'Offline Audit'}
                </span>
                <button
                  type="button"
                  onClick={handleApply}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-ledger-forest text-white text-xs font-semibold min-h-[34px]"
                >
                  {appliedFlash ? <CheckCircle2 className="w-3.5 h-3.5" /> : <ArrowDownToLine className="w-3.5 h-3.5" />}
                  {appliedFlash ? 'Applied' : 'Apply to Calculator'}
                </button>
              </div>
              <p className="text-xs font-medium text-ledger-ink">{result.extractedSummary}</p>
              {extractedTags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {extractedTags.map((tag) => (
                    <span key={tag} className="text-[11px] font-mono px-2 py-0.5 rounded bg-white border border-ledger-border">
                      {tag}
                    </span>
                  ))}
                </div>
              )}
              {result.hiddenTraps?.length > 0 && (
                <div className="p-2.5 rounded-lg bg-ledger-terracottaBg border border-ledger-terracotta/25 space-y-1 text-xs">
                  <p className="font-bold text-ledger-terracotta flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" /> Hidden Deductions
                  </p>
                  <ul className="list-disc pl-4">
                    {result.hiddenTraps.map((t, i) => <li key={i}>{t}</li>)}
                  </ul>
                </div>
              )}
              {result.missingQuestions?.length > 0 && (
                <div className="p-2.5 rounded-lg bg-white border border-ledger-border space-y-1 text-xs">
                  <p className="font-bold text-ledger-forest flex items-center gap-1">
                    <HelpCircle className="w-3.5 h-3.5" /> Ask Buyer
                  </p>
                  <ul className="list-disc pl-4 text-ledger-muted">
                    {result.missingQuestions.map((q, i) => <li key={i}>{q}</li>)}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
