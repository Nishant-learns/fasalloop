import React from 'react';
import HealthCasesPanel from '../components/HealthCasesPanel.jsx';

export default function HealthPage(props) {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg sm:text-xl font-extrabold text-ledger-ink">
          Crop Health Cases — Observation → Intervention → Visual Outcome
        </h1>
        <p className="text-xs sm:text-sm text-ledger-muted">
          Track field incidents longitudinally across dated photographs and recorded actions.
        </p>
      </div>
      <HealthCasesPanel {...props} />
    </div>
  );
}
