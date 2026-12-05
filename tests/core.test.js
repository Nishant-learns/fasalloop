import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateDryWeight, evaluateSellingPath, runNamiMandiAnalysis } from '../src/lib/moistureMath.js';
import { evaluateWeatherWindows } from '../src/lib/weather.js';
import { parseJournalOfflineHeuristic } from '../src/lib/offlineHeuristic.js';
import { computeSeasonExpenses } from '../src/lib/fasalStorage.js';
import { getStageDefinitions, getStageById } from '../src/lib/stageDefinitions.js';
import { buildStageTaskSuggestions } from '../src/lib/taskEngine.js';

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

test('crop stages differ between maize and wheat', () => {
  const maize = getStageDefinitions('maize');
  const wheat = getStageDefinitions('wheat');
  assert.equal(maize.length, 8);
  assert.equal(wheat.length, 7);
  assert.ok(wheat.some((s) => s.id === 'crown-root-initiation'));
  assert.ok(!maize.some((s) => s.id === 'crown-root-initiation'));
});

test('buildStageTaskSuggestions reacts to forecast rain and open health cases', () => {
  const stageDef = getStageById('maize', 'vegetative-growth');
  const tasks = buildStageTaskSuggestions({
    field: { name: 'Field 01', district: 'Katihar' },
    season: {
      cropId: 'maize',
      tasks: [],
      healthCases: [{ id: 'HC-004', title: 'Spots', openedDate: '2026-12-01', status: 'Monitoring', followUp: null }],
      events: [],
    },
    stageDef,
    daysSinceSowing: 42,
    weather: {
      locationLabel: 'Katihar',
      current: { temperature_2m: 24, relative_humidity_2m: 82, wind_speed_10m: 8 },
      windows: { rainNext48h: 6.5, maxRainProb48h: 75 },
    },
  });
  assert.ok(tasks.some((t) => t.ruleKey === 'weather-rain-drainage'));
  assert.ok(tasks.some((t) => t.ruleKey === 'followup-HC-004'));
});

test('evaluateWeatherWindows and computeSeasonExpenses work deterministically', () => {
  const rainy = evaluateWeatherWindows(
    { wind_speed_10m: 18, relative_humidity_2m: 86 },
    { precipitation_sum: [8, 4], precipitation_probability_max: [75, 60] }
  );
  assert.equal(rainy.sprayWindow.status, 'CAUTION');
  const parsed = parseJournalOfflineHeuristic('Irrigated field, spent Rs 650');
  assert.equal(parsed.costINR, 650);
  const exp = computeSeasonExpenses({ events: [{ id: '1', date: '2026-11-01', title: 'Seeds', costINR: 3400, expenseCategory: 'Seeds' }] });
  assert.equal(exp.totalINR, 3400);
});
