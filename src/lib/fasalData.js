import { SCENARIO_PRESETS } from './crops.js';
import { getStageDefinitions } from './stageDefinitions.js';

export const EXPENSE_CATEGORIES = [
  'Seeds',
  'Fertiliser',
  'Irrigation',
  'Labour',
  'Crop Care',
  'Transport',
  'Other',
];

export function generateSampleLeafPhoto(variant = 'initial') {
  if (typeof document === 'undefined') return '';
  const canvas = document.createElement('canvas');
  canvas.width = 480;
  canvas.height = 300;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#384632';
  ctx.fillRect(0, 0, 480, 300);

  ctx.fillStyle = variant === 'initial' ? '#618C3A' : '#4C8A38';
  ctx.beginPath();
  ctx.moveTo(30, 240);
  ctx.quadraticCurveTo(220, 40, 455, 85);
  ctx.quadraticCurveTo(280, 220, 30, 240);
  ctx.fill();

  ctx.strokeStyle = '#DCE8B8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(35, 236);
  ctx.quadraticCurveTo(235, 130, 448, 88);
  ctx.stroke();

  const spots =
    variant === 'initial'
      ? [
          [165, 155, 16, 8, '#8E622B'],
          [215, 135, 20, 9, '#7A4E21'],
          [260, 125, 18, 8, '#9C6F32'],
          [305, 112, 15, 7, '#7A4E21'],
          [190, 175, 14, 6, '#B08A3A'],
        ]
      : [
          [170, 155, 10, 5, '#8A7B56'],
          [220, 136, 11, 5, '#8A7B56'],
          [265, 126, 9, 4, '#998B6A'],
        ];

  for (const [x, y, rx, ry, color] of spots) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, -0.35, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = 'rgba(20, 51, 37, 0.88)';
  ctx.fillRect(12, 12, 295, 28);
  ctx.fillStyle = '#F7F5EE';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText(
    variant === 'initial'
      ? 'DEMO SAMPLE · Day 38 Initial Leaf Observation'
      : 'DEMO SAMPLE · Day 42 Follow-Up Observation',
    20,
    30
  );

  return canvas.toDataURL('image/jpeg', 0.82);
}

export function daysBetweenDates(startIso, endIso = new Date().toISOString().slice(0, 10)) {
  const start = new Date(startIso);
  const end = new Date(endIso);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 0;
  return Math.max(0, Math.round((end - start) / (1000 * 60 * 60 * 24)));
}

