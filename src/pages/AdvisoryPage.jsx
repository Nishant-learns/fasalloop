import React, { useEffect, useState } from 'react';
import { Check, CloudSun, ExternalLink, MapPin, Newspaper, PhoneCall, RefreshCw, Share2 } from 'lucide-react';
import { BIHAR_DISTRICTS, BIHAR_SUPPORT_DIRECTORY } from '../lib/crops.js';
import { getStageById } from '../lib/stageDefinitions.js';

export default function AdvisoryPage({
  field,
  season,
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

  const stageDef = getStageById(season.cropId, season.confirmedStageId);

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
      if (data.ok && data.items?.length) setNews(data.items);
      else setNewsStatus('Live RSS headlines temporarily unreachable.');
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
    const openCase = season.healthCases?.[0];
    const summary = [
      `FasalLoop Field Summary (${field.name} · ${season.label})`,
      `Crop: ${crop.name} | Age: Day ${daysSinceSowing} (${stageDef.name}) | Area: ${field.areaKatha} Katha (${field.district})`,
      `Season Spend: Rs ${seasonExpenses.totalINR.toLocaleString('en-IN')}`,
      openCase ? `Health Case (${openCase.id}): ${openCase.title} — ${openCase.status}` : 'Health Cases: None',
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
            7-Day Weather, Bihar Agri News &amp; Support
          </h1>
          <p className="text-xs sm:text-sm text-ledger-muted">
            Live Open-Meteo 7-day forecast, Google News RSS headlines, and verified Bihar KVK/scheme directories.
          </p>
        </div>

        <button
          type="button"
          onClick={handleCopyShareCard}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-ledger-forest text-white text-xs font-bold min-h-[40px]"
        >
          {copiedShare ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
          {copiedShare ? 'Copied Summary' : 'Copy Field Summary for KVK / WhatsApp'}
        </button>
      </div>

      <section className="bg-ledger-surface border border-ledger-border rounded-xl p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-ledger-ink flex items-center gap-2">
              <CloudSun className="w-5 h-5 text-ledger-forest" />
              7-Day Field Forecast ({weather?.locationLabel || field.district})
            </h2>
            {weather?.fetchedAt && (
              <p className="text-[11px] font-mono text-ledger-muted">
                Source: {weather.source} · Fetched {new Date(weather.fetchedAt).toLocaleString()}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Select Bihar district"
              value={field.district}
              onChange={(e) => onSelectDistrict(e.target.value)}
              className="rounded-lg border border-ledger-border bg-white px-3 py-1.5 text-xs font-semibold min-h-[38px]"
            >
              {Object.keys(BIHAR_DISTRICTS).map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
            <button
              type="button"
              onClick={onRequestGps}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border bg-ledger-bg text-xs font-semibold min-h-[38px]"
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
              <div className="p-3.5 rounded-xl border bg-ledger-bg space-y-1">
                <p className="font-bold">Field Operations Window</p>
                <p className="font-semibold text-ledger-forest">{weather.windows?.sprayWindow?.label}</p>
                <p className="text-ledger-muted">{weather.windows?.sprayWindow?.detail}</p>
              </div>
              <div className="p-3.5 rounded-xl border bg-ledger-bg space-y-1">
                <p className="font-bold">Sun-Drying Suitability</p>
                <p className="font-semibold text-ledger-forest">{weather.windows?.dryingWindow?.label}</p>
                <p className="text-ledger-muted">{weather.windows?.dryingWindow?.detail}</p>
              </div>
            </div>

            {weather.daily?.time && (
              <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-2 text-xs">
                {weather.daily.time.map((day, idx) => {
                  const d = new Date(`${day}T00:00:00`);
                  const dayLabel = Number.isNaN(d.getTime())
                    ? day
                    : d.toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric' });
                  return (
                    <div key={day} className="p-2.5 rounded-lg border bg-white space-y-0.5 min-w-0">
                      <p className="font-semibold text-[11px] text-ledger-ink">{dayLabel}</p>
                      <p className="font-mono font-bold tabular-nums whitespace-nowrap text-xs">
                        {Math.round(weather.daily.temperature_2m_min[idx])}°–{Math.round(weather.daily.temperature_2m_max[idx])}°C
                      </p>
                      <p className="text-[11px] text-ledger-muted">
                        Rain: {weather.daily.precipitation_sum[idx]} mm ({weather.daily.precipitation_probability_max[idx]}%)
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          <p className="text-xs text-ledger-muted">Forecast loads automatically when online.</p>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <section className="lg:col-span-6 bg-ledger-surface border border-ledger-border rounded-xl p-4 sm:p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold flex items-center gap-2">
              <Newspaper className="w-5 h-5 text-ledger-forest shrink-0" /> Live Bihar &amp; India Agri News
            </h2>
            <button type="button" onClick={loadNews} disabled={newsLoading} className="inline-flex items-center gap-1 text-xs font-semibold text-ledger-forest hover:underline shrink-0">
              <RefreshCw className={`w-3.5 h-3.5 ${newsLoading ? 'animate-spin' : ''}`} /> Refresh
            </button>
          </div>
          {newsStatus && <p className="text-xs text-ledger-muted">{newsStatus}</p>}
          {news.length > 0 && (
            <ul className="divide-y divide-ledger-border/60">
              {news.map((item, idx) => (
                <li key={idx} className="py-2.5 space-y-1">
                  <a href={item.link} target="_blank" rel="noreferrer" className="text-xs sm:text-sm font-semibold hover:text-ledger-forest inline-flex items-start gap-1.5 break-words">
                    <span className="break-words">{item.title}</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0 mt-0.5 text-ledger-muted" />
                  </a>
                  <p className="text-[11px] text-ledger-muted">{item.source} · {item.pubDate}</p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="lg:col-span-6 bg-ledger-surface border border-ledger-border rounded-xl p-4 sm:p-5 shadow-sm space-y-3">
          <h2 className="text-base font-bold flex items-center gap-2">
            <PhoneCall className="w-5 h-5 text-ledger-forest shrink-0" /> Verified Helplines &amp; Bihar Schemes
          </h2>
          <div className="space-y-2.5">
            {BIHAR_SUPPORT_DIRECTORY.map((item) => (
              <div key={item.title} className="p-3 rounded-lg border bg-ledger-bg/60 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs sm:text-sm font-bold">{item.title}</h3>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-white border text-ledger-forest shrink-0">{item.tag}</span>
                </div>
                <p className="text-xs text-ledger-muted">{item.detail}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
