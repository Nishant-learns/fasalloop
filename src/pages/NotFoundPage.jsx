import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';

/**
 * Accessible 404 fallback page for unknown routes.
 */
export default function NotFoundPage() {
  return (
    <section className="bg-ledger-surface border border-ledger-border rounded-xl p-8 text-center max-w-lg mx-auto my-8 space-y-4 shadow-sm">
      <div className="w-12 h-12 rounded-full bg-ledger-goldBg text-ledger-forest flex items-center justify-center mx-auto">
        <Compass className="w-6 h-6" />
      </div>
      <h1 className="text-xl font-extrabold text-ledger-ink">Page Not Found</h1>
      <p className="text-sm text-ledger-muted">
        The field or stage link you opened does not match an active workspace route.
      </p>
      <Link
        to="/"
        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-ledger-forest text-white text-xs font-bold"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Command Centre
      </Link>
    </section>
  );
}
