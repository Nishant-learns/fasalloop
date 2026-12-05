import React, { useEffect, useState } from 'react';
import {
  Check,
  CloudSun,
  Copy,
  ExternalLink,
  MapPin,
  Newspaper,
  PhoneCall,
  RefreshCw,
  Share2,
} from 'lucide-react';
import { BIHAR_DISTRICTS, BIHAR_SUPPORT_DIRECTORY } from '../lib/crops.js';

export default function AdvisoryPage({
  field,
  crop,
  daysSinceSowing,
  seasonExpenses,
  weather,
  weatherLoading,
  onSelectDistrict,
  onRequestGps,
  isOfflineEffective,
}) {
  const [news, setNews] = useState([]);
  const [newsLoading, setNewsLoading] = useState(false);
  const [newsStatus, setNewsStatus] = useState('');
  const [copiedShare, setCopiedShare] = useState(false);

  const loadNews = async () => {
    if (isOfflineEffective) {
      setNewsStatus('Offline mode active — live news headlines paused.');
      return;
    }
    setNewsLoading(true);
    setNewsStatus('');
    try {
      const resp = await fetch('/api/agri-feed');
      const data = await resp.json();
      if (data.ok && data.items?.length) {
        setNews(data.items);
      } else {
        setNewsStatus('Live RSS headlines temporarily unreachable.');
      }
    } catch {
      setNewsStatus('Live RSS headlines temporarily unreachable.');
    } finally {
      setNewsLoading(false);
    }
  };

  useEffect(() => {
    loadNews();
  }, [isOfflineEffective]);

  const handleCopyShareCard = async () => {
    const openCase = field.healthCases?.[0];
    const summary = [
      `FasalLoop Field Summary (${field.name})`,
      `Crop: ${crop.name} | Age: Day ${daysSinceSowing} (${field.confirmedStage}) | Area: ${field.areaKatha} Katha (${field.district})`,
      `Season Spend: Rs ${seasonExpenses.totalINR.toLocaleString('en-IN')}`,
      openCase ? `Latest Health Case (${openCase.id}): ${openCase.title} — Status: ${openCase.status}` : 'Health Cases: None open',
      weather?.current ? `Weather (${weather.locationLabel}): ${weather.current.temperature_2m}°C, ${weather.current.relative_humidity_2m}% RH` : '',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await navigator.clipboard.writeText(summary);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2200);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-extrabold text-ledger-ink">
            Live Bihar Weather, Agri News &amp; Verified Support
          </h1>
          <p className="text-xs sm:text-sm text-ledger-muted">
            Real Open-Meteo 4-day local forecast, live Bihar agricultural headlines, and verified KVK / scheme resources.
          </p>
        </div>

        <button
          type="button"
          onClick={handleCopyShareCard}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-ledger-forest text-white text-xs font-bold min-h-[40px]"
        >
          {copiedShare ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
          {copiedShare ? 'Copied for WhatsApp / KVK' : 'Copy Field Summary for KVK / WhatsApp'}
        </button>
      </div>

      {/* Live Weather Panel */}
      <section className="bg-ledger-surface border border-ledger-border rounded-xl p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-ledger-ink flex items-center gap-2">
            <CloudSun className="w-5 h-5 text-ledger-forest" />
            Local Weather &amp; Field Operations Window ({weather?.locationLabel || field.district})
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Select Bihar district for forecast"
              value={field.district}
              onChange={(e) => onSelectDistrict(e.target.value)}
              className="rounded-lg border border-ledger-border bg-white px-3 py-1.5 text-xs font-semibold min-h-[38px]"
            >
              {Object.keys(BIHAR_DISTRICTS).map((d) => <option key={d} value={d}>{d}</option>)}
            </select>

            <button
              type="button"
              onClick={onRequestGps}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-ledger-border bg-ledger-bg text-xs font-semibold min-h-[38px]"
            >
              <MapPin className="w-3.5 h-3.5 text-ledger-forest" />
              {weatherLoading ? 'Locating...' : 'Use Live GPS'}
            </button>
          </div>
        </div>

        {weather?.current ? (
          <>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-ledger-forest text-white space-y-1">
                <p className="text-white/75">Current Conditions</p>
                <p className="text-2xl font-extrabold font-mono tabular-nums">{weather.current.temperature_2m}°C</p>
                <p className="text-white/85">Humidity {weather.current.relative_humidity_2m}% · Wind {weather.current.wind_speed_10m} km/h</p>
              </div>
              <div className="p-3.5 rounded-xl border border-ledger-border bg-ledger-bg space-y-1">
                <p className="font-bold text-ledger-ink">Spray &amp; Field Work Window</p>
                <p className="font-semibold text-ledger-forest">{weather.windows?.sprayWindow?.label}</p>
                <p className="text-ledger-muted">{weather.windows?.sprayWindow?.detail}</p>
              </div>
              <div className="p-3.5 rounded-xl border border-ledger-border bg-ledger-bg space-y-1">
                <p className="font-bold text-ledger-ink">Sun-Drying Suitability</p>
                <p className="font-semibold text-ledger-forest">{weather.windows?.dryingWindow?.label}</p>
                <p className="text-ledger-muted">{weather.windows?.dryingWindow?.detail}</p>
              </div>
            </div>

            {weather.daily?.time && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                {weather.daily.time.map((day, idx) => (
                  <div key={day} className="p-3 rounded-lg border border-ledger-border bg-white space-y-1">
                    <p className="font-mono font-bold text-ledger-ink">{day}</p>
                    <p className="font-mono tabular-nums">
                      {weather.daily.temperature_2m_min[idx]}°–{weather.daily.temperature_2m_max[idx]}°C
                    </p>
                    <p className="text-ledger-muted">
                      Rain: {weather.daily.precipitation_sum[idx]} mm ({weather.daily.precipitation_probability_max[idx]}%)
                    </p>
                  </div>
                ))}
              </div>
            )}
          </>
        ) : (
          <p className="text-xs text-ledger-muted">Weather forecast loads automatically when online.</p>
        )}
      </section>

      {/* Live Bihar Agri News + Verified Schemes */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <section className="lg:col-span-6 bg-ledger-surface border border-ledger-border rounded-xl p-4 sm:p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-ledger-ink flex items-center gap-2">
              <Newspaper className="w-5 h-5 text-ledger-forest" /> Live Bihar &amp; India Agri News
            </h2>
            <button
              type="button"
              onClick={loadNews}
              disabled={newsLoading}
              className="inline-flex items-center gap-1 text-xs font-semibold text-ledger-forest hover:underline"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${newsLoading ? 'animate-spin' : ''}`} /> Refresh
            </button>
          </div>

          {newsStatus && <p className="text-xs text-ledger-muted">{newsStatus}</p>}

          {news.length > 0 ? (
            <ul className="divide-y divide-ledger-border/60">
              {news.map((item, idx) => (
                <li key={idx} className="py-2.5 space-y-1">
                  <a
                    href={item.link}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs sm:text-sm font-semibold text-ledger-ink hover:text-ledger-forest inline-flex items-start gap-1.5"
                  >
                    <span>{item.title}</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0 mt-0.5 text-ledger-muted" />
                  </a>
                  <p className="text-[11px] text-ledger-muted">{item.source} · {item.pubDate}</p>
                </li>
              ))}
            </ul>
          ) : (
            !newsLoading && (
              <p className="text-xs text-ledger-muted">No live headlines loaded yet.</p>
            )
          )}
        </section>

        <section className="lg:col-span-6 bg-ledger-surface border border-ledger-border rounded-xl p-4 sm:p-5 shadow-sm space-y-3">
          <h2 className="text-base font-bold text-ledger-ink flex items-center gap-2">
            <PhoneCall className="w-5 h-5 text-ledger-forest" /> Verified Helplines &amp; Bihar Schemes
          </h2>
          <div className="space-y-2.5">
            {BIHAR_SUPPORT_DIRECTORY.map((item) => (
              <div key={item.title} className="p-3 rounded-lg border border-ledger-border bg-ledger-bg/60 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs sm:text-sm font-bold text-ledger-ink">{item.title}</h3>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-white border text-ledger-forest shrink-0">
                    {item.tag}
                  </span>
                </div>
                <p className="text-xs text-ledger-muted leading-relaxed">{item.detail}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
