import React, { useState } from 'react';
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
import { CROPS } from '../lib/crops.js';
import { CROP_STAGES } from '../lib/stagePlaybooks.js';

export default function AppShell({
  fields,
  activeField,
  onSelectField,
  onCreateField,
  onUpdateStage,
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
  const [nfDistrict, setNfDistrict] = useState('Katihar');
  const [nfAreaKatha, setNfAreaKatha] = useState('15');
  const [nfSowingDate, setNfSowingDate] = useState(() => new Date().toISOString().slice(0, 10));

  const navItems = [
    { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/journey', label: 'Crop Journey', icon: CalendarDays },
    { to: '/health', label: 'Health Loop', icon: Stethoscope, badge: openHealthCount > 0 ? String(openHealthCount) : null },
    { to: '/ledger', label: 'Cost Ledger', icon: Receipt, badge: `₹${Math.round(seasonTotalINR / 1000 * 10) / 10}k` },
    { to: '/harvest', label: 'Harvest & Parchi', icon: Scale },
    { to: '/advisory', label: 'Weather & News', icon: CloudSun },
  ];

  const handleSubmitField = (e) => {
    e.preventDefault();
    if (!nfName.trim()) return;
    onCreateField({
      name: nfName.trim(),
      cropId: nfCropId,
      district: nfDistrict,
      areaKatha: Number(nfAreaKatha) || 10,
      sowingDate: nfSowingDate,
    });
    setNfName('');
    setShowNewFieldForm(false);
  };

  return (
    <div className="min-h-screen flex bg-ledger-bg text-ledger-ink">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 bg-ledger-forest text-white border-r border-ledger-border no-print">
        <div className="p-5 border-b border-white/10 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-ledger-goldBright text-ledger-ink flex items-center justify-center shrink-0">
            <Sprout className="w-5 h-5" />
          </div>
          <div>
            <span className="text-lg font-extrabold tracking-tight block leading-none">FasalLoop</span>
            <span className="text-[11px] text-white/75">Your field has a memory</span>
          </div>
        </div>

        <nav aria-label="Primary sidebar navigation" className="flex-1 p-3 space-y-1">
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
                  <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-ledger-goldBright text-ledger-ink font-bold">
                    {item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Weather Mini Widget */}
        <div className="p-4 m-3 rounded-xl bg-white/10 border border-white/15 space-y-1.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-ledger-goldBright flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5" />
              {weather?.locationLabel || activeField.district}
            </span>
            <button
              type="button"
              onClick={onRequestGps}
              className="text-[11px] underline text-white/80 hover:text-white"
            >
              {weatherLoading ? 'Locating...' : 'Use GPS'}
            </button>
          </div>
          {weather?.current ? (
            <>
              <p className="text-base font-bold font-mono tabular-nums">
                {weather.current.temperature_2m}°C · {weather.current.relative_humidity_2m}% RH
              </p>
              <p className="text-[11px] text-white/80">{weather.windows?.sprayWindow?.label}</p>
            </>
          ) : (
            <p className="text-[11px] text-white/75">
              {isOfflineEffective ? 'Offline mode active' : 'Weather cached / loading...'}
            </p>
          )}
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 lg:pb-0">
        {/* Top Utility Bar */}
        <header className="sticky top-0 z-30 bg-ledger-surface/95 backdrop-blur border-b border-ledger-border no-print">
          <div className="max-w-6xl mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="lg:hidden flex items-center gap-2 mr-1">
                <div className="w-7 h-7 rounded bg-ledger-forest text-white flex items-center justify-center">
                  <Sprout className="w-4 h-4 text-ledger-goldBright" />
                </div>
                <span className="font-extrabold text-sm text-ledger-forest">FasalLoop</span>
              </div>

              <select
                aria-label="Select active field"
                value={activeField.id}
                onChange={(e) => onSelectField(e.target.value)}
                className="rounded-lg border border-ledger-border bg-ledger-bg px-2.5 py-1.5 text-xs sm:text-sm font-bold text-ledger-ink min-h-[38px]"
              >
                {fields.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setShowNewFieldForm((v) => !v)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-ledger-forest text-white text-xs font-semibold hover:bg-ledger-forestSoft min-h-[38px]"
              >
                <Plus className="w-3.5 h-3.5" /> New Field
              </button>

              <select
                aria-label="Farmer confirmed growth stage"
                value={activeField.confirmedStage}
                onChange={(e) => onUpdateStage(e.target.value)}
                className="hidden sm:block rounded-lg border border-ledger-border bg-white px-2.5 py-1.5 text-xs font-semibold text-ledger-forest min-h-[38px]"
              >
                {CROP_STAGES.map((st) => (
                  <option key={st} value={st}>Stage: {st}</option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onToggleSimulateOffline}
                aria-pressed={simulateOffline}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold min-h-[38px] ${
                  isOfflineEffective
                    ? 'bg-ledger-goldBg border-ledger-gold text-ledger-ink'
                    : 'bg-white border-ledger-border text-ledger-forest hover:bg-ledger-bg'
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
                title="Reset demo season"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-ledger-border bg-white text-xs font-medium text-ledger-muted hover:text-ledger-ink min-h-[38px]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                title="Print field report"
                className="hidden md:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-ledger-border bg-white text-xs font-semibold text-ledger-ink hover:bg-ledger-bg min-h-[38px]"
              >
                <Printer className="w-3.5 h-3.5" /> Print
              </button>
            </div>
          </div>

          {showNewFieldForm && (
            <div className="border-t border-ledger-border bg-ledger-bg px-4 py-3">
              <form
                onSubmit={handleSubmitField}
                className="max-w-6xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 items-end"
              >
                <div className="lg:col-span-2">
                  <label className="block text-[11px] font-semibold mb-1">Field Name</label>
                  <input
                    type="text"
                    required
                    value={nfName}
                    onChange={(e) => setNfName(e.target.value)}
                    placeholder="e.g., Field 02 — North Canal Maize"
                    className="w-full rounded-lg border border-ledger-border bg-white px-2.5 py-2 text-xs"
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
                    className="w-full rounded-lg border border-ledger-border bg-white px-2.5 py-2 text-xs"
                  >
                    {Object.values(CROPS).map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">Area (Katha)</label>
                  <input
                    type="number"
                    min="1"
                    value={nfAreaKatha}
                    onChange={(e) => setNfAreaKatha(e.target.value)}
                    className="w-full rounded-lg border border-ledger-border bg-white px-2.5 py-2 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">Sowing Date</label>
                  <input
                    type="date"
                    value={nfSowingDate}
                    onChange={(e) => setNfSowingDate(e.target.value)}
                    className="w-full rounded-lg border border-ledger-border bg-white px-2.5 py-2 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  className="px-3 py-2 rounded-lg bg-ledger-forest text-white text-xs font-bold min-h-[36px]"
                >
                  Create Field
                </button>
              </form>
            </div>
          )}
        </header>

        {/* Page Content */}
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-5">{children}</main>

        <footer className="border-t border-ledger-border bg-ledger-surface mt-6">
          <div className="max-w-6xl mx-auto px-4 py-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-ledger-muted">
            <p>
              <strong>FasalLoop</strong> · Your field has a memory. Seed-to-sale intelligence for Bihar farmers.
            </p>
            <p>
              Advisory prototype using verified Open-Meteo weather &amp; GoI 2026-27 MSPs. Sample records marked as demo data.
            </p>
          </div>
        </footer>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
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
                `flex flex-col items-center justify-center py-2 px-1 text-[10px] font-semibold min-h-[54px] ${
                  isActive ? 'text-ledger-forest bg-ledger-bg' : 'text-ledger-muted'
                }`
              }
            >
              <Icon className="w-4 h-4 mb-0.5" />
              <span className="truncate max-w-full">{item.label.split(' ')[0]}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
