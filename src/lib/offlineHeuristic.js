export function parseOfferOfflineHeuristic(text = '', currentCropId = 'maize') {
  const clean = text.toLowerCase();
  const fields = {
    cropId: clean.includes('paddy') || clean.includes('dhan')
      ? 'paddy'
      : clean.includes('wheat') || clean.includes('gehun')
        ? 'wheat'
        : clean.includes('maize') || clean.includes('makka')
          ? 'maize'
          : currentCropId,
    initialWeightQ: null,
    initialMoisture: null,
    targetMoisture: null,
    wetPricePerQ: null,
    wetKardaKgPerBag: null,
    wetTransportTotal: null,
    dryPricePerQ: null,
    dryKardaKgPerBag: null,
    dryingCostPerQ: null,
    dryTransportTotal: null,
    mandiName: null,
    mandiPricePerQ: null,
  };

  const weightMatch = clean.match(/(\d+(?:\.\d+)?)\s*(?:qtl|quintal|kwintal|q\b)/);
  if (weightMatch) fields.initialWeightQ = Number(weightMatch[1]);

  const moistureMatches = [...clean.matchAll(/(\d+(?:\.\d+)?)\s*%\s*(?:moisture|nami)?/g)].map((m) => Number(m[1]));
  if (moistureMatches.length === 1) {
    if (moistureMatches[0] >= 16) fields.initialMoisture = moistureMatches[0];
    else fields.targetMoisture = moistureMatches[0];
  } else if (moistureMatches.length >= 2) {
    fields.initialMoisture = Math.max(...moistureMatches);
    fields.targetMoisture = Math.min(...moistureMatches);
  }

  const priceMatches = [...clean.matchAll(/(?:rs\.?|₹|rate|@)?\s*(\d{4})\s*(?:\/|\s*per\s*)?(?:qtl|quintal|q)?/g)]
    .map((m) => Number(m[1]))
    .filter((n) => n >= 1200 && n <= 4500);

  if (priceMatches.length === 1) fields.dryPricePerQ = priceMatches[0];
  else if (priceMatches.length >= 2) {
    fields.wetPricePerQ = Math.min(...priceMatches);
    fields.dryPricePerQ = Math.max(...priceMatches);
  }

  const kardaMatch = clean.match(/(\d+(?:\.\d+)?)\s*kg\s*(?:karda|kadta|cut)/);
  if (kardaMatch) fields.dryKardaKgPerBag = Number(kardaMatch[1]);

  const transportMatch = clean.match(/(?:tempo|bhada|transport|tractor)\s*(?:rs\.?|₹)?\s*(\d{3,5})/);
  if (transportMatch) fields.dryTransportTotal = Number(transportMatch[1]);

  const dryingMatch = clean.match(/(?:drying|sukhai)\s*(?:rs\.?|₹)?\s*(\d{2,3})/);
  if (dryingMatch) fields.dryingCostPerQ = Number(dryingMatch[1]);

  const hiddenTraps = [];
  if (fields.dryKardaKgPerBag) {
    hiddenTraps.push(
      `Offline check flagged ${fields.dryKardaKgPerBag} kg/bag karda (${((fields.dryKardaKgPerBag / 50) * 100).toFixed(1)}% weight deduction).`
    );
  }

  const missingQuestions = [
    'Confirm exact buyer moisture ceiling and meter calibration.',
    'Confirm who pays tempo transport and loading (palledari).',
  ];

  return {
    source: 'offline-heuristic',
    extractedSummary: 'Parsed locally at 0 Kbps using pattern matching. Queue for Gemini verification when online.',
    fields,
    hiddenTraps,
    missingQuestions,
  };
}

export function buildOfflineDecisionBrief(analysis) {
  const { bestOption, secondOption, netAdvantageVsSecond, shrinkage, breakEvenDryPricePerQ, spoilageRisk, crop } = analysis;
  return {
    source: 'offline-deterministic',
    headlineVerdict: `${bestOption.label} yields ₹${bestOption.netProceeds.toLocaleString('en-IN')} net — ₹${netAdvantageVsSecond.toLocaleString('en-IN')} more than ${secondOption.label}.`,
    whyItWins: [
      shrinkage.dryingNeeded
        ? `Drying from ${analysis.initialMoisture}% to ${analysis.targetMoisture}% removes ${shrinkage.totalWeightLossQ} qtl (${shrinkage.weightLossPct}%) of water and cleaning weight.`
        : `Grain is at or below ${analysis.targetMoisture}% target moisture, avoiding shrinkage.`,
      `Dry buyer must pay at least ₹${breakEvenDryPricePerQ.toLocaleString('en-IN')}/qtl after karda and costs to beat selling wet today.`,
      `Reference: ${crop.mspLabel}.`,
    ],
    buyerNegotiationPoints: [
      'Insist on calibrated digital moisture-meter testing rather than manual hand-feel discounts.',
      'Ask for zero karda weight cut per 50 kg bag if grain meets target moisture.',
      'Confirm weighbridge (dharamkanta) slip and payment timeline before unloading.',
    ],
    storageAndRiskPlan: [
      spoilageRisk.summary,
      'Decision-support estimate only; confirm meter reading and buyer terms before sale.',
    ],
  };
}

