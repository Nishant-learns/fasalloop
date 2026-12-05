import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  CloudSun,
  MapPin,
  Receipt,
  Scale,
  Stethoscope,
} from 'lucide-react';
import { BIHAR_DISTRICTS } from '../lib/crops.js';
import { getStageById, getStageDefinitions } from '../lib/stageDefinitions.js';
import { buildStageTaskSuggestions } from '../lib/taskEngine.js';
import { runNamiMandiAnalysis } from '../lib/moistureMath.js';

export default function OverviewPage({ field, season, crop, daysSinceSowing, seasonExpenses, weather }) {
  const stages = getStageDefinitions(season.cropId);
  const activeStage = getStageById(season.cropId, season.confirmedStageId);
  const activeStageIndex = stages.findIndex((s) => s.id === activeStage.id);
  const coords = weather?.coords || BIHAR_DISTRICTS[field.district] || BIHAR_DISTRICTS.Katihar;

  const eventsSorted = [...(season.events || [])].sort((a, b) => (b.date > a.date ? 1 : -1));
  const latestPhotoEvent = eventsSorted.find((e) => e.imageDataUrl);
  const openCases = (season.healthCases || []).filter((c) => c.status !== 'Resolved');

  const topSuggestions = useMemo(
    () => buildStageTaskSuggestions({ field, season, stageDef: activeStage, daysSinceSowing, weather }),
    [field, season, activeStage, daysSinceSowing, weather]
  );
  const openSavedTasks = (season.tasks || []).filter((t) => t.status === 'open');

  const harvestPreview = useMemo(() => {
    const cfg = season.harvestConfig || {};
    const eff = cfg.moistureEnabled === false
      ? { ...cfg, initialMoisture: cfg.targetMoisture, dryingCostPerQ: 0, dryingHandlingLossPct: 0 }
      : cfg;
    return runNamiMandiAnalysis(eff);
  }, [season.harvestConfig]);

  const netProfit = harvestPreview.bestOption.netProceeds - seasonExpenses.totalINR;

  return (
    <div className="space-y-5">
      {/* 1. FIELD IDENTITY & CROP STATUS HEADER */}
      <section className="rounded-xl bg-ledger-forest text-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            {field.heroPhotoUrl && (
              <img
                src={field.heroPhotoUrl}
                alt={field.name}
                className="hidden sm:block w-32 h-22 object-cover rounded-lg border border-white/25 shrink-0"
              />
            )}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1 text-ledger-goldBright font-semibold">
                  <MapPin className="w-3.5 h-3.5" /> {field.district} ({coords.lat.toFixed(2)}°N, {coords.lon.toFixed(2)}°E)
                </span>
                <span className="text-white/40">·</span>
                <span className="text-white/85">{crop.name} ({season.variety})</span>
                <span className="text-white/40">·</span>
                <span className="text-white/85">{field.areaKatha} Katha</span>
                {field.isDemo && (
                  <span className="px-2 py-0.5 rounded bg-white/15 text-[11px] font-semibold">Demo Season</span>
                )}
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{field.name}</h1>
              <p className="text-sm text-white/90">
                Season: <strong>{season.label}</strong> · Sown <span className="font-mono">{season.sowingDate}</span> ·{' '}
                <strong className="text-ledger-goldBright">Day {daysSinceSowing}</strong> · Active Stage:{' '}
                <strong>{activeStage.name}</strong>
              </p>
            </div>
          </div>

          <Link
            to={`/fields/${field.id}/seasons/${season.id}/stages/${activeStage.id}`}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-ledger-goldBright text-ledger-ink text-xs sm:text-sm font-bold hover:opacity-95 min-h-[44px] no-print"
          >
            Enter {activeStage.shortName} Workspace <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      {/* 2. THE CROP JOURNEY NAVIGATOR (Primary Navigation) */}
      <section aria-labelledby="journey-nav-heading" className="bg-ledger-surface border border-ledger-border rounded-xl p-4 sm:p-5 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="journey-nav-heading" className="text-base sm:text-lg font-extrabold text-ledger-ink">
              Crop Journey Navigator — {season.label}
            </h2>
            <p className="text-xs text-ledger-muted">
              Each stage is a dedicated interactive workspace. Click any stage to inspect tasks, health records, weather, and journal entries.
            </p>
          </div>
          <span className="text-xs font-mono font-bold text-ledger-forest">
            Stage {activeStage.order} / {stages.length}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {stages.map((stage, idx) => {
            const isCurrent = stage.id === activeStage.id;
            const isPast = idx < activeStageIndex;
            const stageEventsCount = (season.events || []).filter((e) => e.stageId === stage.id).length;
            return (
              <Link
                key={stage.id}
                to={`/fields/${field.id}/seasons/${season.id}/stages/${stage.id}`}
                className={`group p-3.5 rounded-xl border transition flex flex-col justify-between min-h-[104px] ${
                  isCurrent
                    ? 'bg-ledger-forest text-white border-ledger-forest shadow-sm'
                    : isPast
                      ? 'bg-emerald-50/70 text-ledger-ink border-emerald-200 hover:border-ledger-forest'
                      : 'bg-ledger-bg/60 text-ledger-ink border-ledger-border hover:border-ledger-forest'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                  <span className={isCurrent ? 'text-white/80' : 'text-ledger-muted'}>0{stage.order}</span>
                  {isCurrent ? (
                    <span className="px-1.5 py-0.5 rounded bg-ledger-goldBright text-ledger-ink font-bold text-[10px]">
                      ACTIVE STAGE
                    </span>
                  ) : isPast ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                  ) : (
                    <span className="text-[10px] text-ledger-muted">UPCOMING</span>
                  )}
                </div>

                <div className="mt-2">
                  <p className="text-sm font-bold leading-snug">{stage.name}</p>
                  <p className={`text-[11px] mt-1 flex items-center justify-between ${isCurrent ? 'text-white/80' : 'text-ledger-muted'}`}>
                    <span>{stageEventsCount} record{stageEventsCount === 1 ? '' : 's'}</span>
                    <span className="font-semibold group-hover:translate-x-0.5 transition">Open →</span>
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 3. ENVIRONMENTAL INTELLIGENCE + 4. ATTENTION REQUIRED */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 bg-ledger-surface border border-ledger-border rounded-xl p-4 sm:p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-ledger-ink">Attention Required Now</h2>
            <Link
              to={`/fields/${field.id}/seasons/${season.id}/stages/${activeStage.id}#sec-tasks`}
              className="text-xs font-semibold text-ledger-forest hover:underline"
            >
              Open Task Centre →
            </Link>
          </div>

          <div className="space-y-2.5">
            {topSuggestions.slice(0, 2).map((t) => (
              <Link
                key={t.ruleKey}
                to={`/fields/${field.id}/seasons/${season.id}/stages/${activeStage.id}#sec-tasks`}
                className="block p-3.5 rounded-xl border border-ledger-gold/40 bg-ledger-goldBg/40 hover:border-ledger-forest transition space-y-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
                  <span className="font-bold text-ledger-terracotta">{t.priority} Priority · {t.dueWindow}</span>
                  <span className="text-ledger-muted">{t.sourceLabel}</span>
                </div>
                <p className="text-sm font-bold text-ledger-ink">{t.title}</p>
                <p className="text-xs text-ledger-muted">{t.triggerContext}</p>
              </Link>
            ))}

            {openSavedTasks.slice(0, 2).map((t) => (
              <div key={t.id} className="p-3 rounded-xl border border-ledger-border bg-white text-xs flex flex-wrap justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-ledger-ink break-words">{t.title}</p>
                  <p className="text-ledger-muted break-words">{t.why}</p>
                </div>
                <span className="font-semibold text-ledger-forest shrink-0">{t.dueWindow}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-5 bg-ledger-surface border border-ledger-border rounded-xl p-4 sm:p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-ledger-ink flex items-center gap-1.5">
              <CloudSun className="w-4 h-4 text-ledger-forest shrink-0" /> Environmental Intelligence
            </h2>
            <Link to="/advisory" className="text-xs font-semibold text-ledger-forest hover:underline shrink-0">
              7-Day &amp; News →
            </Link>
          </div>

          {weather?.current ? (
            <div className="space-y-2.5 text-xs">
              <div className="p-3 rounded-lg bg-ledger-bg border">
                <p className="font-bold text-ledger-ink">
                  {weather.locationLabel}: {weather.current.temperature_2m}°C · {weather.current.relative_humidity_2m}% RH · Wind {weather.current.wind_speed_10m} km/h
                </p>
                <p className="text-[11px] text-ledger-muted mt-0.5">
                  Source: {weather.source} · Fetched {new Date(weather.fetchedAt).toLocaleTimeString()}
                </p>
              </div>
              <div className="p-3 rounded-lg border bg-white">
                <p className="font-bold text-ledger-forest">{weather.windows?.sprayWindow?.label}</p>
                <p className="text-ledger-muted">{weather.windows?.sprayWindow?.detail}</p>
              </div>
            </div>
          ) : (
            <p className="text-xs text-ledger-muted">Weather forecast loads automatically when online.</p>
          )}
        </section>
      </div>

      {/* 5. FIELD & HEALTH PHOTO + HEALTH CASES + FINANCIAL OVERVIEW */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-4 bg-ledger-surface border border-ledger-border rounded-xl p-4 shadow-sm space-y-2">
          <h2 className="text-sm font-bold text-ledger-ink">Field &amp; Latest Observation</h2>
          {(field.heroPhotoUrl || latestPhotoEvent) ? (
            <>
              <img
                src={field.heroPhotoUrl || latestPhotoEvent.imageDataUrl}
                alt={field.name}
                className="w-full h-40 object-cover rounded-lg border"
              />
              <p className="text-xs font-bold break-words">
                {field.name}{' '}
                <span className="font-mono font-normal text-ledger-muted">
                  ({latestPhotoEvent ? `Updated ${latestPhotoEvent.date}` : activeStage.shortName})
                </span>
              </p>
            </>
          ) : (
            <p className="text-xs text-ledger-muted py-4">No field photos yet.</p>
          )}
        </section>

        <section className="lg:col-span-4 bg-ledger-surface border border-ledger-border rounded-xl p-4 shadow-sm flex flex-col justify-between space-y-3">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-ledger-ink flex items-center gap-1.5">
              <Stethoscope className="w-4 h-4 text-ledger-terracotta shrink-0" /> Health Cases ({openCases.length})
            </h2>
            {openCases[0] ? (
              <div className="mt-2 p-3 rounded-lg bg-ledger-bg border text-xs space-y-1">
                <p className="font-bold break-words">{openCases[0].id} · {openCases[0].title}</p>
                <p className="text-ledger-forest font-semibold">{openCases[0].status}</p>
              </div>
            ) : (
              <p className="text-xs text-ledger-muted mt-2">No active health cases.</p>
            )}
          </div>
          <Link to="/health" className="text-xs font-bold text-ledger-forest hover:underline">
            Open Intervention → Outcome Loop →
          </Link>
        </section>

        <section className="lg:col-span-4 bg-ledger-surface border border-ledger-border rounded-xl p-4 shadow-sm flex flex-col justify-between space-y-3">
          <div className="space-y-2">
            <h2 className="text-sm font-bold text-ledger-ink flex items-center gap-1.5">
              <Scale className="w-4 h-4 text-ledger-gold shrink-0" /> Season Financial Picture
            </h2>
            <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
              <div className="p-2.5 rounded-lg bg-ledger-bg border min-w-0">
                <p className="text-ledger-muted">Recorded Spend</p>
                <p className="text-sm sm:text-base font-bold font-mono whitespace-nowrap">₹{seasonExpenses.totalINR.toLocaleString('en-IN')}</p>
              </div>
              <div className="p-2.5 rounded-lg bg-ledger-bg border min-w-0">
                <p className="text-ledger-muted">Est. Season Net</p>
                <p className={`text-sm sm:text-base font-bold font-mono whitespace-nowrap ${netProfit >= 0 ? 'text-ledger-forest' : 'text-ledger-terracotta'}`}>
                  ₹{netProfit.toLocaleString('en-IN')}
                </p>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap justify-between gap-2 text-xs font-bold">
            <Link to="/ledger" className="text-ledger-ink hover:underline flex items-center gap-1">
              <Receipt className="w-3.5 h-3.5" /> Cost Ledger
            </Link>
            <Link to="/harvest" className="text-ledger-forest hover:underline">
              NamiMandi &amp; Market →
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
