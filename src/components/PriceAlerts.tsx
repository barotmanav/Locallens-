

import React, { useState, useEffect } from 'react';
import { api } from '../api/client';
import type { CityInfo, PriceAlert } from '../types/locallens';

interface PriceAlertsProps {
  city: CityInfo;
  initialCategory?: string;
  onSelectAlert: (alert: PriceAlert) => void;
}

const CATEGORIES = ['All', 'Auto', 'Station', 'Vegetables', 'Kirana', 'Bus'];

const PriceAlerts: React.FC<PriceAlertsProps> = ({
  city,
  initialCategory = 'All',
  onSelectAlert,
}) => {
  const [activeCategory, setActiveCategory] = useState(initialCategory);
  const [alerts, setAlerts] = useState<PriceAlert[]>([]);
  const [loading, setLoading] = useState(true);

  // Form state
  const [routeOrItem, setRouteOrItem] = useState('');
  const [formCategory, setFormCategory] = useState('Auto');
  const [quotedAmount, setQuotedAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitMessage, setSubmitMessage] = useState('');

  useEffect(() => {
    setActiveCategory(initialCategory);
  }, [initialCategory]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api.getAlerts(activeCategory).then((data) => {
      if (!cancelled) {
        setAlerts(data);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activeCategory]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountNum = Number(quotedAmount);
    if (!routeOrItem.trim() || !amountNum || amountNum <= 0) return;

    setSubmitting(true);
    setSubmitMessage('');
    try {
      const created = await api.createAlert({
        city_id: city.id,
        category: formCategory,
        route_or_item: routeOrItem.trim(),
        quoted_amount: amountNum,
        notes: notes.trim(),
      });
      setAlerts((prev) => [created, ...prev]);
      setRouteOrItem('');
      setQuotedAmount('');
      setNotes('');
      setSubmitMessage('Observation submitted for community & tariff verification.');
    } finally {
      setSubmitting(false);
    }
  };

  const statusBadgeStyle = (status: string) => {
    if (status === 'Verified') {
      return 'bg-light-surface-variant text-light-primary border-light-primary';
    }
    if (status === 'Under Review') {
      return 'bg-light-error-container text-light-on-error-container border-light-tertiary';
    }
    return 'bg-light-surface-container-low text-ink-dark border-light-outline';
  };

  return (
    <div className="flex-1 flex flex-col gap-gutter-md">
      {/* Header + Category Filter Pills */}
      <div className="flex flex-col gap-gutter-sm">
        <div className="flex items-center gap-gutter-sm">
          <span className="inline-flex items-center justify-center w-9 h-9 rounded-DEFAULT bg-light-tertiary text-light-on-tertiary border border-ink-dark">
            <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
              campaign
            </span>
          </span>
          <div>
            <h1 className="font-headline text-headline-md text-light-on-surface">Price Alerts</h1>
            <span className="font-label text-label-sm text-light-tertiary">
              Locally Reported Observations · {city.name}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-xs" role="tablist" aria-label="Category filters">
          {CATEGORIES.map((cat) => {
            const active = activeCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-sm border transition-colors cursor-pointer ${active
                    ? 'bg-light-primary text-light-on-primary border-ink-dark'
                    : 'bg-light-surface-container-lowest text-ink-dark border-light-outline-variant hover:bg-light-surface-container-high'
                  }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 grid grid-cols-1 md:grid-cols-12 gap-gutter-md items-start">
        {/* Report Unusual Quote Form */}
        <section aria-label="Report unusual quote" className="md:col-span-5">
          <article className="rounded-md bg-brand-sandstone text-ink-dark border-2 border-ink-dark p-gutter-md shadow-md flex flex-col gap-gutter-sm">
            <h2 className="font-title text-title-md text-ink-dark">Report Unusual Quote</h2>
            <p className="font-body text-body-md text-ink-dark">
              Share an observed fare or item quote without naming individuals.
            </p>

            <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-sm">
              <div>
                <label htmlFor="obs-cat" className="block font-label text-label-sm text-ink-dark mb-gutter-xs">
                  Category
                </label>
                <select
                  id="obs-cat"
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value)}
                  className="w-full rounded-DEFAULT bg-light-surface-container-lowest border border-ink-dark px-gutter-md py-gutter-sm font-body text-body-md text-ink-dark"
                >
                  {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="obs-route" className="block font-label text-label-sm text-ink-dark mb-gutter-xs">
                  Route or Item
                </label>
                <input
                  id="obs-route"
                  type="text"
                  required
                  value={routeOrItem}
                  onChange={(e) => setRouteOrItem(e.target.value)}
                  placeholder="e.g., Pune Station → Shivajinagar"
                  className="w-full rounded-DEFAULT bg-light-surface-container-lowest border border-ink-dark px-gutter-md py-gutter-sm font-body text-body-md text-ink-dark"
                />
              </div>

              <div>
                <label htmlFor="obs-amount" className="block font-label text-label-sm text-ink-dark mb-gutter-xs">
                  Quoted ₹ Amount
                </label>
                <input
                  id="obs-amount"
                  type="number"
                  required
                  min={1}
                  value={quotedAmount}
                  onChange={(e) => setQuotedAmount(e.target.value)}
                  placeholder="e.g., 280"
                  className="w-full rounded-DEFAULT bg-light-surface-container-lowest border border-ink-dark px-gutter-md py-gutter-sm font-mono text-mono-md text-ink-dark"
                />
              </div>

              <div>
                <label htmlFor="obs-note" className="block font-label text-label-sm text-ink-dark mb-gutter-xs">
                  Optional Note
                </label>
                <input
                  id="obs-note"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g., Meter refused during evening rush"
                  className="w-full rounded-DEFAULT bg-light-surface-container-lowest border border-ink-dark px-gutter-md py-gutter-sm font-body text-body-md text-ink-dark"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded-full bg-light-primary text-light-on-primary font-label text-label-lg border-2 border-ink-dark hover:bg-light-primary-container active:scale-95 transition-transform cursor-pointer disabled:opacity-60"
              >
                <span>{submitting ? 'Submitting…' : 'Submit Observation'}</span>
              </button>

              {submitMessage && (
                <p className="font-label text-label-sm text-light-primary">{submitMessage}</p>
              )}
            </form>
          </article>
        </section>

        {/* Alert Feed Cards */}
        <section aria-label="Unusual quote feed" className="md:col-span-7 flex flex-col gap-gutter-sm">
          {loading ? (
            <div className="rounded-md bg-light-surface-container-lowest border-2 border-ink-dark p-gutter-md text-body-md">
              Loading observations…
            </div>
          ) : alerts.length === 0 ? (
            <div className="rounded-md bg-light-surface-container-lowest border-2 border-ink-dark p-gutter-md text-body-md">
              No observations found for "{activeCategory}". Submit the first observation on the left!
            </div>
          ) : (
            alerts.map((alert) => (
              <article
                key={alert.id}
                className="rounded-md bg-light-surface-container-lowest text-ink-dark border-2 border-ink-dark p-gutter-md shadow-sm flex flex-col gap-gutter-xs"
              >
                <header className="flex flex-wrap items-center justify-between gap-gutter-xs">
                  <span
                    className={`px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm border ${statusBadgeStyle(
                      alert.status,
                    )}`}
                  >
                    {alert.status}
                  </span>
                  <span className="font-mono text-mono-md text-light-on-surface-variant tabular-nums">
                    {alert.category} · {alert.confirmations} confirmations
                  </span>
                </header>
                <h3 className="font-title text-title-md text-ink-dark">{alert.route_or_item}</h3>
                <p className="font-mono text-mono-md text-light-tertiary tabular-nums">
                  Quoted ₹{alert.quoted_amount} vs. Benchmark {alert.benchmark_range}
                </p>
                <p className="font-body text-body-md text-light-on-surface-variant">{alert.notes}</p>
                <div className="pt-gutter-xs flex items-center justify-end">
                  <button
                    type="button"
                    onClick={() => onSelectAlert(alert)}
                    className="inline-flex items-center gap-1 font-label text-label-sm text-light-primary underline cursor-pointer"
                  >
                    <span>Verify / View Trust Status</span>
                    <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                      arrow_forward
                    </span>
                  </button>
                </div>
              </article>
            ))
          )}
        </section>
      </main>
    </div>
  );
};

export default PriceAlerts;