export function parseJournalOfflineHeuristic(text = '') {
  const clean = text.toLowerCase();
  const costMatch = clean.match(/(?:rs\.?|₹|spent|cost)\s*(\d{2,6})/) || clean.match(/(\d{2,6})\s*(?:rs|rupees|inr)/);
  const costINR = costMatch ? Number(costMatch[1]) : null;

  let expenseCategory = null;
  if (clean.includes('seed') || clean.includes('beej')) expenseCategory = 'Seeds';
  else if (clean.includes('urea') || clean.includes('dap') || clean.includes('fertil')) expenseCategory = 'Fertiliser';
  else if (clean.includes('irrigat') || clean.includes('water') || clean.includes('diesel') || clean.includes('pump')) expenseCategory = 'Irrigation';
  else if (clean.includes('labour') || clean.includes('weeding')) expenseCategory = 'Labour';
  else if (clean.includes('spray') || clean.includes('pesticide') || clean.includes('fungicide')) expenseCategory = 'Crop Care';
  else if (costINR) expenseCategory = 'Other';

  let eventType = 'activity';
  if (clean.includes('spot') || clean.includes('yellow') || clean.includes('pest') || clean.includes('worm') || clean.includes('blight')) {
    eventType = 'health_observation';
  } else if (clean.includes('harvest') || clean.includes('sold') || clean.includes('yield')) {
    eventType = 'harvest';
  } else if (costINR) {
    eventType = 'expense';
  }

  return {
    source: 'offline-heuristic',
    eventType,
    title: eventType === 'health_observation' ? 'Field Health Note' : expenseCategory ? `${expenseCategory} Activity` : 'Field Update',
    notes: text.trim(),
    costINR,
    expenseCategory,
    suggestedStage: null,
  };
}