export function createDemoFields() {
  const today = new Date();
  const daysAgoIso = (days) => {
    const d = new Date(today);
    d.setDate(d.getDate() - days);
    return d.toISOString().slice(0, 10);
  };

  const initialLeaf = generateSampleLeafPhoto('initial');
  const followUpLeaf = generateSampleLeafPhoto('followup');
  const maizeStages = getStageDefinitions('maize');

  return [
    {
      id: 'field-01',
      name: 'Field 01 — East Bund Plot (Demo)',
      district: 'Katihar',
      areaKatha: 15,
      isDemo: true,
      seasons: [
        {
          id: 'season-01',
          label: 'Maize · 2026–27 Season',
          cropId: 'maize',
          variety: 'Yellow Hybrid (Demo)',
          sowingDate: daysAgoIso(42),
          confirmedStageId: 'vegetative-growth',
          stageVisits: {
            'land-preparation': { enteredAt: daysAgoIso(46), completedChecks: maizeStages[0].checklist },
            'seed-and-sowing': { enteredAt: daysAgoIso(42), completedChecks: maizeStages[1].checklist },
            'germination-establishment': { enteredAt: daysAgoIso(30), completedChecks: maizeStages[2].checklist },
            'vegetative-growth': { enteredAt: daysAgoIso(24), completedChecks: ['Verify drainage after humid/rainy spells'] },
          },
          tasks: [
            {
              id: 'task-demo-1',
              ruleKey: 'demo-drainage',
              stageId: 'vegetative-growth',
              title: 'Inspect East Corner Drainage Channel',
              priority: 'High',
              dueWindow: 'Within 48 hours',
              status: 'open',
              why: 'East corner held moisture before Health Case HC-004 appeared on lower leaves.',
              triggerContext: 'Field history + stage monitoring in Vegetative Growth.',
              sourceLabel: 'Field History Rule',
              completionOutcome: 'Records drainage inspection in timeline.',
            },
            {
              id: 'task-demo-2',
              ruleKey: 'demo-topdress',
              stageId: 'vegetative-growth',
              title: 'First Irrigation & Urea Top-Dress',
              priority: 'Medium',
              dueWindow: 'Day 25',
              status: 'completed',
              completedAt: daysAgoIso(17),
              why: 'Vegetative canopy expansion requires balanced moisture and nitrogen.',
              triggerContext: 'Agronomic Vegetative schedule.',
              sourceLabel: 'Farmer Logged',
              completionOutcome: 'Recorded ₹1,650 expense in Cost Ledger.',
            },
          ],
          events: [
            {
              id: 'evt-1',
              date: daysAgoIso(42),
              stageId: 'seed-and-sowing',
              type: 'sowing',
              title: 'Sowing & Basal Seed Input',
              notes: 'Sown hybrid yellow maize across 15 katha plot with basal DAP.',
              costINR: 3400,
              expenseCategory: 'Seeds',
              imageDataUrl: '',
            },
            {
              id: 'evt-2',
              date: daysAgoIso(30),
              stageId: 'germination-establishment',
              type: 'activity',
              title: 'Uniform Emergence Confirmed',
              notes: 'Good germination across rows; light hand weeding completed.',
              costINR: 900,
              expenseCategory: 'Labour',
              imageDataUrl: '',
            },
            {
              id: 'evt-3',
              date: daysAgoIso(17),
              stageId: 'vegetative-growth',
              type: 'expense',
              title: 'First Irrigation & Urea Top-Dress',
              notes: 'Diesel pump irrigation (4 hours) and top-dressed urea.',
              costINR: 1650,
              expenseCategory: 'Irrigation',
              imageDataUrl: '',
            },
            {
              id: 'evt-4',
              date: daysAgoIso(4),
              stageId: 'vegetative-growth',
              type: 'health_observation',
              title: 'Health Case HC-004 Opened',
              notes: 'Noticed tan-brown oval lesions on lower leaves in east corner after humid spell.',
              costINR: 0,
              expenseCategory: null,
              imageDataUrl: initialLeaf,
            },
            {
              id: 'evt-5',
              date: daysAgoIso(3),
              stageId: 'vegetative-growth',
              type: 'expense',
              title: 'HC-004 Field Intervention',
              notes: 'Cleared standing water, pruned spotted lower leaves, and followed KVK foliar advice.',
              costINR: 650,
              expenseCategory: 'Crop Care',
              imageDataUrl: '',
            },
            {
              id: 'evt-6',
              date: daysAgoIso(0),
              stageId: 'vegetative-growth',
              type: 'health_observation',
              title: 'HC-004 Follow-Up Photo',
              notes: 'Newer upper leaves appear clean; older spots dried out.',
              costINR: 0,
              expenseCategory: null,
              imageDataUrl: followUpLeaf,
            },
          ],
          healthCases: [
            {
              id: 'HC-004',
              stageId: 'vegetative-growth',
              title: 'Lower Leaf Oval Lesions (East Corner)',
              status: 'Improved (Visual)',
              openedDate: daysAgoIso(4),
              initialObservation: {
                date: daysAgoIso(4),
                notes: 'Tan-brown oval spots appearing on 3 lower leaves after humid nights.',
                images: initialLeaf ? [initialLeaf] : [],
                aiAssessment: {
                  summary: 'Submitted photo shows elongated tan-brown spots along leaf veins typical of foliar stress or early leaf spot.',
                  visibleEvidence: ['Elliptical tan-brown lesions along lower leaf blade', 'Upper canopy green'],
                  possibleExplanations: ['Fungal leaf spot favored by humidity', 'Localized drainage stress on older leaves'],
                  followUpQuestions: ['Are spots spreading upward to new whorl leaves?', 'Did east corner hold standing rainwater?'],
                  safeNextStep: 'Inspect 10 neighbouring plants and confirm with local KVK before spraying.',
                },
              },
              intervention: {
                date: daysAgoIso(3),
                actionTaken: 'Cleared standing water in east corner, pruned spotted lower leaves, and followed KVK advice.',
                costINR: 650,
              },
              followUp: {
                date: daysAgoIso(0),
                notes: 'New leaves in whorl look healthy; older spots stopped expanding.',
                imageDataUrl: followUpLeaf,
                visualComparison: {
                  trend: 'improved',
                  comparisonSummary: 'Follow-up image shows fewer active lesions and cleaner leaf tissue than Day 38. (Visual comparison only; not proof of causation.)',
                  visibleChanges: ['Lesion edges appear dry rather than expanding', 'Surrounding leaf blade looks uniform'],
                  nextQuestions: ['Do upper whorl leaves remain clean over the next 5 days?'],
                },
              },
            },
          ],
          harvestConfig: {
            moistureEnabled: true,
            ...SCENARIO_PRESETS[0].input,
          },
        },
      ],
    },
  ];
}
