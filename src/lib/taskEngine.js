import { getStageById } from './stageDefinitions.js';

/**
 * Proactive Task Recommendation Engine.
 * Evaluates actual field memory + stage + live weather + health cases + existing tasks.
 * Every suggestion answers: What to do, Why, Trigger context, Source, and Completion outcome.
 */
export function buildStageTaskSuggestions({
  field,
  season,
  stageDef,
  daysSinceSowing,
  weather,
}) {
  const suggestions = [];
  const existingTitles = new Set(
    (season?.tasks || []).map((t) => `${t.stageId}:${t.ruleKey}`)
  );

  const pushIfNew = (item) => {
    if (!existingTitles.has(`${stageDef.id}:${item.ruleKey}`)) {
      suggestions.push(item);
    }
  };

  // 1. Live Weather Triggered Rule
  if (weather?.windows?.rainNext48h >= 2 || weather?.windows?.maxRainProb48h >= 45) {
    pushIfNew({
      ruleKey: 'weather-rain-drainage',
      stageId: stageDef.id,
      title: stageDef.isHarvestStage
        ? 'Protect Drying Grain Ahead of Forecast Rain'
        : 'Inspect Field Drainage Before Forecast Rainfall',
      priority: 'High',
      dueWindow: 'Next 24 hours',
      why: stageDef.isHarvestStage
        ? 'Rainfall or elevated humidity can re-wet sun-drying grain and trigger heating/fungal spoilage.'
        : 'Rain accumulation in low-lying spots stresses roots and slows canopy growth.',
      triggerContext: `Open-Meteo forecast for ${weather.locationLabel}: up to ${weather.windows.maxRainProb48h}% rain chance (${weather.windows.rainNext48h} mm over 48h).`,
      sourceLabel: 'Weather Rule (Open-Meteo)',
      completionOutcome: 'Logs drainage/tarpaulin check into your Field Timeline.',
    });
  } else if (weather?.current) {
    pushIfNew({
      ruleKey: 'weather-calm-window',
      stageId: stageDef.id,
      title: stageDef.isHarvestStage
        ? 'Utilize Low-Humidity Sun Window for Drying'
        : 'Use Calm Weather Window for Planned Field Work',
      priority: 'Medium',
      dueWindow: 'Today',
      why: 'Low wind and minimal rainfall risk prevent spray washout and support steady field operations.',
      triggerContext: `Open-Meteo live check (${weather.locationLabel}): ${weather.current.temperature_2m}°C, ${weather.current.relative_humidity_2m}% RH, wind ${weather.current.wind_speed_10m} km/h.`,
      sourceLabel: 'Weather Rule (Open-Meteo)',
      completionOutcome: 'Records field operation window verification.',
    });
  }

  // 2. Open Health Case Follow-Up Trigger
  const openCases = (season?.healthCases || []).filter(
    (hc) => !hc.followUp && hc.status !== 'Resolved'
  );
  if (openCases.length > 0) {
    const hc = openCases[0];
    pushIfNew({
      ruleKey: `followup-${hc.id}`,
      stageId: stageDef.id,
      title: `Upload Follow-Up Photo for ${hc.id}`,
      priority: 'High',
      dueWindow: '3-5 days after intervention',
      why: 'Comparing dated photos shows whether symptoms improved, persisted, or worsened after your action.',
      triggerContext: `Health Case ${hc.id} (${hc.title}) opened ${hc.openedDate} has no follow-up photo yet.`,
      sourceLabel: 'Field Health Memory',
      completionOutcome: 'Updates case outcome trend in Crop Health.',
    });
  }

  // 3. Crop-Specific Stage Rules
  if (stageDef.id === 'vegetative-growth' || stageDef.id === 'active-tillering' || stageDef.id === 'tillering-jointing') {
    pushIfNew({
      ruleKey: 'stage-scouting',
      stageId: stageDef.id,
      title: 'Walk Plot & Scout Lower Leaves / Whorls',
      priority: 'Medium',
      dueWindow: 'This week',
      why: 'Spotting early lesions, pests, or nutrient discoloration in vegetative growth prevents wider yield loss.',
      triggerContext: `Confirmed stage is ${stageDef.name} at Day ${daysSinceSowing} after sowing in ${field.name}.`,
      sourceLabel: 'Agronomic Stage Rule',
      completionOutcome: 'Logs field scouting observation in Season History.',
    });
  }

  if (stageDef.id === 'crown-root-initiation') {
    pushIfNew({
      ruleKey: 'wheat-cri-irrigation',
      stageId: stageDef.id,
      title: 'Evaluate First Critical CRI Irrigation Timing',
      priority: 'High',
      dueWindow: 'Days 20–25 after sowing',
      why: 'Crown Root Initiation determines wheat tiller count; timely moisture here strongly impacts yield.',
      triggerContext: `Wheat plot is at Day ${daysSinceSowing} in CRI stage.`,
      sourceLabel: 'Crop-Specific Stage Rule',
      completionOutcome: 'Records irrigation timing & fuel/water expense.',
    });
  }

  if (stageDef.id === 'tasseling-silking' || stageDef.id === 'heading-anthesis') {
    pushIfNew({
      ruleKey: 'flowering-moisture-check',
      stageId: stageDef.id,
      title: 'Verify Sub-Surface Soil Moisture Before Pollination Peak',
      priority: 'High',
      dueWindow: 'Next 48 hours',
      why: 'Moisture deficit during silk/anther emergence directly reduces grain set per cob or earhead.',
      triggerContext: `Stage ${stageDef.name} active on ${season.cropId} (${field.district}).`,
      sourceLabel: 'Agronomic Stage Rule',
      completionOutcome: 'Confirms reproductive moisture readiness in timeline.',
    });
  }

  if (stageDef.isHarvestStage) {
    pushIfNew({
      ruleKey: 'harvest-parchi-audit',
      stageId: stageDef.id,
      title: 'Run NamiMandi Offer & Karda Audit Before Loading',
      priority: 'High',
      dueWindow: 'Before sale agreement',
      why: 'Water shrinkage and hidden per-bag karda deductions can quietly outweigh a higher quoted ₹/qtl rate.',
      triggerContext: `Harvest stage active with ₹${(season?.events || []).reduce((s, e) => s + (Number(e.costINR) || 0), 0).toLocaleString('en-IN')} season spend recorded.`,
      sourceLabel: 'Season Economics Rule',
      completionOutcome: 'Saves verified net proceeds comparison to Season P&L.',
    });
  }

  // Fallback baseline stage check
  const resolvedStage = getStageById(season?.cropId, stageDef.id);
  pushIfNew({
    ruleKey: `checklist-${resolvedStage.id}`,
    stageId: resolvedStage.id,
    title: resolvedStage.checklist[0] || `Confirm ${resolvedStage.name} Field Check`,
    priority: 'Low',
    dueWindow: resolvedStage.typicalWindow || 'During stage',
    why: resolvedStage.objective,
    triggerContext: `Standard checklist for ${resolvedStage.name}.`,
    sourceLabel: 'Stage Checklist Rule',
    completionOutcome: 'Marks stage readiness toward the next growth transition.',
  });

  return suggestions;
}
