import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  GitCompare,
  Loader2,
  Mic,
  Plus,
  Stethoscope,
  WifiOff,
} from 'lucide-react';
import { compressImageFile, resolveImageToDataUrl } from '../lib/sampleParchi.js';

export default function HealthCasesPanel({
  field,
  season,
  crop,
  stageId = null,
  daysSinceSowing,
  isOfflineEffective,
  onCreateHealthCase,
  onRecordIntervention,
  onRecordFollowUp,
}) {
  const [newTitle, setNewTitle] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [newImages, setNewImages] = useState([]);
  const [loadingInit, setLoadingInit] = useState(false);
  const [errorInit, setErrorInit] = useState('');
  const [actionDrafts, setActionDrafts] = useState({});
  const [followUpDrafts, setFollowUpDrafts] = useState({});
  const [comparingCaseId, setComparingCaseId] = useState('');

  const initFileRef = useRef(null);

  const handleInitImageUpload = async (e) => {
    const files = Array.from(e.target.files || []).slice(0, 3 - newImages.length);
    for (const f of files) {
      const compressed = await compressImageFile(f, 720, 0.78);
      setNewImages((prev) => [...prev, compressed.dataUrl].slice(0, 3));
    }
  };

  const handleVoiceSymptom = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return;
    const rec = new SpeechRecognition();
    rec.lang = 'en-IN';
    rec.onresult = (ev) => {
      const t = ev.results?.[0]?.[0]?.transcript || '';
      setNewNotes((prev) => (prev ? `${prev} ${t}` : t));
    };
    rec.start();
  };

  const handleOpenCase = async (e) => {
    e.preventDefault();
    if (!newNotes.trim() && newImages.length === 0) {
      setErrorInit('Describe symptoms or attach at least one photograph.');
      return;
    }
    setErrorInit('');
    setLoadingInit(true);

    let aiAssessment = null;
    if (isOfflineEffective) {
      aiAssessment = {
        summary: 'Saved locally at 0 Kbps. Run AI assessment or follow-up comparison when online.',
        visibleEvidence: [newNotes.trim() || 'Photograph preserved locally.'],
        possibleExplanations: ['Consult local KVK (1800-180-1551) if symptoms spread across rows.'],
        followUpQuestions: ['Are adjacent plants affected?', 'Was rainwater standing recently?'],
        safeNextStep: 'Re-photograph the same area after 3-4 days.',
      };
    } else {
      try {
        const resolvedImgs = await Promise.all(newImages.map((img) => resolveImageToDataUrl(img, 720, 0.78)));
        const resp = await fetch('/api/health-case', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode: 'initial',
            cropName: crop.name,
            daysSinceSowing,
            notes: newNotes,
            images: resolvedImgs,
          }),
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.error || 'Health assessment failed');
        aiAssessment = data;
      } catch (err) {
        setErrorInit(`Live AI unreachable (${err.message}); observation saved locally.`);
        aiAssessment = {
          summary: 'Saved locally after temporary AI timeout.',
          visibleEvidence: [newNotes.trim() || 'Photo attached.'],
          possibleExplanations: ['Check with local KVK extension team.'],
          followUpQuestions: ['Is spread continuing?'],
          safeNextStep: 'Take a follow-up photo in 3 days.',
        };
      }
    }

    onCreateHealthCase({
      stageId: stageId || season.confirmedStageId,
      title: newTitle.trim() || 'New Crop Health Observation',
      notes: newNotes.trim(),
      images: newImages,
      aiAssessment,
    });

    setNewTitle('');
    setNewNotes('');
    setNewImages([]);
    setLoadingInit(false);
  };

  const handleSaveIntervention = (caseId) => {
    const draft = actionDrafts[caseId];
    if (!draft?.actionTaken?.trim()) return;
    onRecordIntervention(caseId, {
      actionTaken: draft.actionTaken.trim(),
      costINR: Number(draft.costINR) || 0,
    });
    setActionDrafts((prev) => ({ ...prev, [caseId]: { actionTaken: '', costINR: '' } }));
  };

  const handleFollowUpUpload = async (caseId, e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImageFile(file, 720, 0.78);
    setFollowUpDrafts((prev) => ({
      ...prev,
      [caseId]: { ...(prev[caseId] || {}), imageDataUrl: compressed.dataUrl },
    }));
  };

  const handleRunComparison = async (hc) => {
    const draft = followUpDrafts[hc.id] || {};
    const followImgRaw = draft.imageDataUrl || hc.followUp?.imageDataUrl || '/images/leaf-lesion-followup.jpg';
    const initImgRaw = hc.initialObservation?.images?.[0] || '';
    const notes = draft.notes || 'Follow-up observation submitted for visual comparison.';

    setComparingCaseId(hc.id);
    let comparison;
    if (isOfflineEffective || !initImgRaw) {
      comparison = {
        trend: 'unclear',
        comparisonSummary: 'Follow-up photograph saved locally. Run AI comparison when online.',
        visibleChanges: ['Initial and follow-up photos preserved side-by-side.'],
        nextQuestions: ['Do upper whorl leaves remain clean?'],
      };
    } else {
      try {
        const [initB64, followB64] = await Promise.all([
          resolveImageToDataUrl(initImgRaw, 720, 0.78),
          resolveImageToDataUrl(followImgRaw, 720, 0.78),
        ]);
        const resp = await fetch('/api/health-case', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode: 'compare',
            cropName: crop.name,
            daysSinceSowing,
            notes,
            interventionText: hc.intervention
              ? `${hc.intervention.actionTaken} (Cost: Rs ${hc.intervention.costINR})`
              : 'None recorded',
            initialImage: initB64,
            followUpImage: followB64,
          }),
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.error || 'Comparison failed');
        comparison = data;
      } catch {
        comparison = {
          trend: 'unclear',
          comparisonSummary: 'Follow-up image saved; live AI comparison temporarily unavailable.',
          visibleChanges: ['Both dated photos preserved in memory.'],
          nextQuestions: ['Check spread over the next 48 hours.'],
        };
      }
    }

    onRecordFollowUp(hc.id, { notes, imageDataUrl: followImgRaw, visualComparison: comparison });
    setComparingCaseId('');
  };

  const cases = season?.healthCases || [];

  return (
    <div className="space-y-4">
      <div className="bg-ledger-surface border border-ledger-border rounded-xl p-4 sm:p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
          <div>
            <h3 className="text-base font-bold text-ledger-ink flex items-center gap-2">
              <Stethoscope className="w-4 h-4 text-ledger-forest" />
              Report Health Observation ({field.name})
            </h3>
            <p className="text-xs text-ledger-muted">
              Upload up to 3 photos + notes. Preliminary observations &amp; follow-up questions only (no lab diagnoses or chemical dosages).
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setNewTitle('Leaf Lesion Inspection');
              setNewNotes('Brownish oval spots on lower leaves after 2 humid days.');
              setNewImages(['/images/leaf-lesion-initial.jpg']);
            }}
            className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-ledger-goldBg border border-ledger-gold/40 text-ledger-ink"
          >
            Load Sample Leaf Photo
          </button>
        </div>

        <form onSubmit={handleOpenCase} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Case title (e.g., Lower Leaf Spots in East Corner)"
              className="rounded-lg border border-ledger-border bg-white px-3 py-2 text-sm min-h-[42px]"
            />
            <div className="flex flex-wrap gap-2">
              <input ref={initFileRef} type="file" accept="image/*" multiple onChange={handleInitImageUpload} className="hidden" />
              <button
                type="button"
                onClick={() => initFileRef.current?.click()}
                disabled={newImages.length >= 3}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border bg-white text-xs font-semibold min-h-[42px]"
              >
                <Camera className="w-4 h-4" /> Photo ({newImages.length}/3)
              </button>
              <button
                type="button"
                onClick={handleVoiceSymptom}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border bg-white text-xs font-semibold min-h-[42px]"
              >
                <Mic className="w-4 h-4" /> Speak
              </button>
            </div>
          </div>

          <textarea
            rows={2}
            value={newNotes}
            onChange={(e) => setNewNotes(e.target.value)}
            placeholder="Describe visible discoloration, holes, wilting, or spread..."
            className="w-full rounded-lg border border-ledger-border bg-ledger-bg/50 px-3 py-2 text-sm"
          />

          {newImages.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {newImages.map((src, i) => (
                <img key={i} src={src} alt={`Draft observation ${i + 1}`} className="w-24 h-16 object-cover rounded border" />
              ))}
            </div>
          )}

          {errorInit && <p className="text-xs text-ledger-terracotta">{errorInit}</p>}

          <button
            type="submit"
            disabled={loadingInit}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-ledger-forest text-white text-xs sm:text-sm font-semibold min-h-[42px]"
          >
            {loadingInit ? <Loader2 className="w-4 h-4 animate-spin" /> : isOfflineEffective ? <WifiOff className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {loadingInit ? 'Analyzing Observation...' : 'Log Health Case'}
          </button>
        </form>
      </div>

      {cases.map((hc) => {
        const ai = hc.initialObservation?.aiAssessment;
        const comp = hc.followUp?.visualComparison;
        const badge =
          comp?.trend === 'improved'
            ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
            : comp?.trend === 'worsened'
              ? 'bg-ledger-terracottaBg border-ledger-terracotta/30 text-ledger-terracotta'
              : 'bg-ledger-goldBg border-ledger-gold/40 text-ledger-ink';

        return (
          <article key={hc.id} className="bg-ledger-surface border border-ledger-border rounded-xl p-4 sm:p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ledger-border pb-3">
              <div>
                <span className="text-xs font-mono font-bold text-ledger-forest">{hc.id} · Opened {hc.openedDate}</span>
                <h4 className="text-base font-bold text-ledger-ink">{hc.title}</h4>
              </div>
              <span className={`text-xs font-bold px-2.5 py-1 rounded-full border ${badge}`}>{hc.status}</span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-5 space-y-2">
                <p className="text-xs font-bold">1. Initial Observation ({hc.initialObservation?.date})</p>
                <p className="text-xs text-ledger-muted">{hc.initialObservation?.notes}</p>
                {hc.initialObservation?.images?.[0] && (
                  <img src={hc.initialObservation.images[0]} alt="Initial observation" className="w-full h-36 object-cover rounded-lg border" />
                )}
              </div>

              {ai && (
                <div className="lg:col-span-7 p-3.5 rounded-xl bg-ledger-bg border border-ledger-border space-y-2 text-xs">
                  <p className="font-bold text-ledger-forest">AI Preliminary Assessment (Non-Diagnostic)</p>
                  <p>{ai.summary}</p>
                  {ai.possibleExplanations?.length > 0 && (
                    <ul className="list-disc pl-4 text-ledger-muted">
                      {ai.possibleExplanations.map((x, idx) => <li key={idx}>{x}</li>)}
                    </ul>
                  )}
                  {ai.followUpQuestions?.length > 0 && (
                    <div>
                      <p className="font-semibold">Follow-Up Questions:</p>
                      <ul className="list-disc pl-4 text-ledger-muted">
                        {ai.followUpQuestions.map((q, idx) => <li key={idx}>{q}</li>)}
                      </ul>
                    </div>
                  )}
                  {ai.safeNextStep && (
                    <p className="text-[11px] font-semibold text-ledger-forest">Safe Next Step: {ai.safeNextStep}</p>
                  )}
                </div>
              )}
            </div>

            <div className="p-3.5 rounded-xl border bg-white space-y-2 text-xs">
              <p className="font-bold">2. Recorded Intervention &amp; Cost</p>
              {hc.intervention ? (
                <div className="flex flex-wrap justify-between gap-2">
                  <span><strong>{hc.intervention.date}:</strong> {hc.intervention.actionTaken}</span>
                  <span className="font-mono font-bold text-ledger-forest">₹{Number(hc.intervention.costINR).toLocaleString('en-IN')} logged</span>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <input
                    type="text"
                    placeholder="What action did you take?"
                    value={actionDrafts[hc.id]?.actionTaken || ''}
                    onChange={(e) => setActionDrafts((p) => ({ ...p, [hc.id]: { ...(p[hc.id] || {}), actionTaken: e.target.value } }))}
                    className="sm:col-span-7 rounded-lg border px-3 py-2"
                  />
                  <input
                    type="number"
                    min="0"
                    placeholder="Cost ₹"
                    value={actionDrafts[hc.id]?.costINR || ''}
                    onChange={(e) => setActionDrafts((p) => ({ ...p, [hc.id]: { ...(p[hc.id] || {}), costINR: e.target.value } }))}
                    className="sm:col-span-2 rounded-lg border px-3 py-2 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => handleSaveIntervention(hc.id)}
                    className="sm:col-span-3 px-3 py-2 rounded-lg bg-ledger-forest text-white font-semibold"
                  >
                    Save Intervention
                  </button>
                </div>
              )}
            </div>

            <div className="p-3.5 rounded-xl border bg-ledger-bg/60 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold flex items-center gap-1.5">
                  <GitCompare className="w-4 h-4 text-ledger-forest" /> 3. Follow-Up Visual Comparison
                </p>
                <div className="flex flex-wrap gap-2">
                  <label className="cursor-pointer text-xs font-semibold px-2.5 py-1.5 rounded-lg border bg-white">
                    Upload Follow-Up Photo
                    <input type="file" accept="image/*" onChange={(e) => handleFollowUpUpload(hc.id, e)} className="hidden" />
                  </label>
                  <button
                    type="button"
                    onClick={() => handleRunComparison(hc)}
                    disabled={comparingCaseId === hc.id}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-ledger-forest text-white text-xs font-semibold"
                  >
                    {comparingCaseId === hc.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <GitCompare className="w-3.5 h-3.5" />}
                    {hc.followUp ? 'Re-Compare Photos' : 'Compare Follow-Up Photo'}
                  </button>
                </div>
              </div>

              {hc.followUp && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
                  <div className="lg:col-span-5 grid grid-cols-2 gap-2">
                    <div>
                      <p className="text-[11px] text-ledger-muted mb-1">Initial ({hc.initialObservation?.date})</p>
                      {hc.initialObservation?.images?.[0] && (
                        <img src={hc.initialObservation.images[0]} alt="Initial" className="w-full h-24 object-cover rounded border" />
                      )}
                    </div>
                    <div>
                      <p className="text-[11px] text-ledger-forest font-semibold mb-1">Follow-Up ({hc.followUp.date})</p>
                      <img
                        src={followUpDrafts[hc.id]?.imageDataUrl || hc.followUp.imageDataUrl}
                        alt="Follow-up"
                        className="w-full h-24 object-cover rounded border border-ledger-forest/40"
                      />
                    </div>
                  </div>
                  {comp && (
                    <div className="lg:col-span-7 p-3 rounded-lg bg-white border text-xs space-y-1.5">
                      <p className="font-bold flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-ledger-forest" />
                        Observed Trend: <span className="uppercase">{comp.trend}</span>
                      </p>
                      <p>{comp.comparisonSummary}</p>
                      <p className="text-[11px] text-ledger-muted italic flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        Visual comparison only; not proof of causation or laboratory diagnosis.
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}
