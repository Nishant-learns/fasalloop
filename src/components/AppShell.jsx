import React, { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  CalendarDays,
  CloudSun,
  LayoutDashboard,
  MapPin,
  Plus,
  Printer,
  Receipt,
  RotateCcw,
  Scale,
  Sprout,
  Stethoscope,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { BIHAR_DISTRICTS, CROPS } from '../lib/crops.js';

export default function AppShell({
  fields,
  activeField,
  activeSeason,
  onSelectField,
  onCreateField,
  onResetDemo,
  openHealthCount,
  seasonTotalINR,
  isOfflineEffective,
  browserOnline,
  simulateOffline,
  onToggleSimulateOffline,
  weather,
  weatherLoading,
  onRequestGps,
  children,
}) {
  const [showNewFieldForm, setShowNewFieldForm] = useState(false);
  const [nfName, setNfName] = useState('');
  const [nfCropId, setNfCropId] = useState('maize');
  const [nfVariety, setNfVariety] = useState('Hybrid Variety');
  const [nfDistrict, setNfDistrict] = useState('Katihar');
  const [nfAreaKatha, setNfAreaKatha] = useState('15');
  const [nfSowingDate, setNfSowingDate] = useState(() => new Date().toISOString().slice(0, 10));

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && showNewFieldForm) {
        setShowNewFieldForm(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showNewFieldForm]);

  const stageRoute = `/fields/${activeField.id}/seasons/${activeSeason.id}/stages/${activeSeason.confirmedStageId}`;

  const navItems = [
    { to: '/', label: 'Command Centre', mobileLabel: 'Overview', icon: LayoutDashboard, end: true },
    { to: stageRoute, label: 'Stage Workspace', mobileLabel: 'Stage', icon: CalendarDays },
    { to: '/health', label: 'Crop Health', mobileLabel: 'Health', icon: Stethoscope, badge: openHealthCount > 0 ? String(openHealthCount) : null },
    { to: '/ledger', label: 'Cost Ledger', mobileLabel: 'Ledger', icon: Receipt, badge: `₹${Math.round((seasonTotalINR / 1000) * 10) / 10}k` },
    { to: '/harvest', label: 'Harvest & Market', mobileLabel: 'Harvest', icon: Scale },
    { to: '/advisory', label: 'Weather & News', mobileLabel: 'Weather', icon: CloudSun },
  ];

  const handleSubmitField = (e) => {
    e.preventDefault();
    if (!nfName.trim()) return;
    onCreateField({
      name: nfName.trim(),
      cropId: nfCropId,
      variety: nfVariety.trim() || 'Standard',
      district: nfDistrict,
      areaKatha: Number(nfAreaKatha) || 10,
      sowingDate: nfSowingDate,
    });
    setNfName('');
    setShowNewFieldForm(false);
  };

  return (
    <div className="min-h-screen flex bg-ledger-bg text-ledger-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-ledger-forest focus:text-white focus:font-bold"
      >
        Skip to main content
      </a>

      <aside role="complementary" aria-label="Workspace navigation and field weather" className="hidden lg:flex lg:flex-col w-64 shrink-0 bg-ledger-forest text-white border-r border-ledger-border no-print">
        <div className="p-5 border-b border-white/10 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-ledger-goldBright text-ledger-ink flex items-center justify-center shrink-0">
            <Sprout className="w-5 h-5" />
          </div>
          <div>
            <span className="text-lg font-extrabold tracking-tight block leading-none">FasalLoop</span>
            <span className="text-[11px] text-white/75">Crop-Season Operating System</span>
          </div>
        </div>

        <nav role="navigation" aria-label="Primary sidebar navigation" className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-lg text-sm font-semibold transition ${
                    isActive
                      ? 'bg-white text-ledger-forest shadow-sm'
                      : 'text-white/85 hover:bg-white/10 hover:text-white'
                  }`
                }
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge && (
                  <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-ledger-goldBright text-ledger-ink font-bold shrink-0">
                    {item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 m-3 rounded-xl bg-white/10 border border-white/15 space-y-1.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-ledger-goldBright flex items-center gap-1 min-w-0">
              <MapPin className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{weather?.locationLabel || activeField.district}</span>
            </span>
            <button type="button" onClick={onRequestGps} className="text-[11px] underline text-white/80 hover:text-white shrink-0">
              {weatherLoading ? 'Locating...' : 'GPS'}
            </button>
          </div>
          {weather?.current ? (
            <>
              <p className="text-base font-bold font-mono tabular-nums">
                {weather.current.temperature_2m}°C · {weather.current.relative_humidity_2m}% RH
              </p>
              <p className="text-[11px] text-white/80 leading-snug">{weather.windows?.sprayWindow?.label}</p>
            </>
          ) : (
            <p className="text-[11px] text-white/75">{isOfflineEffective ? 'Offline mode' : 'Loading weather...'}</p>
          )}
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0 pb-24 lg:pb-0">
        <header className="sticky top-0 z-30 bg-ledger-surface/95 backdrop-blur border-b border-ledger-border no-print">
          <div className="max-w-6xl mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <div className="lg:hidden flex items-center gap-2 mr-1 shrink-0">
                <div className="w-7 h-7 rounded bg-ledger-forest text-white flex items-center justify-center">
                  <Sprout className="w-4 h-4 text-ledger-goldBright" />
                </div>
                <span className="font-extrabold text-sm text-ledger-forest">FasalLoop</span>
              </div>

              <select
                aria-label="Select active field"
                value={activeField.id}
                onChange={(e) => onSelectField(e.target.value)}
                className="max-w-[180px] sm:max-w-[280px] truncate rounded-lg border border-ledger-border bg-ledger-bg px-2.5 py-1.5 text-xs sm:text-sm font-bold text-ledger-ink min-h-[38px]"
              >
                {fields.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>

              <button
                type="button"
                aria-expanded={showNewFieldForm}
                onClick={() => setShowNewFieldForm((v) => !v)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-ledger-forest text-white text-xs font-semibold hover:bg-ledger-forestSoft min-h-[38px] shrink-0"
              >
                <Plus className="w-3.5 h-3.5" /> New Field
              </button>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onToggleSimulateOffline}
                aria-pressed={simulateOffline}
                aria-label={isOfflineEffective ? 'Offline mode active, click to restore online mode' : 'Simulate offline 0 Kbps field mode'}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold min-h-[38px] ${
                  isOfflineEffective ? 'bg-ledger-goldBg border-ledger-gold text-ledger-ink' : 'bg-white border-ledger-border text-ledger-forest'
                }`}
              >
                {isOfflineEffective ? (
                  <>
                    <WifiOff className="w-3.5 h-3.5 text-ledger-terracotta" />
                    <span className="hidden sm:inline">{browserOnline ? 'Simulated Offline' : 'Offline'}</span>
                  </>
                ) : (
                  <>
                    <Wifi className="w-3.5 h-3.5 text-emerald-700" />
                    <span className="hidden sm:inline">Test Offline</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onResetDemo}
                aria-label="Reset demo season data"
                title="Reset demo season"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-ledger-border bg-white text-xs text-ledger-muted hover:text-ledger-ink min-h-[38px]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                aria-label="Print field report"
                className="hidden md:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-ledger-border bg-white text-xs font-semibold min-h-[38px]"
              >
                <Printer className="w-3.5 h-3.5" /> Print
              </button>
            </div>
          </div>

          <div aria-live="polite" className="sr-only">
            {isOfflineEffective ? 'Offline 0 Kbps mode active.' : 'Connected online.'}
          </div>

          {showNewFieldForm && (
            <div className="border-t border-ledger-border bg-ledger-bg px-4 py-3">
              <form onSubmit={handleSubmitField} className="max-w-6xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2.5 items-end">
                <div className="lg:col-span-2">
                  <label className="block text-[11px] font-semibold mb-1">Field Name</label>
                  <input
                    type="text"
                    required
                    value={nfName}
                    onChange={(e) => setNfName(e.target.value)}
                    placeholder="e.g., Field 02 — North Wheat Plot"
                    className="w-full rounded-lg border border-ledger-border bg-white px-2.5 py-2 text-xs min-h-[38px]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">Crop</label>
                  <select
                    value={nfCropId}
                    onChange={(e) => {
                      const c = CROPS[e.target.value];
                      setNfCropId(e.target.value);
                      if (c) setNfDistrict(c.majorDistricts[0]);
                    }}
                    className="w-full rounded-lg border border-ledger-border bg-white px-2.5 py-2 text-xs min-h-[38px]"
                  >
                    {Object.values(CROPS).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">District</label>
                  <select
                    value={nfDistrict}
                    onChange={(e) => setNfDistrict(e.target.value)}
                    className="w-full rounded-lg border border-ledger-border bg-white px-2.5 py-2 text-xs min-h-[38px]"
                  >
                    {Object.keys(BIHAR_DISTRICTS).map((d) => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">Katha &amp; Variety</label>
                  <div className="flex gap-1.5">
                    <input
                      type="number"
                      min="1"
                      max="500"
                      value={nfAreaKatha}
                      onChange={(e) => setNfAreaKatha(e.target.value)}
                      aria-label="Area in Katha"
                      className="w-16 rounded-lg border border-ledger-border bg-white px-2 py-2 text-xs font-mono min-h-[38px]"
                    />
                    <input
                      type="text"
                      value={nfVariety}
                      onChange={(e) => setNfVariety(e.target.value)}
                      aria-label="Crop variety"
                      className="flex-1 min-w-0 rounded-lg border border-ledger-border bg-white px-2.5 py-2 text-xs min-h-[38px]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">Sowing Date</label>
                  <input
                    type="date"
                    value={nfSowingDate}
                    onChange={(e) => setNfSowingDate(e.target.value)}
                    className="w-full rounded-lg border border-ledger-border bg-white px-2.5 py-2 text-xs min-h-[38px]"
                  />
                </div>
                <button type="submit" className="px-3 py-2 rounded-lg bg-ledger-forest text-white text-xs font-bold min-h-[38px]">
                  Create Field
                </button>
              </form>
            </div>
          )}
        </header>

        <main id="main-content" role="main" className="flex-1 max-w-6xl w-full mx-auto px-4 py-5">{children}</main>

        <footer className="border-t border-ledger-border bg-ledger-surface mt-6">
          <div className="max-w-6xl mx-auto px-4 py-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-ledger-muted">
            <p><strong>FasalLoop</strong> · Crop-Season Operating System for Bihar Farmers.</p>
            <p>Live weather via Open-Meteo · Sample records labeled as demo data.</p>
          </div>
        </footer>
      </div>

      <nav
        aria-label="Mobile navigation"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-ledger-border grid grid-cols-6 no-print"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center py-2 px-1 text-[11px] leading-tight font-semibold min-h-[54px] ${
                  isActive ? 'text-ledger-forest bg-ledger-bg' : 'text-ledger-muted'
                }`
              }
            >
              <Icon className="w-4 h-4 mb-0.5 shrink-0" />
              <span className="truncate max-w-full">{item.mobileLabel}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
