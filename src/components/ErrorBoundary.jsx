import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

/**
 * Top-level React error boundary preventing blank screens on unexpected runtime errors.
 */
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || 'Unexpected rendering error.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-ledger-bg text-ledger-ink flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-ledger-border rounded-xl p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2 text-ledger-terracotta font-bold">
              <AlertTriangle className="w-5 h-5" />
              <span>Something went wrong displaying this view</span>
            </div>
            <p className="text-xs text-ledger-muted">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.assign('/')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-ledger-forest text-white text-xs font-bold"
            >
              <RotateCcw className="w-4 h-4" /> Return to Command Centre
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
