export const CROP_STAGES = [
  'Germination',
  'Vegetative',
  'Tasseling / Flowering',
  'Grain Fill',
  'Harvest Ready',
];

export const STAGE_PLAYBOOKS = {
  Germination: {
    typicalWindow: 'Days 0–14',
    summary: 'Seedling emergence, stand uniformity, and root establishment.',
    watchPoints: [
      'Check row emergence uniformity—note patchy gaps caused by birds, soil crusting, or waterlogging.',
      'Ensure excess rainwater drains within 24 hours so young roots do not suffocate.',
      'Record seed lot name and sowing cost in the ledger while receipts are handy.',
    ],
    sampleQuestions: [
      'My field has patchy emergence after light rain—what should I check first?',
      'When is the safest time for early weeding in my plot?',
    ],
  },
  Vegetative: {
    typicalWindow: 'Days 15–45',
    summary: 'Rapid leaf canopy expansion, stem thickening, and nutrient uptake.',
    watchPoints: [
      'Inspect leaf whorls early morning for pinhole feeding, tattered edges, or lower-leaf lesions.',
      'Avoid standing water near stems during humid spells to reduce lower-leaf fungal spread.',
      'Log irrigation hours, diesel/electric expense, and top-dressing dates accurately.',
    ],
    sampleQuestions: [
      'Given my crop age and today’s weather, should I irrigate or wait?',
      'Lower leaves have brown spots after humidity—how should I monitor spread?',
    ],
  },
  'Tasseling / Flowering': {
    typicalWindow: 'Days 46–68',
    summary: 'Pollination and cob/panicle initiation — highest sensitivity to moisture stress.',
    watchPoints: [
      'Moisture stress during flowering directly reduces grain count per cob or earhead.',
      'Check silk/tassel emergence uniformity across sunny and shaded field corners.',
      'Observe wind forecasts before scheduling any foliar operation.',
    ],
    sampleQuestions: [
      'Is today’s weather safe for pollination and moisture retention in my field?',
      'What warning signs matter most during flowering?',
    ],
  },
  'Grain Fill': {
    typicalWindow: 'Days 69–95',
    summary: 'Kernel/grain plumping, dry-matter accumulation, and early maturity checks.',
    watchPoints: [
      'Watch for lodging (stalk bending) after strong winds and inspect husks for ear rot or birds.',
      'Start tracking local buyer rates and PACS procurement openings 2 weeks before harvest.',
      'Prepare clean tarpaulins or drying floor space ahead of harvest week.',
    ],
    sampleQuestions: [
      'How do I tell if my crop is moving from milk stage to physiological maturity?',
      'What expenses should I budget between grain fill and harvest sale?',
    ],
  },
  'Harvest Ready': {
    typicalWindow: 'Days 95+',
    summary: 'Harvest timing, safe drying, karda audit, and channel comparison.',
    watchPoints: [
      'Avoid piling freshly harvested high-moisture grain inside sealed bags for >24–48 hours.',
      'Request an exact moisture-meter reading and weighbridge (dharamkanta) slip.',
      'Use NamiMandi Economics to verify if drying beats wet offers after water-weight shrinkage.',
    ],
    sampleQuestions: [
      'With my current weather and season expenses, should I sell wet or dry first?',
      'What hidden deductions should I watch out for on a trader parchi?',
    ],
  },
};
