import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateDryWeight, evaluateSellingPath, runNamiMandiAnalysis } from '../src/lib/moistureMath.js';
import { evaluateWeatherWindows } from '../src/lib/weather.js';
import { parseJournalOfflineHeuristic } from '../src/lib/offlineHeuristic.js';
import { computeSeasonExpenses } from '../src/lib/fasalStorage.js';

test('calculateDryWeight computes exact dry-matter conservation weight', () => {
  const res = calculateDryWeight(20, 20, 14, 0);
  assert.equal(res.dryingNeeded, true);
  assert.equal(res.finalDryWeightQ, 18.6);
  assert.equal(res.waterShrinkageQ, 1.4);
});

test('evaluateSellingPath applies karda per 50kg bag deduction cleanly', () => {
  const p = evaluateSellingPath({
    id: 'dry',
    label: 'Dry',
    rawWeightQ: 20,
    initialWeightQ: 20,
    pricePerQ: 2500,
    kardaKgPerBag: 1.5,
    transportTotal: 500,
  });
  assert.equal(p.payableWeightQ, 19.4);
  assert.equal(p.netProceeds, 48000);
});

test('runNamiMandiAnalysis break-even price matches wet baseline', () => {
  const analysis = runNamiMandiAnalysis({
    cropId: 'maize',
    initialWeightQ: 20,
    initialMoisture: 20,
    targetMoisture: 14,
    dryingHandlingLossPct: 0,
    wetPricePerQ: 2300,
    wetTransportTotal: 800,
    dryPricePerQ: 2550,
    dryingCostPerQ: 20,
    dryTransportTotal: 800,
    mandiEnabled: false,
  });
  assert.equal(analysis.bestOption.id, 'dry');
  assert.equal(analysis.breakEvenDryPricePerQ, 2495);
});

test('evaluateWeatherWindows flags rain risk accurately', () => {
  const calm = evaluateWeatherWindows(
    { wind_speed_10m: 6, relative_humidity_2m: 55 },
    { precipitation_sum: [0, 0], precipitation_probability_max: [10, 15] }
  );
  assert.equal(calm.sprayWindow.status, 'GOOD');
  assert.equal(calm.dryingWindow.status, 'GOOD');

  const rainy = evaluateWeatherWindows(
    { wind_speed_10m: 18, relative_humidity_2m: 86 },
    { precipitation_sum: [8, 4], precipitation_probability_max: [75, 60] }
  );
  assert.equal(rainy.sprayWindow.status, 'CAUTION');
  assert.equal(rainy.dryingWindow.status, 'CAUTION');
});

test('parseJournalOfflineHeuristic extracts expense amount and category at 0 Kbps', () => {
  const parsed = parseJournalOfflineHeuristic('Irrigated field with diesel pump, spent Rs 650 total');
  assert.equal(parsed.costINR, 650);
  assert.equal(parsed.expenseCategory, 'Irrigation');
});

test('computeSeasonExpenses sums event costs by category', () => {
  const res = computeSeasonExpenses({
    events: [
      { id: '1', date: '2026-11-01', title: 'Seeds', expenseCategory: 'Seeds', costINR: 3000 },
      { id: '2', date: '2026-11-20', title: 'Intervention', expenseCategory: 'Crop Care', costINR: 650 },
    ],
  });
  assert.equal(res.totalINR, 3650);
  assert.equal(res.byCategory.Seeds, 3000);
});