export function buildOfflineFieldReply({ question = '', fieldContext = {}, weatherSummary = null } = {}) {
  const q = String(question).toLowerCase();
  const crop = fieldContext.crop || 'your crop';
  const stage = fieldContext.currentStage || 'current stage';
  const days = fieldContext.daysSinceSowing ?? 0;
  const fieldName = fieldContext.fieldName || 'this field';
  const spend = Number(fieldContext.seasonSpendINR || 0);
  const openCases = Array.isArray(fieldContext.openHealthCases) ? fieldContext.openHealthCases : [];
  const pendingTasks = Array.isArray(fieldContext.pendingTasks) ? fieldContext.pendingTasks : [];
  const harvest = fieldContext.harvestSummary || null;

  const memoryUsed = [
    `${fieldName}: ${crop}, Day ${days} (${stage})`,
    weatherSummary
      ? `Weather (${weatherSummary.location}): ${weatherSummary.tempC}°C, ${weatherSummary.humidityPct}% RH — ${weatherSummary.sprayWindow || 'Forecast cached'}`
      : 'Live weather unavailable — using cached stage memory',
  ];

  if (q.includes('spray') || q.includes('rain') || q.includes('weather') || q.includes('wind') || q.includes('dry')) {
    const sprayMsg = weatherSummary?.sprayWindow
      ? `Current spray assessment for ${weatherSummary.location}: ${weatherSummary.sprayWindow}.`
      : 'Live forecast is offline right now; avoid spraying before dark clouds or brisk afternoon wind.';
    const dryMsg = weatherSummary?.dryingWindow
      ? ` Sun-drying check: ${weatherSummary.dryingWindow}.`
      : '';
    return {
      source: 'offline-memory',
      directAnswer: `${sprayMsg}${dryMsg} At Day ${days} in ${stage} for ${crop}, keep drainage channels clear if humidity stays above 75%.`,
      fieldMemoryUsed: memoryUsed,
      actionChecklist: [
        weatherSummary ? `Verify wind stays calm before any foliar spray in ${weatherSummary.location}.` : 'Check local sky and wind speed before mixing any spray.',
        openCases[0] ? `Inspect ${openCases[0]} after humid spells.` : 'Walk lower leaf rows to check for moisture stress.',
      ],
      cautionNote: 'Local field-memory summary shown; reconnect for full Gemini reasoning.',
    };
  }

  if (q.includes('health') || q.includes('spot') || q.includes('lesion') || q.includes('leaf') || q.includes('disease') || q.includes('hc-')) {
    const caseSummary = openCases[0]
      ? `Recorded case ${openCases[0]} is logged in your field memory.`
      : 'No open health case is logged yet for this season.';
    return {
      source: 'offline-memory',
      directAnswer: `${caseSummary} Keep inspecting upper whorl/new leaves every 2–3 days and compare dated photos in Crop Health before deciding on any input.`,
      fieldMemoryUsed: [
        openCases[0] || 'No active health cases recorded',
        ...memoryUsed.slice(0, 1),
      ],
      actionChecklist: [
        'Check 10 neighbouring plants to see if symptoms are spreading upward.',
        'Take a follow-up photo in daylight from the same angle to track trend.',
        'Confirm with local KVK (1800-180-1551) before applying any chemical.',
      ],
      cautionNote: 'Non-diagnostic field-memory guidance; never guess chemical dosages.',
    };
  }

  if (q.includes('cost') || q.includes('spend') || q.includes('money') || q.includes('expense') || q.includes('ledger') || q.includes('katha') || q.includes('profit')) {
    const area = Number(fieldContext.areaKatha || 0);
    const perKatha = area > 0 ? Math.round(spend / area) : null;
    const harvestLine = harvest
      ? ` Best current sale path (${harvest.bestLabel}) estimates ₹${Number(harvest.bestNetINR || 0).toLocaleString('en-IN')} net.`
      : '';
    return {
      source: 'offline-memory',
      directAnswer: `Season spend recorded on ${fieldName} is ₹${spend.toLocaleString('en-IN')}${perKatha ? ` (₹${perKatha.toLocaleString('en-IN')}/Katha across ${area} Katha)` : ''}.${harvestLine}`,
      fieldMemoryUsed: [
        `Recorded season spend: ₹${spend.toLocaleString('en-IN')}`,
        harvest ? `Best harvest path: ${harvest.bestLabel} (₹${Number(harvest.bestNetINR || 0).toLocaleString('en-IN')})` : memoryUsed[0],
      ],
      actionChecklist: [
        'Log every irrigation, fertiliser, or labour entry in Cost Ledger so P&L stays exact.',
        'Audit karda (per-bag cut) and tempo bhada in Harvest & Market before loading.',
      ],
      cautionNote: 'Calculated directly from your saved Cost Ledger and Harvest configuration.',
    };
  }

  if (q.includes('wet') || q.includes('mandi') || q.includes('karda') || q.includes('sell') || q.includes('harvest') || q.includes('moisture') || q.includes('parchi')) {
    const harvestSummary = harvest
      ? `Currently ${harvest.bestLabel} leads at ₹${Number(harvest.bestNetINR || 0).toLocaleString('en-IN')} net (+₹${Number(harvest.advantageINR || 0).toLocaleString('en-IN')} vs next option), with break-even dry rate ₹${harvest.breakEvenDryPricePerQ}/qtl.`
      : 'Open Harvest & Market to compare Option A (wet), Option B (dry), and Regional Mandi/PACS after karda cuts.';
    return {
      source: 'offline-memory',
      directAnswer: `${harvestSummary} Watch for hidden per-bag karda deductions (each 1 kg/50 kg bag is a 2% weight cut).`,
      fieldMemoryUsed: [
        harvest ? `Lot: ${harvest.initialWeightQ} qtl @ ${harvest.initialMoisture}% moisture` : memoryUsed[0],
        `Season spend tracked: ₹${spend.toLocaleString('en-IN')}`,
      ],
      actionChecklist: [
        'Verify grain moisture with a calibrated digital meter before agreeing on cuts.',
        'Confirm zero karda if grain already meets buyer moisture target.',
      ],
      cautionNote: 'Deterministic NamiMandi calculation from your saved lot terms.',
    };
  }

  const nextTaskText = pendingTasks[0] ? ` Top pending task: ${pendingTasks[0]}.` : '';
  return {
    source: 'offline-memory',
    directAnswer: `${fieldName} is at Day ${days} in ${stage} for ${crop}, with ₹${spend.toLocaleString('en-IN')} logged this season.${nextTaskText}`,
    fieldMemoryUsed: memoryUsed,
    actionChecklist: [
      pendingTasks[0] || `Complete the inspection checklist for ${stage}.`,
      openCases[0] ? `Monitor ${openCases[0]} with a follow-up photo.` : 'Log any field irrigation, fertiliser, or scouting notes in your timeline.',
    ],
    cautionNote: 'Offline field-memory summary shown; reconnect for full Gemini reasoning.',
  };
}

