import React, { useRef, useState } from 'react';
import {
  Calendar,
  Camera,
  CheckCircle2,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  Sparkles,
  WifiOff,
} from 'lucide-react';
import { CROP_STAGES, STAGE_PLAYBOOKS } from '../lib/stagePlaybooks.js';
import { EXPENSE_CATEGORIES } from '../lib/fasalData.js';
import { compressImageFile } from '../lib/sampleParchi.js';
import { parseJournalOfflineHeuristic } from '../lib/offlineHeuristic.js';

export default function JourneyPage({
  field,
  crop,
  daysSinceSowing,
  seasonExpenses,
  weather,
  isOfflineEffective,
  onAddEvent,
  onUpdateStage,
}) {
  const [selectedStage, setSelectedStage] = useState(field.confirmedStage || 'Vegetative');
  const [noteText, setNoteText] = useState('');
  const [listening, setListening] = useState(false);
  const [loadingAi, setLoadingAi] = useState(false);
  const [draftEvent, setDraftEvent] = useState(null);
  const [photoDataUrl, setPhotoDataUrl] = useState('');
  const [error, setError] = useState('');

  // Context-Aware Field AI Q&A
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiAnswer, setAiAnswer] = useState(null);
  const [askingAi, setAskingAi] = useState(false);

  const fileRef = useRef(null);
  const playbook = STAGE_PLAYBOOKS[selectedStage] || STAGE_PLAYBOOKS.Vegetative;
  const eventsSorted = [...(field.events || [])].sort((a, b) => (b.date > a.date ? 1 : -1));

  const handleVoice = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError('Voice dictation is not supported in this browser.');
      return;
    }
    const rec = new SpeechRecognition();
    rec.lang = 'en-IN';
    setListening(true);
    rec.onresult = (ev) => {
      const t = ev.results?.[0]?.[0]?.transcript || '';
      setNoteText((prev) => (prev ? `${prev} ${t}` : t));
      setListening(false);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImageFile(file, 720, 0.78);
    setPhotoDataUrl(compressed.dataUrl);
  };

  const handleExtractEvent = async () => {
    if (!noteText.trim()) {
      setError('Speak or type a field update first.');
      return;
    }
    setError('');
    setLoadingAi(true);

    if (isOfflineEffective) {
      const local = parseJournalOfflineHeuristic(noteText);
      setDraftEvent({
        date: new Date().toISOString().slice(0, 10),
        type: local.eventType,
        title: local.title,
        notes: local.notes,
        costINR: local.costINR ?? '',
        expenseCategory: local.expenseCategory || 'Other',
        stage: selectedStage,
        source: 'offline-heuristic',
      });
      setLoadingAi(false);
      return;
    }

    try {
      const resp = await fetch('/api/parse-journal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: noteText, cropName: crop.name, daysSinceSowing }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Extraction failed');
      setDraftEvent({
        date: new Date().toISOString().slice(0, 10),
        type: data.eventType || 'activity',
        title: data.title || 'Field Update',
        notes: data.notes || noteText.trim(),
        costINR: data.costINR ?? '',
        expenseCategory: data.expenseCategory || 'Other',
        stage: data.suggestedStage || selectedStage,
        source: 'gemini',
      });
    } catch {
      const local = parseJournalOfflineHeuristic(noteText);
      setDraftEvent({
        date: new Date().toISOString().slice(0, 10),
        type: local.eventType,
        title: local.title,
        notes: local.notes,
        costINR: local.costINR ?? '',
        expenseCategory: local.expenseCategory || 'Other',
        stage: selectedStage,
        source: 'offline-heuristic',
      });
    } finally {
      setLoadingAi(false);
    }
  };

  const handleConfirmDraft = (e) => {
    e.preventDefault();
    if (!draftEvent) return;
    onAddEvent({
      ...draftEvent,
      costINR: Number(draftEvent.costINR) || 0,
      imageDataUrl: photoDataUrl,
    });
    setDraftEvent(null);
    setNoteText('');
    setPhotoDataUrl('');
  };

  const handleAskFieldAi = async (customPrompt) => {
    const q = (customPrompt || aiQuestion).trim();
    if (!q) return;
    setAiQuestion(q);
    setAskingAi(true);

    if (isOfflineEffective) {
      setAiAnswer({
        source: 'offline-playbook',
        directAnswer: `Offline guidance for ${crop.name} in ${selectedStage} stage (Day ${daysSinceSowing}): ${playbook.summary}`,
        fieldMemoryUsed: [
          `Field age: Day ${daysSinceSowing}, confirmed stage: ${field.confirmedStage}`,
          `Recorded season spend: ₹${seasonExpenses.totalINR.toLocaleString('en-IN')}`,
        ],
        actionChecklist: playbook.watchPoints,
        cautionNote: 'Connect online for Gemini weather-aware reasoning or consult KVK (1800-180-1551).',
      });
      setAskingAi(false);
      return;
    }

    try {
      const resp = await fetch('/api/ask-field', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q,
          fieldContext: {
            fieldName: field.name,
            crop: crop.name,
            district: field.district,
            areaKatha: field.areaKatha,
            daysSinceSowing,
            confirmedStage: field.confirmedStage,
            inspectingStage: selectedStage,
            totalSeasonSpendINR: seasonExpenses.totalINR,
            openHealthCases: (field.healthCases || []).map((c) => ({
              id: c.id,
              title: c.title,
              status: c.status,
              intervention: c.intervention?.actionTaken || 'None',
            })),
            recentEvents: eventsSorted.slice(0, 5).map((e) => `${e.date}: ${e.title}`),
          },
          weatherSummary: weather?.current
            ? {
                location: weather.locationLabel,
                tempC: weather.current.temperature_2m,
                humidityPct: weather.current.relative_humidity_2m,
                sprayWindow: weather.windows?.sprayWindow?.label,
              }
            : null,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'AI query failed');
      setAiAnswer(data);
    } catch (err) {
      setAiAnswer({
        source: 'offline-playbook',
        directAnswer: `Temporary AI error (${err.message}). Reviewing offline stage playbook for ${selectedStage}: ${playbook.summary}`,
        fieldMemoryUsed: [`Day ${daysSinceSowing} · ${field.confirmedStage}`],
        actionChecklist: playbook.watchPoints,
        cautionNote: 'Retry when connectivity stabilizes.',
      });
    } finally {
      setAskingAi(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Interactive 5-Stage Crop Journey Stepper */}
      <section className="bg-ledger-surface border border-ledger-border rounded-xl p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold text-ledger-ink">
              Interactive Crop Journey &amp; Stage Playbook
            </h1>
            <p className="text-xs sm:text-sm text-ledger-muted">
              Click any stage to inspect field checklists, ask FasalLoop AI with full field memory, or log dated updates.
            </p>
          </div>
          {selectedStage !== field.confirmedStage && (
            <button
              type="button"
              onClick={() => onUpdateStage(selectedStage)}
              className="text-xs font-bold px-3 py-2 rounded-lg bg-ledger-forest text-white"
            >
              Confirm Field is in &ldquo;{selectedStage}&rdquo; Stage
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {CROP_STAGES.map((stage, idx) => {
            const isSelected = selectedStage === stage;
            const isConfirmed = field.confirmedStage === stage;
            return (
              <button
                key={stage}
                type="button"
                onClick={() => setSelectedStage(stage)}
                className={`text-left p-3 rounded-xl border transition min-h-[68px] ${
                  isSelected
                    ? 'bg-ledger-forest text-white border-ledger-forest shadow-sm'
                    : 'bg-ledger-bg/60 text-ledger-ink border-ledger-border hover:bg-ledger-surfaceAlt'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-mono mb-1">
                  <span>0{idx + 1}</span>
                  {isConfirmed && (
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${isSelected ? 'bg-ledger-goldBright text-ledger-ink' : 'bg-ledger-forest text-white'}`}>
                      ACTIVE
                    </span>
                  )}
                </div>
                <p className="text-xs font-bold leading-snug">{stage}</p>
              </button>
            );
          })}
        </div>

        {/* Stage Playbook + Full-Memory Ask AI */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-2">
          <div className="lg:col-span-6 p-4 rounded-xl bg-ledger-bg border border-ledger-border space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-ledger-forest">{selectedStage} Inspection Guide</h2>
              <span className="text-[11px] font-mono text-ledger-muted">{playbook.typicalWindow}</span>
            </div>
            <p className="text-xs text-ledger-ink font-medium">{playbook.summary}</p>
            <ul className="list-disc pl-4 space-y-1.5 text-xs text-ledger-muted">
              {playbook.watchPoints.map((pt, i) => <li key={i}>{pt}</li>)}
            </ul>
          </div>

          <div className="lg:col-span-6 p-4 rounded-xl border border-ledger-border bg-white space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-ledger-ink flex items-center gap-1.5">
                <MessageSquare className="w-4 h-4 text-ledger-forest" />
                Ask FasalLoop AI (Full Field Memory)
              </h2>
              <span className="text-[11px] text-ledger-muted">Knows Day {daysSinceSowing}, weather &amp; cases</span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {playbook.sampleQuestions.map((sq) => (
                <button
                  key={sq}
                  type="button"
                  onClick={() => handleAskFieldAi(sq)}
                  className="text-[11px] text-left px-2.5 py-1 rounded-full bg-ledger-bg border border-ledger-border hover:border-ledger-forest text-ledger-ink"
                >
                  {sq}
                </button>
              ))}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={aiQuestion}
                onChange={(e) => setAiQuestion(e.target.value)}
                placeholder={`Ask anything about ${field.name} at Day ${daysSinceSowing}...`}
                className="flex-1 rounded-lg border border-ledger-border px-3 py-2 text-xs min-h-[40px]"
              />
              <button
                type="button"
                disabled={askingAi}
                onClick={() => handleAskFieldAi()}
                className="px-3.5 py-2 rounded-lg bg-ledger-forest text-white text-xs font-bold min-h-[40px] disabled:opacity-60"
              >
                {askingAi ? 'Thinking...' : 'Ask AI'}
              </button>
            </div>

            {aiAnswer && (
              <div className="p-3 rounded-lg bg-ledger-bg border border-ledger-border text-xs space-y-2">
                <p className="font-semibold text-ledger-ink leading-relaxed">{aiAnswer.directAnswer}</p>
                {aiAnswer.actionChecklist?.length > 0 && (
                  <ul className="list-disc pl-4 text-ledger-muted space-y-1">
                    {aiAnswer.actionChecklist.map((a, i) => <li key={i}>{a}</li>)}
                  </ul>
                )}
                <p className="text-[11px] text-ledger-muted italic">{aiAnswer.cautionNote}</p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Voice / Text Journal + Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <section className="lg:col-span-5 bg-ledger-surface border border-ledger-border rounded-xl p-4 sm:p-5 shadow-sm space-y-3">
          <h2 className="text-base font-bold text-ledger-ink">Log Event or Photo to Timeline</h2>
          <textarea
            rows={3}
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder="Speak or type: Irrigated 4 hours today, spent Rs 600 on diesel..."
            className="w-full rounded-lg border border-ledger-border bg-ledger-bg/50 px-3 py-2 text-sm"
          />

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExtractEvent}
              disabled={loadingAi}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-ledger-forest text-white text-xs font-semibold min-h-[42px]"
            >
              {loadingAi ? <Loader2 className="w-4 h-4 animate-spin" /> : isOfflineEffective ? <WifiOff className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
              {loadingAi ? 'Extracting...' : 'Structure Entry'}
            </button>

            <button
              type="button"
              onClick={handleVoice}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium min-h-[42px] ${
                listening ? 'border-ledger-terracotta bg-ledger-terracottaBg text-ledger-terracotta' : 'bg-white border-ledger-border'
              }`}
            >
              {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              Voice
            </button>

            <input ref={fileRef} type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-ledger-border bg-white text-xs font-medium min-h-[42px]"
            >
              <Camera className="w-4 h-4" />
              {photoDataUrl ? 'Photo Ready' : 'Photo'}
            </button>
          </div>

          {error && <p className="text-xs text-ledger-terracotta">{error}</p>}

          {draftEvent && (
            <form onSubmit={handleConfirmDraft} className="p-3 rounded-xl bg-ledger-bg border border-ledger-border space-y-2.5 text-xs">
              <p className="font-bold text-ledger-forest">Confirm Entry ({draftEvent.source})</p>
              <input
                type="text"
                required
                value={draftEvent.title}
                onChange={(e) => setDraftEvent({ ...draftEvent, title: e.target.value })}
                className="w-full rounded border bg-white px-2.5 py-1.5"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min="0"
                  placeholder="Cost ₹"
                  value={draftEvent.costINR}
                  onChange={(e) => setDraftEvent({ ...draftEvent, costINR: e.target.value })}
                  className="rounded border bg-white px-2.5 py-1.5 font-mono"
                />
                <select
                  value={draftEvent.expenseCategory}
                  onChange={(e) => setDraftEvent({ ...draftEvent, expenseCategory: e.target.value })}
                  className="rounded border bg-white px-2.5 py-1.5"
                >
                  {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <button type="submit" className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-ledger-forest text-white font-bold">
                <CheckCircle2 className="w-4 h-4" /> Save to Timeline
              </button>
            </form>
          )}
        </section>

        <section className="lg:col-span-7 bg-ledger-surface border border-ledger-border rounded-xl p-4 sm:p-5 shadow-sm">
          <h2 className="text-base font-bold text-ledger-ink mb-4">Chronological Field Memory</h2>
          <ol className="relative border-l-2 border-ledger-border ml-2.5 space-y-4">
            {eventsSorted.map((evt) => (
              <li key={evt.id} className="ml-5">
                <span className="absolute -left-[9px] w-4 h-4 rounded-full bg-ledger-forest border-2 border-white" />
                <div className="p-3 rounded-xl border border-ledger-border bg-ledger-bg/50 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 font-mono text-ledger-muted">
                        <Calendar className="w-3.5 h-3.5" /> {evt.date}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-white border font-semibold text-ledger-forest">
                        {evt.stage || field.confirmedStage}
                      </span>
                    </div>
                    {Number(evt.costINR) > 0 && (
                      <span className="font-mono font-bold">₹{Number(evt.costINR).toLocaleString('en-IN')}</span>
                    )}
                  </div>
                  <h3 className="text-sm font-bold text-ledger-ink">{evt.title}</h3>
                  <p className="text-xs text-ledger-muted">{evt.notes}</p>
                  {evt.imageDataUrl && (
                    <img src={evt.imageDataUrl} alt={evt.title} className="w-44 h-28 object-cover rounded-lg border mt-1.5" />
                  )}
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}
