import React, { useState } from 'react';
import { Plus, Receipt } from 'lucide-react';
import { EXPENSE_CATEGORIES } from '../lib/fasalData.js';

export default function LedgerPage({ field, season, seasonExpenses, onAddExpense }) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Fertiliser');
  const [costINR, setCostINR] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));

  const costPerKatha = field.areaKatha > 0 ? Math.round(seasonExpenses.totalINR / field.areaKatha) : 0;

  const handleSubmit = (e) => {
    e.preventDefault();
    const num = Number(costINR);
    if (!title.trim() || !num || num <= 0) return;
    onAddExpense({
      date,
      stageId: season.confirmedStageId,
      type: 'expense',
      title: title.trim(),
      notes: `Logged in Cost Ledger (${category}).`,
      costINR: num,
      expenseCategory: category,
      imageDataUrl: '',
    });
    setTitle('');
    setCostINR('');
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg sm:text-xl font-extrabold text-ledger-ink">
          Farm Activity &amp; Season Cost Ledger ({season.label})
        </h1>
        <p className="text-xs sm:text-sm text-ledger-muted">
          Track seeds, labour, irrigation, fertiliser, and health interventions. Totals flow straight into Harvest &amp; Market P&amp;L.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-5 space-y-4">
          <section className="bg-ledger-surface border border-ledger-border rounded-xl p-4 sm:p-5 shadow-sm space-y-3">
            <h2 className="text-base font-bold text-ledger-ink flex items-center gap-2">
              <Receipt className="w-5 h-5 text-ledger-forest" /> Add Field Expense
            </h2>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Description</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., 2 bags Urea + labour"
                  className="w-full rounded-lg border border-ledger-border bg-white px-3 py-2 text-sm min-h-[42px]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-lg border border-ledger-border bg-white px-3 py-2 text-sm min-h-[42px]"
                  >
                    {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Amount (₹)</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={costINR}
                    onChange={(e) => setCostINR(e.target.value)}
                    placeholder="650"
                    className="w-full rounded-lg border border-ledger-border bg-white px-3 py-2 text-sm font-mono min-h-[42px]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Date</label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full rounded-lg border border-ledger-border bg-white px-3 py-2 text-sm min-h-[42px]"
                />
              </div>
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-ledger-forest text-white text-sm font-semibold min-h-[44px]"
              >
                <Plus className="w-4 h-4" /> Save Expense
              </button>
            </form>
          </section>

          <section className="bg-ledger-surface border border-ledger-border rounded-xl p-4 shadow-sm space-y-2 text-xs">
            <h2 className="text-sm font-bold">Category Breakdown</h2>
            {Object.entries(seasonExpenses.byCategory).map(([cat, amt]) => (
              <div key={cat} className="flex justify-between py-1 border-b border-ledger-border/60">
                <span className="text-ledger-muted">{cat}</span>
                <span className="font-mono font-bold tabular-nums">₹{amt.toLocaleString('en-IN')}</span>
              </div>
            ))}
            <div className="flex justify-between pt-2 text-sm font-extrabold text-ledger-forest">
              <span>Season Total ({field.areaKatha} Katha)</span>
              <span className="font-mono tabular-nums">₹{seasonExpenses.totalINR.toLocaleString('en-IN')}</span>
            </div>
            <p className="text-[11px] text-ledger-muted">Average: ₹{costPerKatha.toLocaleString('en-IN')}/Katha</p>
          </section>
        </div>

        <section className="lg:col-span-7 bg-ledger-surface border border-ledger-border rounded-xl p-4 sm:p-5 shadow-sm">
          <h2 className="text-base font-bold mb-3">Recorded Expenses</h2>
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Recorded expenses table">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-ledger-border text-ledger-muted text-xs">
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Activity / Item</th>
                  <th className="py-2 pr-3">Category</th>
                  <th className="py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ledger-border/60 tabular-nums">
                {seasonExpenses.items.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2.5 pr-3 font-mono text-xs text-ledger-muted whitespace-nowrap">{item.date}</td>
                    <td className="py-2.5 pr-3 font-medium">{item.title}</td>
                    <td className="py-2.5 pr-3 text-xs text-ledger-muted">{item.category}</td>
                    <td className="py-2.5 text-right font-mono font-bold whitespace-nowrap">₹{item.costINR.toLocaleString('en-IN')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
