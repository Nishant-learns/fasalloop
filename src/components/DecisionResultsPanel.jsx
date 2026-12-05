import React, { useState } from 'react';
import {
  AlertTriangle,
  BookmarkPlus,
  CheckCircle2,
  Droplets,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';

function formatINR(amount) {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

function SensitivityChart({ curve, wetNetProceeds, currentInitialMoisture }) {
  const [hovered, setHovered] = useState(null);
  const width = 520;
  const height = 195;
  const padLeft = 64;
  const padRight = 18;
  const padTop = 22;
  const padBottom = 26;

  const values = [...curve.map((p) => p.dryNetProceeds), wetNetProceeds];
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const padding = Math.max(400, (rawMax - rawMin) * 0.18);
  const minVal = rawMin - padding;
  const maxVal = rawMax + padding;
  const span = Math.max(1, maxVal - minVal);
  const midVal = (minVal + maxVal) / 2;

  const getX = (idx) => padLeft + (idx / (curve.length - 1)) * (width - padLeft - padRight);
  const getY = (val) => height - padBottom - ((val - minVal) / span) * (height - padTop - padBottom);

  const points = curve.map((p, idx) => `${getX(idx)},${getY(p.dryNetProceeds)}`).join(' ');
  const wetY = getY(wetNetProceeds);

  return (
    <div className="w-full overflow-hidden">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto" role="img" aria-label="Moisture sensitivity chart">
        {[minVal, midVal, maxVal].map((tick, idx) => {
          const y = getY(tick);
          return (
            <g key={idx}>
              <line x1={padLeft} y1={y} x2={width - padRight} y2={y} stroke="#E8E3D5" strokeWidth="1" />
              <text x={padLeft - 8} y={y + 3} textAnchor="end" fill="#525C56" fontSize="9.5" fontFamily="monospace">
                {formatINR(tick)}
              </text>
            </g>
          );
        })}

        <line x1={padLeft} y1={wetY} x2={width - padRight} y2={wetY} stroke="#B54321" strokeWidth="1.5" strokeDasharray="5 4" />
        <text x={padLeft + 6} y={Math.max(14, wetY - 6)} fill="#B54321" fontSize="10" fontWeight="700">
          Option A ({formatINR(wetNetProceeds)})
        </text>

        <polyline fill="none" stroke="#143325" strokeWidth="2.5" points={points} />

        {curve.map((p, idx) => {
          const cx = getX(idx);
          const cy = getY(p.dryNetProceeds);
          const isCurrent = Math.abs(p.moisturePct - currentInitialMoisture) <= 1;
          const isHovered = hovered?.moisturePct === p.moisturePct;
          return (
            <g key={p.moisturePct} onMouseEnter={() => setHovered(p)} onMouseLeave={() => setHovered(null)} className="cursor-pointer">
              <circle
                cx={cx}
                cy={cy}
                r={isHovered || isCurrent ? 5.5 : 3.5}
                fill={p.netDiff >= 0 ? '#143325' : '#B54321'}
                stroke="#FFFFFF"
                strokeWidth="1.5"
              />
              <text x={cx} y={height - 7} textAnchor="middle" fill={isCurrent ? '#143325' : '#525C56'} fontSize="10" fontWeight={isCurrent ? '700' : '500'}>
                {p.moisturePct}%
              </text>
            </g>
          );
        })}
      </svg>
      <p className="text-[11px] text-ledger-muted mt-1">
        {hovered
          ? `At ${hovered.moisturePct}% moisture → ${hovered.dryWeightQ} qtl → ${formatINR(hovered.dryNetProceeds)} (${hovered.netDiff >= 0 ? '+' : ''}${formatINR(hovered.netDiff)} vs Option A)`
          : 'Hover points to inspect net cash across 12%–24% moisture.'}
      </p>
    </div>
  );
}

export default function DecisionResultsPanel({ analysis, onSaveBatch }) {
  const [showFormula, setShowFormula] = useState(false);
  const [savedToast, setSavedToast] = useState(false);

  const {
    crop,
    initialWeightQ,
    initialMoisture,
    targetMoisture,
    shrinkage,
    paths,
    bestOption,
    secondOption,
    netAdvantageVsSecond,
    breakEvenDryPricePerQ,
    moistureCurve,
    spoilageRisk,
    alerts,
  } = analysis;

  const riskStyles = {
    LOW: 'bg-emerald-50 border-emerald-200 text-emerald-900',
    MODERATE: 'bg-ledger-goldBg border-ledger-gold/40 text-ledger-ink',
    HIGH: 'bg-ledger-terracottaBg border-ledger-terracotta/40 text-ledger-terracotta',
  }[spoilageRisk.level];

  return (
    <section className="space-y-4">
      <div className="rounded-xl bg-ledger-forest text-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <span className="text-xs font-semibold text-ledger-goldBright">Verified Best Sale Option</span>
            <h3 className="text-xl sm:text-2xl font-extrabold tracking-tight">{bestOption.label}</h3>
            <p className="text-sm text-white/90">
              Net take-home <strong className="tabular-nums text-white">{formatINR(bestOption.netProceeds)}</strong> —{' '}
              <strong className="tabular-nums text-ledger-goldBright">+{formatINR(netAdvantageVsSecond)}</strong> over {secondOption.label}.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              onSaveBatch();
              setSavedToast(true);
              setTimeout(() => setSavedToast(false), 2000);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white text-ledger-forest text-xs font-bold hover:bg-ledger-bg min-h-[40px] no-print"
          >
            {savedToast ? <CheckCircle2 className="w-4 h-4" /> : <BookmarkPlus className="w-4 h-4" />}
            {savedToast ? 'Saved' : 'Save Batch'}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 mt-4 pt-4 border-t border-white/15">
          <div>
            <p className="text-[11px] text-white/80">Sale Weight After Shrinkage</p>
            <p className="text-base sm:text-lg font-bold font-mono tabular-nums">
              {shrinkage.finalDryWeightQ} qtl{' '}
              <span className="text-xs font-normal text-white/80">(-{shrinkage.totalWeightLossQ} qtl)</span>
            </p>
          </div>
          <div>
            <p className="text-[11px] text-white/80">Break-Even Option B Rate</p>
            <p className="text-base sm:text-lg font-bold font-mono tabular-nums text-ledger-goldBright">
              {formatINR(breakEvenDryPricePerQ)}/qtl
            </p>
          </div>
          <div>
            <p className="text-[11px] text-white/80">Effective Return (Initial Lot)</p>
            <p className="text-base sm:text-lg font-bold font-mono tabular-nums">
              {formatINR(bestOption.effectivePerInitialQ)}/qtl
            </p>
          </div>
          <div>
            <p className="text-[11px] text-white/80">GoI 2026-27 MSP Gap</p>
            <p className="text-base sm:text-lg font-bold font-mono tabular-nums">
              {bestOption.mspDeltaPerQ >= 0 ? '+' : ''}
              {formatINR(bestOption.mspDeltaPerQ)}/qtl
            </p>
          </div>
        </div>
      </div>

      {alerts.length > 0 && (
        <div className="rounded-xl border border-ledger-terracotta/30 bg-ledger-terracottaBg p-3.5 space-y-1.5">
          <p className="text-xs font-bold text-ledger-terracotta flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4" /> Audit Alerts
          </p>
          <ul className="text-xs text-ledger-ink space-y-1 list-disc pl-5">
            {alerts.map((a, idx) => <li key={idx}>{a}</li>)}
          </ul>
        </div>
      )}

      <div className="bg-ledger-surface border border-ledger-border rounded-xl p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h3 className="text-sm font-bold text-ledger-ink">Side-by-Side Cash Ledger</h3>
          <button
            type="button"
            onClick={() => setShowFormula((v) => !v)}
            className="text-xs font-semibold text-ledger-forest hover:underline no-print"
          >
            {showFormula ? 'Hide Physics Formula' : 'Show Physics Formula'}
          </button>
        </div>

        {showFormula && (
          <div className="mb-4 p-3 rounded-lg bg-ledger-bg border border-ledger-border text-xs space-y-1">
            <p className="font-mono font-semibold">W_dry = W_initial × (100 - M_initial) / (100 - M_target)</p>
            <p className="text-ledger-muted">
              {initialWeightQ} qtl at {initialMoisture}% → {targetMoisture}% = {shrinkage.finalDryWeightQ} qtl after cleaning loss.
            </p>
          </div>
        )}

        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Side-by-side cash ledger">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-ledger-border text-ledger-muted text-xs">
                <th className="py-2 pr-3 font-semibold">Ledger Line</th>
                {paths.map((p) => (
                  <th key={p.id} className="py-2 px-2.5 font-bold text-ledger-ink text-right whitespace-nowrap">
                    {p.label.replace(/^Option [A-C]: /, '')}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-ledger-border/60 tabular-nums">
              <tr>
                <td className="py-2 pr-3 text-ledger-muted">Payable Weight</td>
                {paths.map((p) => (
                  <td key={p.id} className="py-2 px-2.5 text-right font-mono whitespace-nowrap">
                    {p.payableWeightQ} qtl {p.kardaPct > 0 ? `(-${p.kardaPct}%)` : ''}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2 pr-3 text-ledger-muted">Quoted Rate</td>
                {paths.map((p) => <td key={p.id} className="py-2 px-2.5 text-right font-mono whitespace-nowrap">{formatINR(p.pricePerQ)}/qtl</td>)}
              </tr>
              <tr>
                <td className="py-2 pr-3 text-ledger-muted">Hidden Karda Loss</td>
                {paths.map((p) => (
                  <td key={p.id} className="py-2 px-2.5 text-right font-mono text-ledger-terracotta whitespace-nowrap">
                    {p.kardaHiddenCost > 0 ? `-${formatINR(p.kardaHiddenCost)}` : '₹0'}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2 pr-3 text-ledger-muted">Cash Costs</td>
                {paths.map((p) => <td key={p.id} className="py-2 px-2.5 text-right font-mono text-ledger-terracotta whitespace-nowrap">-{formatINR(p.totalCashCosts)}</td>)}
              </tr>
              <tr className="bg-ledger-bg font-bold">
                <td className="py-2.5 pr-3 text-ledger-ink">Estimated Net Take-Home</td>
                {paths.map((p) => (
                  <td key={p.id} className={`py-2.5 px-2.5 text-right font-mono text-base whitespace-nowrap ${p.id === bestOption.id ? 'text-ledger-forest' : 'text-ledger-ink'}`}>
                    {formatINR(p.netProceeds)}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-ledger-surface border border-ledger-border rounded-xl p-4 shadow-sm">
        <div className="flex items-center justify-between gap-2 mb-2">
          <h3 className="text-sm font-bold text-ledger-ink flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4 text-ledger-forest" />
            Moisture Sensitivity Curve
          </h3>
          <span className="text-[11px] font-mono text-ledger-muted">Option B @ {formatINR(analysis.dryPath.pricePerQ)}/qtl</span>
        </div>
        <SensitivityChart curve={moistureCurve} wetNetProceeds={analysis.wetPath.netProceeds} currentInitialMoisture={initialMoisture} />
      </div>

      <div className="bg-ledger-surface border border-ledger-border rounded-xl p-4 shadow-sm space-y-2">
        <h3 className="text-sm font-bold text-ledger-ink flex items-center gap-1.5">
          <ShieldAlert className="w-4 h-4 text-ledger-gold" /> Storage &amp; Spoilage Window
        </h3>
        <div className={`p-3 rounded-lg border text-xs space-y-1 ${riskStyles}`}>
          <div className="flex items-center justify-between font-bold">
            <span>{spoilageRisk.label}</span>
            <span className="font-mono tabular-nums">~{spoilageRisk.safeWindowHours}h</span>
          </div>
          <p>{spoilageRisk.summary}</p>
        </div>
        <p className="text-xs text-ledger-muted flex items-start gap-2 pt-1">
          <Droplets className="w-4 h-4 text-ledger-forest shrink-0 mt-0.5" />
          <span>{crop.note}</span>
        </p>
      </div>
    </section>
  );
}
