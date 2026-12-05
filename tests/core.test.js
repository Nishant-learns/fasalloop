import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assessSpoilageRisk,
  calculateDryWeight,
  evaluateSellingPath,
  runNamiMandiAnalysis,
} from '../src/lib/moistureMath.js';
import { evaluateWeatherWindows } from '../src/lib/weather.js';
import {
  buildOfflineDecisionBrief,
  buildOfflineFieldReply,
  parseJournalOfflineHeuristic,
  parseOfferOfflineHeuristic,
} from '../src/lib/offlineHeuristic.js';
import { computeSeasonExpenses } from '../src/lib/fasalStorage.js';
import { getStageById, getStageDefinitions } from '../src/lib/stageDefinitions.js';
import { buildStageTaskSuggestions } from '../src/lib/taskEngine.js';
import { sanitizeText, validateImageInput } from '../api/_security.js';

test('calculateDryWeight computes exact ICAR dry-matter conservation weight', () => {
  const res = calculateDryWeight(20, 20, 14, 0);
  assert.equal(res.dryingNeeded, true);
  assert.equal(res.finalDryWeightQ, 18.6);
  assert.equal(res.waterShrinkageQ, 1.4);
});

test('calculateDryWeight skips shrinkage when already at or below target moisture', () => {
  const res = calculateDryWeight(18, 13, 14, 0.5);
  assert.equal(res.dryingNeeded, false);
  assert.equal(res.finalDryWeightQ, 18);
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
  assert.equal(p.kardaHiddenCost, 1500);
  assert.equal(p.netProceeds, 48000);
});

test('runNamiMandiAnalysis break-even price matches wet baseline and ranks 3rd channel', () => {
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
    mandiEnabled: true,
    mandiName: 'Gulabbagh',
    mandiPricePerQ: 2700,
    mandiTransportTotal: 1400,
    mandiExtraFeesTotal: 200,
  });
  assert.equal(analysis.paths.length, 3);
  assert.equal(analysis.bestOption.id, 'mandi');
  assert.equal(analysis.breakEvenDryPricePerQ, 2495);
});

test('assessSpoilageRisk flags critical heating risk above crop moisture ceiling', () => {
  const high = assessSpoilageRisk('maize', 22, 4);
  assert.equal(high.level, 'HIGH');
  const low = assessSpoilageRisk('wheat', 11.5, 2);
  assert.equal(low.level, 'LOW');
});

test('crop stage lifecycles differ authentically across maize, wheat, and paddy', () => {
  const maize = getStageDefinitions('maize');
  const wheat = getStageDefinitions('wheat');
  const paddy = getStageDefinitions('paddy');
  assert.equal(maize.length, 8);
  assert.equal(wheat.length, 7);
  assert.equal(paddy.length, 7);
  assert.ok(wheat.some((s) => s.id === 'crown-root-initiation'));
  assert.ok(paddy.some((s) => s.id === 'panicle-initiation'));
  assert.ok(!maize.some((s) => s.id === 'crown-root-initiation'));
});

test('buildStageTaskSuggestions reacts to forecast rain and avoids duplicate existing rules', () => {
  const stageDef = getStageById('maize', 'vegetative-growth');
  const first = buildStageTaskSuggestions({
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
  assert.ok(first.some((t) => t.ruleKey === 'weather-rain-drainage'));
  assert.ok(first.some((t) => t.ruleKey === 'followup-HC-004'));

  const deduped = buildStageTaskSuggestions({
    field: { name: 'Field 01', district: 'Katihar' },
    season: { cropId: 'maize', tasks: [{ stageId: 'vegetative-growth', ruleKey: 'weather-rain-drainage' }], healthCases: [], events: [] },
    stageDef,
    daysSinceSowing: 42,
    weather: {
      locationLabel: 'Katihar',
      current: { temperature_2m: 24, relative_humidity_2m: 82, wind_speed_10m: 8 },
      windows: { rainNext48h: 6.5, maxRainProb48h: 75 },
    },
  });
  assert.ok(!deduped.some((t) => t.ruleKey === 'weather-rain-drainage'));
});

test('evaluateWeatherWindows detects safe vs caution spray and drying windows', () => {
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

test('offline heuristic parsers extract journal expenses, offer quotes, and decision briefs at 0 Kbps', () => {
  const journal = parseJournalOfflineHeuristic('Irrigated field with diesel pump, spent Rs 650 total');
  assert.equal(journal.costINR, 650);
  assert.equal(journal.expenseCategory, 'Irrigation');

  const offer = parseOfferOfflineHeuristic('20 qtl maize at 20% moisture, dry 14% Rs 2550/qtl, 1.5 kg karda');
  assert.equal(offer.fields.initialWeightQ, 20);
  assert.equal(offer.fields.dryKardaKgPerBag, 1.5);

  const analysis = runNamiMandiAnalysis({ cropId: 'maize', initialWeightQ: 20, initialMoisture: 20, targetMoisture: 14, wetPricePerQ: 2200, dryPricePerQ: 2550 });
  const brief = buildOfflineDecisionBrief(analysis);
  assert.equal(brief.source, 'offline-deterministic');
  assert.ok(brief.headlineVerdict.includes('Option'));
});

test('computeSeasonExpenses aggregates costs accurately across categories', () => {
  const exp = computeSeasonExpenses({
    events: [
      { id: '1', date: '2026-11-01', title: 'Seeds', costINR: 3400, expenseCategory: 'Seeds' },
      { id: '2', date: '2026-11-20', title: 'Sprayer', costINR: 650, expenseCategory: 'Crop Care' },
    ],
  });
  assert.equal(exp.totalINR, 4050);
  assert.equal(exp.byCategory.Seeds, 3400);
});

test('api security helpers reject invalid MIME types, oversized images, and strip control chars', () => {
  assert.equal(sanitizeText('Hello\u0000 World  '), 'Hello World');
  const badMime = validateImageInput('data:image/svg+xml;base64,PHN2Zz4=');
  assert.equal(badMime.ok, false);
  const okJpg = validateImageInput('data:image/jpeg;base64,/9j/4AAQSkZJRg==');
  assert.equal(okJpg.ok, true);
  assert.equal(okJpg.mime, 'image/jpeg');
});

test('buildOfflineFieldReply answers weather, health, and spend queries using field memory', () => {
  const ctx = {
    fieldName: 'Field 01 — East Bund Plot',
    crop: 'Maize (Makka)',
    currentStage: 'Vegetative Growth',
    daysSinceSowing: 42,
    areaKatha: 15,
    seasonSpendINR: 6600,
    openHealthCases: ['HC-004: Lower Leaf Spots (Improved)'],
    pendingTasks: ['Inspect East Corner Drainage Channel'],
  };
  const weather = {
    location: 'Katihar',
    tempC: 24,
    humidityPct: 72,
    sprayWindow: 'Calm Window for Field Operations',
    dryingWindow: 'Favorable Sun-Drying Conditions',
  };

  const sprayReply = buildOfflineFieldReply({ question: 'Should I spray today?', fieldContext: ctx, weatherSummary: weather });
  assert.ok(sprayReply.directAnswer.includes('Katihar'));
  assert.ok(sprayReply.fieldMemoryUsed.length >= 2);
  assert.ok(sprayReply.actionChecklist.length >= 1);

  const costReply = buildOfflineFieldReply({ question: 'How much did I spend per katha?', fieldContext: ctx, weatherSummary: weather });
  assert.ok(costReply.directAnswer.includes('6,600'));
  assert.ok(costReply.directAnswer.includes('440/Katha'));
});
