import React from 'react';
import { Info } from 'lucide-react';
import { CROPS } from '../lib/crops.js';

function Field({ id, label, hint, value, onChange, step = '1', min = '0', max, suffix }) {
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-semibold text-ledger-ink mb-1">
        {label}
      </label>
      <div className="relative flex items-center">
        <input
          id={id}
          type="number"
          inputMode="decimal"
          step={step}
          min={min}
          max={max}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full rounded-lg border border-ledger-border bg-white px-3 py-2 text-sm font-mono tabular-nums text-ledger-ink pr-14 min-h-[44px]"
        />
        {suffix && (
          <span className="absolute right-3 text-xs font-medium text-ledger-muted pointer-events-none">
            {suffix}
          </span>
        )}
      </div>
      {hint && <p className="text-[11px] text-ledger-muted mt-1">{hint}</p>}
    </div>
  );
}

export default function BatchInputsPanel({ input, onChangeField }) {
  const crop = CROPS[input.cropId] || CROPS.maize;
  const bagsCount = Math.round(((Number(input.initialWeightQ) || 0) * 100) / 50);
  const moistureOn = input.moistureEnabled !== false;
  const alreadyDry = Number(input.initialMoisture) <= Number(input.targetMoisture);

  return (
    <section className="bg-ledger-surface border border-ledger-border rounded-xl p-4 sm:p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-ledger-ink">Batch &amp; Buyer Offers</h3>
          <p className="text-xs text-ledger-muted">Works 100% offline. Adjust values to recalculate instantly.</p>
        </div>
        <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-ledger-goldBg border border-ledger-gold/40 text-ledger-ink tabular-nums">
          {crop.mspLabel}
        </span>
      </div>

      <div className="p-3.5 rounded-xl bg-ledger-bg border border-ledger-border space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="crop-select" className="block text-xs font-semibold text-ledger-ink mb-1">Crop</label>
            <select
              id="crop-select"
              value={input.cropId}
              onChange={(e) => {
                const nextCrop = CROPS[e.target.value] || CROPS.maize;
                onChangeField('cropId', nextCrop.id);
                onChangeField('targetMoisture', nextCrop.safeStorageMoisturePct);
              }}
              className="w-full rounded-lg border border-ledger-border bg-white px-3 py-2 text-sm font-medium min-h-[44px]"
            >
              {Object.values(CROPS).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>

          <Field
            id="initial-weight"
            label="Harvested Quantity"
            value={input.initialWeightQ}
            onChange={(v) => onChangeField('initialWeightQ', v)}
            step="0.5"
            min="0.5"
            suffix="qtl"
            hint={`≈ ${bagsCount} standard 50 kg bags`}
          />

          {moistureOn && (
            <>
              <Field
                id="initial-moisture"
                label="Measured Moisture"
                value={input.initialMoisture}
                onChange={(v) => onChangeField('initialMoisture', v)}
                step="0.5"
                min="8"
                max="40"
                suffix="%"
              />
              <Field
                id="target-moisture"
                label="Buyer Target Moisture"
                value={input.targetMoisture}
                onChange={(v) => onChangeField('targetMoisture', v)}
                step="0.5"
                min="8"
                max="30"
                suffix="%"
                hint={`Safe threshold: ${crop.safeStorageMoisturePct}%`}
              />
            </>
          )}
        </div>

        {moistureOn && alreadyDry && (
          <div className="flex items-center gap-2 p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
            <Info className="w-4 h-4 shrink-0" />
            <span>Lot is already at or below target moisture — zero water shrinkage penalty applies.</span>
          </div>
        )}
      </div>

      <div className="p-3.5 rounded-xl border border-ledger-border bg-white space-y-3">
        <h4 className="text-sm font-bold text-ledger-ink">Option A · Immediate Sale Offer</h4>
        <div className="grid grid-cols-2 gap-3">
          <Field id="wet-price" label="Rate" value={input.wetPricePerQ} onChange={(v) => onChangeField('wetPricePerQ', v)} step="10" suffix="₹/qtl" />
          <Field id="wet-karda" label="Karda Cut / 50kg bag" value={input.wetKardaKgPerBag} onChange={(v) => onChangeField('wetKardaKgPerBag', v)} step="0.25" max="5" suffix="kg" />
          <Field id="wet-transport" label="Transport" value={input.wetTransportTotal} onChange={(v) => onChangeField('wetTransportTotal', v)} step="50" suffix="₹" />
          <Field id="wet-palledari" label="Loading / Palledari" value={input.wetPalledariPerQ} onChange={(v) => onChangeField('wetPalledariPerQ', v)} step="5" suffix="₹/qtl" />
        </div>
      </div>

      <div className="p-3.5 rounded-xl border border-ledger-border bg-white space-y-3">
        <h4 className="text-sm font-bold text-ledger-forest">
          {moistureOn ? 'Option B · Dry First & Sell' : 'Option B · Alternate Buyer Offer'}
        </h4>
        <div className="grid grid-cols-2 gap-3">
          <Field id="dry-price" label="Rate" value={input.dryPricePerQ} onChange={(v) => onChangeField('dryPricePerQ', v)} step="10" suffix="₹/qtl" />
          <Field id="dry-karda" label="Karda Cut / 50kg bag" value={input.dryKardaKgPerBag} onChange={(v) => onChangeField('dryKardaKgPerBag', v)} step="0.25" max="5" suffix="kg" />
          {moistureOn && (
            <Field id="drying-cost" label="Drying Cost (Sukhai)" value={input.dryingCostPerQ} onChange={(v) => onChangeField('dryingCostPerQ', v)} step="5" suffix="₹/qtl" />
          )}
          <Field id="dry-transport" label="Transport" value={input.dryTransportTotal} onChange={(v) => onChangeField('dryTransportTotal', v)} step="50" suffix="₹" />
          <Field id="dry-palledari" label="Loading / Palledari" value={input.dryPalledariPerQ} onChange={(v) => onChangeField('dryPalledariPerQ', v)} step="5" suffix="₹/qtl" />
          {moistureOn && (
            <Field id="handling-loss" label="Cleaning Loss" value={input.dryingHandlingLossPct} onChange={(v) => onChangeField('dryingHandlingLossPct', v)} step="0.1" max="5" suffix="%" />
          )}
        </div>
      </div>

      <div className="p-3.5 rounded-xl border border-ledger-border bg-ledger-bg/60">
        <label className="inline-flex items-center gap-2 cursor-pointer text-xs sm:text-sm font-bold text-ledger-ink">
          <input
            type="checkbox"
            checked={Boolean(input.mandiEnabled)}
            onChange={(e) => onChangeField('mandiEnabled', e.target.checked)}
            className="w-4 h-4 accent-ledger-forest rounded"
          />
          Compare 3rd Channel: Regional Mandi / PACS
        </label>

        {input.mandiEnabled && (
          <div className="grid grid-cols-2 gap-3 mt-3 pt-3 border-t border-ledger-border">
            <div className="col-span-2">
              <label className="block text-xs font-semibold mb-1">Mandi / PACS Name</label>
              <input
                type="text"
                value={input.mandiName}
                onChange={(e) => onChangeField('mandiName', e.target.value)}
                className="w-full rounded-lg border border-ledger-border bg-white px-3 py-2 text-sm min-h-[42px]"
              />
            </div>
            <Field id="mandi-price" label="Mandi Rate" value={input.mandiPricePerQ} onChange={(v) => onChangeField('mandiPricePerQ', v)} step="10" suffix="₹/qtl" />
            <Field id="mandi-transport" label="Haulage Tempo" value={input.mandiTransportTotal} onChange={(v) => onChangeField('mandiTransportTotal', v)} step="50" suffix="₹" />
            <Field id="mandi-extra" label="Yard / Receipt Fee" value={input.mandiExtraFeesTotal} onChange={(v) => onChangeField('mandiExtraFeesTotal', v)} step="50" suffix="₹" />
          </div>
        )}
      </div>
    </section>
  );
}
