import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  CloudSun,
  Receipt,
  Scale,
  Stethoscope,
} from 'lucide-react';
import { runNamiMandiAnalysis } from '../lib/moistureMath.js';

export default function OverviewPage({ field, crop, daysSinceSowing, seasonExpenses, weather }) {
  const eventsSorted = [...(field.events || [])].sort((a, b) => (b.date > a.date ? 1 : -1));
  const latestPhotoEvent = eventsSorted.find((e) => e.imageDataUrl);
  const openCases = (field.healthCases || []).filter((c) => c.status !== 'Resolved');

  const harvestPreview = useMemo(() => {
    const cfg = field.harvestConfig || {};
    const eff = cfg.moistureEnabled === false
      ? { ...cfg, initialMoisture: cfg.targetMoisture, dryingCostPerQ: 0, dryingHandlingLossPct: 0 }
      : cfg;
    return runNamiMandiAnalysis(eff);
  }, [field.harvestConfig]);

  const netProfit = harvestPreview.bestOption.netProceeds - seasonExpenses.totalINR;

  return (
    <div className="space-y-5">
      {/* Hero Field Identity Card */}
      <section className="rounded-xl bg-ledger-forest text-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-ledger-goldBright">{crop.name}</span>
              <span className="text-white/50">·</span>
              <span className="text-white/85">{field.district} · {field.areaKatha} Katha</span>
              {field.isDemo && (
                <span className="px-2 py-0.5 rounded bg-white/15 text-[11px] font-semibold">
                  Demo Season Record
                </span>
              )}
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">{field.name}</h1>
            <p className="text-sm text-white/85">
              Sown on <span className="font-mono">{field.sowingDate}</span> ·{' '}
              <strong className="text-white">Day {daysSinceSowing}</strong> · Farmer-confirmed stage:{' '}
              <strong className="text-ledger-goldBright">{field.confirmedStage}</strong>
            </p>
          </div>

          <div className="flex flex-wrap gap-2 no-print">
            <Link
              to="/journey"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-ledger-goldBright text-ledger-ink text-xs font-bold hover:opacity-95 min-h-[40px]"
            >
              Open Crop Journey <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/health"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/10 border border-white/20 text-white text-xs font-semibold hover:bg-white/15 min-h-[40px]"
            >
              Health Cases ({openCases.length})
            </Link>
          </div>
        </div>
      </section>

      {/* 4 Key Summary Metrics */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Link to="/journey" className="bg-ledger-surface border border-ledger-border hover:border-ledger-forest rounded-xl p-4 shadow-sm transition">
          <p className="text-xs text-ledger-muted flex items-center gap-1.5">
            <CalendarDays className="w-3.5 h-3.5 text-ledger-forest" /> Timeline Events
          </p>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-ledger-ink mt-1">
            {field.events?.length || 0}
          </p>
          <p className="text-xs text-ledger-forest font-semibold mt-1">View stage playbook →</p>
        </Link>

        <Link to="/health" className="bg-ledger-surface border border-ledger-border hover:border-ledger-forest rounded-xl p-4 shadow-sm transition">
          <p className="text-xs text-ledger-muted flex items-center gap-1.5">
            <Stethoscope className="w-3.5 h-3.5 text-ledger-terracotta" /> Open Health Cases
          </p>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-ledger-terracotta mt-1">
            {openCases.length}
          </p>
          <p className="text-xs text-ledger-muted mt-1 truncate">
            {openCases[0]?.status || 'No open cases'}
          </p>
        </Link>

        <Link to="/ledger" className="bg-ledger-surface border border-ledger-border hover:border-ledger-forest rounded-xl p-4 shadow-sm transition">
          <p className="text-xs text-ledger-muted flex items-center gap-1.5">
            <Receipt className="w-3.5 h-3.5 text-ledger-forest" /> Season Spend
          </p>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-ledger-ink mt-1">
            ₹{seasonExpenses.totalINR.toLocaleString('en-IN')}
          </p>
          <p className="text-xs text-ledger-muted mt-1">{seasonExpenses.items.length} ledger entries</p>
        </Link>

        <Link to="/harvest" className="bg-ledger-surface border border-ledger-border hover:border-ledger-forest rounded-xl p-4 shadow-sm transition">
          <p className="text-xs text-ledger-muted flex items-center gap-1.5">
            <Scale className="w-3.5 h-3.5 text-ledger-gold" /> Est. Season Net
          </p>
          <p className={`text-2xl font-extrabold font-mono tabular-nums mt-1 ${netProfit >= 0 ? 'text-ledger-forest' : 'text-ledger-terracotta'}`}>
            ₹{netProfit.toLocaleString('en-IN')}
          </p>
          <p className="text-xs text-ledger-muted mt-1">Sale net minus costs</p>
        </Link>
      </section>

      {/* Photo + Weather + Latest Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-5 bg-ledger-surface border border-ledger-border rounded-xl p-4 shadow-sm space-y-2.5">
          <h2 className="text-sm font-bold text-ledger-ink">Latest Field Photograph</h2>
          {latestPhotoEvent ? (
            <>
              <img
                src={latestPhotoEvent.imageDataUrl}
                alt={latestPhotoEvent.title}
                className="w-full h-48 object-cover rounded-lg border border-ledger-border"
              />
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-ledger-ink">{latestPhotoEvent.title}</span>
                <span className="font-mono text-ledger-muted">{latestPhotoEvent.date}</span>
              </div>
              <p className="text-xs text-ledger-muted">{latestPhotoEvent.notes}</p>
            </>
          ) : (
            <p className="text-xs text-ledger-muted py-6">Upload a photograph in Crop Journey or Health Loop.</p>
          )}
        </section>

        <section className="lg:col-span-7 bg-ledger-surface border border-ledger-border rounded-xl p-4 sm:p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-ledger-ink flex items-center gap-1.5">
              <CloudSun className="w-4 h-4 text-ledger-forest" /> Live Field Weather &amp; Recent Memory
            </h2>
            <Link to="/advisory" className="text-xs font-semibold text-ledger-forest hover:underline">
              Full 4-Day Forecast &amp; News →
            </Link>
          </div>

          {weather?.current ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-ledger-bg border border-ledger-border">
                <p className="font-bold text-ledger-ink">
                  {weather.locationLabel}: {weather.current.temperature_2m}°C · {weather.current.relative_humidity_2m}% RH
                </p>
                <p className="text-ledger-muted mt-1">{weather.windows?.sprayWindow?.label}</p>
              </div>
              <div className="p-3 rounded-lg bg-ledger-bg border border-ledger-border">
                <p className="font-bold text-ledger-ink">Harvest Drying Outlook</p>
                <p className="text-ledger-muted mt-1">{weather.windows?.dryingWindow?.label}</p>
              </div>
            </div>
          ) : (
            <p className="text-xs text-ledger-muted">Weather forecast loads automatically when online.</p>
          )}

          <div className="space-y-2">
            <p className="text-xs font-bold text-ledger-ink">Recent Recorded Events</p>
            <ul className="divide-y divide-ledger-border/60 text-xs">
              {eventsSorted.slice(0, 4).map((evt) => (
                <li key={evt.id} className="py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-mono text-ledger-muted mr-2">{evt.date}</span>
                    <span className="font-semibold text-ledger-ink">{evt.title}</span>
                  </div>
                  {Number(evt.costINR) > 0 && (
                    <span className="font-mono font-bold text-ledger-ink shrink-0">
                      ₹{Number(evt.costINR).toLocaleString('en-IN')}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}
