import React, { useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  Camera,
  CheckCircle2,
  ChevronRight,
  Clock,
  CloudSun,
  Loader2,
  Mic,
  Plus,
  Sparkles,
  Wheat,
  WifiOff,
  XCircle,
} from 'lucide-react';
import { BIHAR_SUPPORT_DIRECTORY, CROPS } from '../lib/crops.js';
import { EXPENSE_CATEGORIES, daysBetweenDates } from '../lib/fasalData.js';
import { getStageDefinitions } from '../lib/stageDefinitions.js';
import { buildStageTaskSuggestions } from '../lib/taskEngine.js';
import { compressImageFile } from '../lib/sampleParchi.js';
import { parseJournalOfflineHeuristic } from '../lib/offlineHeuristic.js';
import HealthCasesPanel from '../components/HealthCasesPanel.jsx';

export default function StageWorkspace({
  fields,
  weather,
  isOfflineEffective,
  onToggleChecklist,
  onAddTask,
  onUpdateTaskStatus,
  onAddEvent,
  onConfirmNextStage,
  onCreateHealthCase,
  onRecordIntervention,
  onRecordFollowUp,
}) {
  const { fieldId, seasonId, stageId } = useParams();
  const navigate = useNavigate();

  const field = fields.find((f) => f.id === fieldId) || fields[0];
  const season = field.seasons?.find((s) => s.id === seasonId) || field.seasons[0];
  const crop = CROPS[season.cropId] || CROPS.maize;
  const stages = getStageDefinitions(season.cropId);
  const stageIdx = Math.max(0, stages.findIndex((s) => s.id === stageId));
  const stageDef = stages[stageIdx] || stages[0];
  const nextStage = stages[stageIdx + 1] || null;
  const daysSinceSowing = daysBetweenDates(season.sowingDate);

  const isConfirmedActive = season.confirmedStageId === stageDef.id;
  const completedChecks = season.stageVisits?.[stageDef.id]?.completedChecks || [];
  const checkProgressPct = stageDef.checklist.length
    ? Math.round((completedChecks.length / stageDef.checklist.length) * 100)
    : 0;

  // Proactive Task Recommendations + Saved Stage Tasks
  const suggestedTasks = useMemo(
    () => buildStageTaskSuggestions({ field, season, stageDef, daysSinceSowing, weather }),
    [field, season, stageDef, daysSinceSowing, weather]
  );

  const stageTasks = (season.tasks || []).filter((t) => t.stageId === stageDef.id);
  const openTasksCount = stageTasks.filter((t) => t.status === 'open').length + suggestedTasks.length;

  // Stage Journal & AI Activity Logger state
  const [noteText, setNoteText] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState('');
  const [loadingAi, setLoadingAi] = useState(false);
  const [draftEvent, setDraftEvent] = useState(null);
  const [showAllSeasonEvents, setShowAllSeasonEvents] = useState(false);
  const [askingAi, setAskingAi] = useState(false);
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiAnswer, setAiAnswer] = useState(null);
  const fileRef = useRef(null);

  const allEvents = [...(season.events || [])].sort((a, b) => (b.date > a.date ? 1 : -1));
  const stageEvents = showAllSeasonEvents
    ? allEvents
    : allEvents.filter((e) => e.stageId === stageDef.id);

  const handleVoice = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return;
    const rec = new SpeechRecognition();
    rec.lang = 'en-IN';
    rec.onresult = (ev) => {
      const t = ev.results?.[0]?.[0]?.transcript || '';
      setNoteText((prev) => (prev ? `${prev} ${t}` : t));
    };
    rec.start();
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImageFile(file, 720, 0.78);
    setPhotoDataUrl(compressed.dataUrl);
  };

  const handleExtractEntry = async () => {
    if (!noteText.trim()) return;
    setLoadingAi(true);
    if (isOfflineEffective) {
      const local = parseJournalOfflineHeuristic(noteText);
      setDraftEvent({
        date: new Date().toISOString().slice(0, 10),
        stageId: stageDef.id,
        type: local.eventType,
        title: local.title,
        notes: local.notes,
        costINR: local.costINR ?? '',
        expenseCategory: local.expenseCategory || stageDef.defaultCategories[0] || 'Other',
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
      setDraftEvent({
        date: new Date().toISOString().slice(0, 10),
        stageId: stageDef.id,
        type: data.eventType || 'activity',
        title: data.title || `${stageDef.shortName} Activity`,
        notes: data.notes || noteText.trim(),
        costINR: data.costINR ?? '',
        expenseCategory: data.expenseCategory || stageDef.defaultCategories[0] || 'Other',
        source: 'gemini',
      });
    } catch {
      const local = parseJournalOfflineHeuristic(noteText);
      setDraftEvent({
        date: new Date().toISOString().slice(0, 10),
        stageId: stageDef.id,
        type: local.eventType,
        title: local.title,
        notes: local.notes,
        costINR: local.costINR ?? '',
        expenseCategory: local.expenseCategory || 'Other',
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

  const handleAskStageAi = async () => {
    if (!aiQuestion.trim()) return;
    setAskingAi(true);
    if (isOfflineEffective) {
      setAiAnswer({
        directAnswer: `Offline Stage Summary for ${stageDef.name}: ${stageDef.objective}`,
        actionChecklist: stageDef.checklist,
        cautionNote: 'Connect online for weather-aware reasoning.',
      });
      setAskingAi(false);
      return;
    }

    try {
      const resp = await fetch('/api/ask-field', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: aiQuestion,
          fieldContext: {
            fieldName: field.name,
            crop: crop.name,
            variety: season.variety,
            daysSinceSowing,
            currentStage: stageDef.name,
            confirmedStageId: season.confirmedStageId,
            openHealthCases: season.healthCases.map((c) => `${c.id}: ${c.title} (${c.status})`),
            recentEvents: allEvents.slice(0, 5).map((e) => `${e.date}: ${e.title}`),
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
      setAiAnswer(await resp.json());
    } catch {
      setAiAnswer({
        directAnswer: stageDef.objective,
        actionChecklist: stageDef.checklist,
        cautionNote: 'Fallback offline guidance shown.',
      });
    } finally {
      setAskingAi(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* A. CONTEXT HEADER */}
      <section className="rounded-xl bg-ledger-forest text-white p-5 shadow-sm space-y-4">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-white/75">
          <Link to="/" className="hover:text-white underline">Command Centre</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span>{field.name}</span>
          <ChevronRight className="w-3.5 h-3.5" />
          <span>{season.label}</span>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-ledger-goldBright font-semibold">{stageDef.name}</span>
        </nav>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="px-2 py-0.5 rounded bg-white/15 font-semibold">
                Stage {stageDef.order} of {stages.length} · {crop.name} ({season.variety})
              </span>
              {isConfirmedActive ? (
                <span className="px-2 py-0.5 rounded bg-ledger-goldBright text-ledger-ink font-bold">
                  Farmer-Confirmed Active Stage
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => onConfirmNextStage(stageDef.id)}
                  className="px-2 py-0.5 rounded border border-white/40 hover:bg-white/15 text-xs font-semibold"
                >
                  Mark as Current Confirmed Stage
                </button>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{stageDef.name}</h1>
            <p className="text-sm text-white/85 max-w-2xl">{stageDef.objective}</p>
          </div>

          <div className="flex gap-4 tabular-nums bg-white/10 border border-white/15 rounded-xl px-4 py-3">
            <div>
              <p className="text-[11px] text-white/75">Days After Sowing</p>
              <p className="text-2xl font-extrabold font-mono">{daysSinceSowing}</p>
            </div>
            <div className="pl-4 border-l border-white/15">
              <p className="text-[11px] text-white/75">Open Tasks</p>
              <p className="text-2xl font-extrabold font-mono text-ledger-goldBright">{openTasksCount}</p>
            </div>
            <div className="pl-4 border-l border-white/15">
              <p className="text-[11px] text-white/75">Stage Records</p>
              <p className="text-2xl font-extrabold font-mono">{allEvents.filter((e) => e.stageId === stageDef.id).length}</p>
            </div>
          </div>
        </div>

        {/* Stage Switcher Strip + Sub-navigation */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/15 no-print">
          <div className="flex flex-wrap gap-1.5">
            {stages.map((s) => (
              <Link
                key={s.id}
                to={`/fields/${field.id}/seasons/${season.id}/stages/${s.id}`}
                className={`text-[11px] font-semibold px-2.5 py-1 rounded-md transition ${
                  s.id === stageDef.id
                    ? 'bg-ledger-goldBright text-ledger-ink font-bold'
                    : 'bg-white/10 text-white/80 hover:bg-white/20'
                }`}
              >
                {s.order}. {s.shortName}
              </Link>
            ))}
          </div>

          <div className="flex flex-wrap gap-2 text-xs">
            <a href="#sec-tasks" className="underline text-white/85 hover:text-white">Tasks</a>
            <a href="#sec-health" className="underline text-white/85 hover:text-white">Crop Health</a>
            <a href="#sec-weather" className="underline text-white/85 hover:text-white">Weather</a>
            <a href="#sec-journal" className="underline text-white/85 hover:text-white">Activities &amp; Journal</a>
            <a href="#sec-next" className="underline text-white/85 hover:text-white">Next Stage</a>
          </div>
        </div>
      </section>

      {/* B. STAGE OVERVIEW & CHECKLIST PROGRESS */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-ledger-surface border border-ledger-border rounded-xl p-4 sm:p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-ledger-ink">Stage Overview &amp; Inspection Checklist</h2>
            <span className="text-xs font-mono font-bold text-ledger-forest">{checkProgressPct}% Complete</span>
          </div>
          <div className="w-full h-2 bg-ledger-bg rounded-full overflow-hidden">
            <div className="h-full bg-ledger-forest transition-all" style={{ width: `${checkProgressPct}%` }} />
          </div>
          <p className="text-xs text-ledger-muted">Focus for this stage: {stageDef.activityFocus}</p>
          <ul className="space-y-2 pt-1">
            {stageDef.checklist.map((item) => {
              const checked = completedChecks.includes(item);
              return (
                <li key={item}>
                  <label className="flex items-start gap-2.5 cursor-pointer text-xs sm:text-sm text-ledger-ink p-2 rounded-lg hover:bg-ledger-bg">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggleChecklist(stageDef.id, item)}
                      className="w-4 h-4 mt-0.5 accent-ledger-forest rounded"
                    />
                    <span className={checked ? 'line-through text-ledger-muted' : ''}>{item}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Context-Aware Field Q&A */}
        <div className="lg:col-span-5 bg-ledger-surface border border-ledger-border rounded-xl p-4 sm:p-5 shadow-sm space-y-3">
          <h2 className="text-base font-bold text-ledger-ink flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-ledger-forest" /> Ask About {stageDef.shortName} Stage
          </h2>
          <p className="text-xs text-ledger-muted">
            AI uses your Day {daysSinceSowing} history, open health cases, and live {weather?.locationLabel || field.district} weather.
          </p>
          <div className="flex gap-2">
            <input
              type="text"
              value={aiQuestion}
              onChange={(e) => setAiQuestion(e.target.value)}
              placeholder={`Ask about ${stageDef.name.toLowerCase()}...`}
              className="flex-1 rounded-lg border border-ledger-border px-3 py-2 text-xs min-h-[40px]"
            />
            <button
              type="button"
              onClick={handleAskStageAi}
              disabled={askingAi}
              className="px-3.5 py-2 rounded-lg bg-ledger-forest text-white text-xs font-bold min-h-[40px]"
            >
              {askingAi ? '...' : 'Ask'}
            </button>
          </div>
          {aiAnswer && (
            <div className="p-3 rounded-lg bg-ledger-bg border text-xs space-y-1.5">
              <p className="font-semibold text-ledger-ink">{aiAnswer.directAnswer}</p>
              <p className="text-[11px] text-ledger-muted italic">{aiAnswer.cautionNote}</p>
            </div>
          )}
        </div>
      </section>

      {/* C. INTELLIGENT TASK CENTRE */}
      <section id="sec-tasks" className="bg-ledger-surface border border-ledger-border rounded-xl p-4 sm:p-5 shadow-sm space-y-4">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-ledger-ink">
            Intelligent Task Centre — What Needs Attention Now
          </h2>
          <p className="text-xs text-ledger-muted">
            Generated deterministically from crop stage, Day {daysSinceSowing}, Open-Meteo rainfall forecasts, and recorded field health cases.
          </p>
        </div>

        {/* Suggested Proactive Tasks */}
        {suggestedTasks.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {suggestedTasks.map((t) => (
              <div key={t.ruleKey} className="p-4 rounded-xl border border-ledger-gold/40 bg-ledger-goldBg/40 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className={`font-bold px-2 py-0.5 rounded ${t.priority === 'High' ? 'bg-ledger-terracotta text-white' : 'bg-ledger-forest text-white'}`}>
                    {t.priority} Priority · {t.dueWindow}
                  </span>
                  <span className="font-semibold text-ledger-muted">{t.sourceLabel}</span>
                </div>
                <h3 className="text-sm font-bold text-ledger-ink">{t.title}</h3>
                <div className="text-xs space-y-1 text-ledger-ink">
                  <p><strong>Why:</strong> {t.why}</p>
                  <p className="text-ledger-muted"><strong>Trigger:</strong> {t.triggerContext}</p>
                  <p className="text-ledger-forest"><strong>On completion:</strong> {t.completionOutcome}</p>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onAddTask({ ...t, status: 'open' })}
                    className="px-3 py-1.5 rounded-lg bg-ledger-forest text-white text-xs font-semibold"
                  >
                    Add to My Tasks
                  </button>
                  <button
                    type="button"
                    onClick={() => onAddTask({ ...t, status: 'completed' }, true)}
                    className="px-3 py-1.5 rounded-lg border border-ledger-forest text-ledger-forest bg-white text-xs font-semibold"
                  >
                    Complete Now
                  </button>
                  <button
                    type="button"
                    onClick={() => onAddTask({ ...t, status: 'dismissed' })}
                    className="px-2.5 py-1.5 text-xs text-ledger-muted hover:text-ledger-terracotta"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Active & Completed Tasks */}
        {stageTasks.filter((t) => t.status !== 'dismissed').length > 0 && (
          <div className="space-y-2 pt-2">
            <h3 className="text-xs font-bold text-ledger-muted">SAVED STAGE TASKS</h3>
            <ul className="divide-y divide-ledger-border border border-ledger-border rounded-xl bg-white">
              {stageTasks
                .filter((t) => t.status !== 'dismissed')
                .map((task) => (
                  <li key={task.id} className="p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="space-y-0.5">
                      <p className={`font-bold ${task.status === 'completed' ? 'line-through text-ledger-muted' : 'text-ledger-ink'}`}>
                        {task.title}
                      </p>
                      <p className="text-ledger-muted">{task.triggerContext} · {task.sourceLabel}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {task.status === 'open' || task.status === 'postponed' ? (
                        <>
                          <button
                            type="button"
                            onClick={() => onUpdateTaskStatus(task.id, 'completed')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-ledger-forest text-white font-semibold"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Mark Done
                          </button>
                          <button
                            type="button"
                            onClick={() => onUpdateTaskStatus(task.id, 'postponed')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border text-ledger-muted"
                          >
                            <Clock className="w-3.5 h-3.5" /> Postpone
                          </button>
                          <button
                            type="button"
                            onClick={() => onUpdateTaskStatus(task.id, 'dismissed')}
                            className="text-ledger-muted hover:text-ledger-terracotta p-1"
                            aria-label="Dismiss task"
                          >
                            <XCircle className="w-4 h-4" />
                          </button>
                        </>
                      ) : (
                        <span className="px-2 py-1 rounded bg-emerald-50 text-emerald-800 font-semibold">
                          Completed {task.completedAt}
                        </span>
                      )}
                    </div>
                  </li>
                ))}
            </ul>
          </div>
        )}
      </section>

      {/* D. CROP HEALTH */}
      <section id="sec-health">
        <HealthCasesPanel
          field={field}
          season={season}
          crop={crop}
          stageId={stageDef.id}
          daysSinceSowing={daysSinceSowing}
          isOfflineEffective={isOfflineEffective}
          onCreateHealthCase={onCreateHealthCase}
          onRecordIntervention={onRecordIntervention}
          onRecordFollowUp={onRecordFollowUp}
        />
      </section>

      {/* E. WEATHER & ADVISORIES */}
      <section id="sec-weather" className="bg-ledger-surface border border-ledger-border rounded-xl p-4 sm:p-5 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-ledger-ink flex items-center gap-2">
            <CloudSun className="w-5 h-5 text-ledger-forest" /> Weather &amp; Field Advisories ({weather?.locationLabel || field.district})
          </h2>
          {weather?.fetchedAt && (
            <span className="text-[11px] font-mono text-ledger-muted">
              Source: {weather.source} · Fetched {new Date(weather.fetchedAt).toLocaleTimeString()}
            </span>
          )}
        </div>

        {weather?.current ? (
          <div className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-ledger-bg border">
                <p className="font-bold">{weather.windows?.sprayWindow?.label}</p>
                <p className="text-ledger-muted">{weather.windows?.sprayWindow?.detail}</p>
              </div>
              <div className="p-3 rounded-lg bg-ledger-bg border">
                <p className="font-bold">{weather.windows?.dryingWindow?.label}</p>
                <p className="text-ledger-muted">{weather.windows?.dryingWindow?.detail}</p>
              </div>
            </div>
            {weather.daily?.time && (
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 text-xs">
                {weather.daily.time.map((day, idx) => (
                  <div key={day} className="p-2.5 rounded-lg border bg-white space-y-0.5">
                    <p className="font-mono font-bold text-[11px]">{day}</p>
                    <p className="font-mono tabular-nums">{weather.daily.temperature_2m_min[idx]}°–{weather.daily.temperature_2m_max[idx]}°C</p>
                    <p className="text-[11px] text-ledger-muted">Rain: {weather.daily.precipitation_sum[idx]} mm</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <p className="text-xs text-ledger-muted">Live forecast appears here when online.</p>
        )}

        <div className="pt-2 border-t border-ledger-border grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          {BIHAR_SUPPORT_DIRECTORY.slice(0, 2).map((ref) => (
            <div key={ref.title} className="p-2.5 rounded-lg bg-ledger-bg/60 border">
              <p className="font-bold text-ledger-ink">{ref.title}</p>
              <p className="text-ledger-muted">{ref.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* F & G. FIELD ACTIVITIES, EXPENSES & JOURNAL */}
      <section id="sec-journal" className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-5 bg-ledger-surface border border-ledger-border rounded-xl p-4 sm:p-5 shadow-sm space-y-3">
          <h2 className="text-base font-bold text-ledger-ink">Record {stageDef.shortName} Activity or Expense</h2>
          <textarea
            rows={3}
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder={`Log irrigation, fertiliser, labour, or note for ${stageDef.name}...`}
            className="w-full rounded-lg border border-ledger-border bg-ledger-bg/50 px-3 py-2 text-sm"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExtractEntry}
              disabled={loadingAi}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-ledger-forest text-white text-xs font-semibold min-h-[40px]"
            >
              {loadingAi ? <Loader2 className="w-4 h-4 animate-spin" /> : isOfflineEffective ? <WifiOff className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              Extract &amp; Review
            </button>
            <button type="button" onClick={handleVoice} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border bg-white text-xs font-medium min-h-[40px]">
              <Mic className="w-4 h-4" /> Voice
            </button>
            <input ref={fileRef} type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
            <button type="button" onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border bg-white text-xs font-medium min-h-[40px]">
              <Camera className="w-4 h-4" /> {photoDataUrl ? 'Photo Attached' : 'Photo'}
            </button>
          </div>

          {draftEvent && (
            <form onSubmit={handleConfirmDraft} className="p-3 rounded-xl bg-ledger-bg border space-y-2 text-xs">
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
              <button type="submit" className="px-3 py-2 rounded-lg bg-ledger-forest text-white font-bold">
                Confirm &amp; Save
              </button>
            </form>
          )}
        </div>

        <div className="lg:col-span-7 bg-ledger-surface border border-ledger-border rounded-xl p-4 sm:p-5 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-ledger-ink">
              {showAllSeasonEvents ? 'Full Season Journal' : `${stageDef.shortName} Field Journal`}
            </h2>
            <button
              type="button"
              onClick={() => setShowAllSeasonEvents((v) => !v)}
              className="text-xs font-semibold text-ledger-forest hover:underline"
            >
              {showAllSeasonEvents ? 'Show This Stage Only' : `Show Full Season (${allEvents.length})`}
            </button>
          </div>

          {stageEvents.length === 0 ? (
            <p className="text-xs text-ledger-muted py-4">No records logged specifically in {stageDef.name} yet.</p>
          ) : (
            <ul className="space-y-3">
              {stageEvents.map((evt) => (
                <li key={evt.id} className="p-3 rounded-xl border bg-ledger-bg/50 space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="inline-flex items-center gap-1 font-mono text-ledger-muted">
                      <Calendar className="w-3.5 h-3.5" /> {evt.date}
                    </span>
                    {Number(evt.costINR) > 0 && (
                      <span className="font-mono font-bold">₹{Number(evt.costINR).toLocaleString('en-IN')} ({evt.expenseCategory})</span>
                    )}
                  </div>
                  <p className="text-sm font-bold text-ledger-ink">{evt.title}</p>
                  <p className="text-ledger-muted">{evt.notes}</p>
                  {evt.imageDataUrl && <img src={evt.imageDataUrl} alt={evt.title} className="w-40 h-24 object-cover rounded border" />}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* H. NEXT STAGE TRANSITION OR HARVEST BRIDGE */}
      <section id="sec-next" className="rounded-xl border border-ledger-border bg-ledger-surface p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
        {nextStage ? (
          <>
            <div className="space-y-1 max-w-xl">
              <p className="text-xs font-bold text-ledger-forest">UPCOMING STAGE · {nextStage.name}</p>
              <h2 className="text-base font-bold text-ledger-ink">Transition Indicators (Farmer Confirmation Required)</h2>
              <ul className="list-disc pl-4 text-xs text-ledger-muted space-y-0.5">
                {stageDef.transitionIndicators.map((ind) => <li key={ind}>{ind}</li>)}
              </ul>
            </div>
            <div className="flex flex-wrap gap-2">
              {stageDef.isHarvestStage && (
                <Link
                  to="/harvest"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-ledger-goldBright text-ledger-ink text-xs font-bold"
                >
                  Open NamiMandi &amp; Parchi Audit <ArrowRight className="w-4 h-4" />
                </Link>
              )}
              <button
                type="button"
                onClick={() => {
                  onConfirmNextStage(nextStage.id);
                  navigate(`/fields/${field.id}/seasons/${season.id}/stages/${nextStage.id}`);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-ledger-forest text-white text-xs sm:text-sm font-bold min-h-[44px]"
              >
                Confirm Transition to {nextStage.shortName} <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </>
        ) : (
          <div className="w-full flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-ledger-forest">FINAL STAGE REACHED</p>
              <p className="text-sm font-bold text-ledger-ink">Audit buyer offers &amp; close season financial summary in Harvest &amp; Market.</p>
            </div>
            <Link
              to="/harvest"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-ledger-forest text-white text-xs font-bold"
            >
              <Wheat className="w-4 h-4" /> Open NamiMandi Harvest &amp; P&amp;L
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}
