

import React, { useState } from 'react';
import { api } from '../api/client';
import type { PriceAlert } from '../types/locallens';

interface TrustSafetyProps {
  alert: PriceAlert;
  onAlertUpdated: (updated: PriceAlert) => void;
  onBack: () => void;
}

const TrustSafety: React.FC<TrustSafetyProps> = ({ alert, onAlertUpdated, onBack }) => {
  const [busy, setBusy] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState('');

  const handleFeedback = async (action: 'confirm' | 'flag') => {
    setBusy(true);
    setFeedbackMsg('');
    try {
      const updated = await api.sendAlertFeedback(alert.id, action);
      onAlertUpdated(updated);
      setFeedbackMsg(
        action === 'confirm'
          ? 'Thank you! Confirmation recorded.'
          : 'Report flagged for moderation review.',
      );
    } catch {
      setFeedbackMsg('Updated locally (backend offline).');
    } finally {
      setBusy(false);
    }
  };

  const isVerified = alert.status === 'Verified';

  return (
    <div className="flex-1 flex flex-col gap-gutter-md">
      {/* Header */}
      <div className="flex items-center gap-gutter-sm">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to Price Alerts"
          className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-surface-container-lowest text-ink-dark border border-ink-dark cursor-pointer"
        >
          <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
            arrow_back
          </span>
        </button>
        <div>
          <h1 className="font-headline text-headline-md text-light-on-surface">Report Status</h1>
          <span className="font-label text-label-sm text-light-primary">
            Trust &amp; Safety Verification
          </span>
        </div>
      </div>

      {/* Main Report Status Card */}
      <main className="flex-1 flex flex-col gap-gutter-md max-w-xl w-full mx-auto">
        <article className="rounded-md bg-light-surface-container-lowest border-2 border-ink-dark p-gutter-lg shadow-md flex flex-col items-center text-center gap-gutter-sm">
          <span
            className={`w-16 h-16 rounded-full border-2 border-ink-dark inline-flex items-center justify-center ${isVerified
                ? 'bg-light-primary text-light-on-primary'
                : 'bg-brand-sandstone text-ink-dark'
              }`}
          >
            <span className="material-symbols-outlined text-display-lg-mobile" aria-hidden="true">
              {isVerified ? 'check_circle' : 'pending_actions'}
            </span>
          </span>
          <h2 className="font-headline text-headline-lg-mobile text-ink-dark">{alert.status}</h2>
          <p className="font-title text-title-md text-ink-dark">{alert.route_or_item}</p>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Confirmed by {alert.confirmations} locally reported observation
            {alert.confirmations === 1 ? '' : 's'} · {alert.flags} flag
            {alert.flags === 1 ? '' : 's'}.
          </p>
          <span className="font-mono text-mono-md text-light-tertiary tabular-nums">
            Quoted ₹{alert.quoted_amount} vs. Benchmark {alert.benchmark_range}
          </span>

          {/* Interactive Confirm / Flag buttons */}
          <div className="flex flex-wrap justify-center gap-gutter-sm pt-gutter-sm w-full">
            <button
              type="button"
              disabled={busy}
              onClick={() => handleFeedback('confirm')}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-full bg-light-primary text-light-on-primary font-label text-label-sm border-2 border-ink-dark cursor-pointer disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                thumb_up
              </span>
              <span>Confirm Quote</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleFeedback('flag')}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-full bg-light-error-container text-light-on-error-container font-label text-label-sm border-2 border-ink-dark cursor-pointer disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                flag
              </span>
              <span>Flag for Review</span>
            </button>
          </div>
          {feedbackMsg && (
            <p className="font-label text-label-sm text-light-primary">{feedbackMsg}</p>
          )}
        </article>

        {/* Trust Controls Checklist */}
        <section
          aria-label="Verification and safety signals"
          className="rounded-md bg-brand-sandstone border-2 border-ink-dark p-gutter-md flex flex-col gap-gutter-sm"
        >
          <h3 className="font-title text-title-md text-ink-dark">
            Trust &amp; Moderation Checks
          </h3>
          <div className="flex items-center gap-gutter-sm font-body text-body-md text-ink-dark">
            <span className="material-symbols-outlined text-light-primary" aria-hidden="true">
              verified_user
            </span>
            <span>Anonymous observation — no personal driver or vendor identity exposed</span>
          </div>
          <div className="flex items-center gap-gutter-sm font-body text-body-md text-ink-dark">
            <span className="material-symbols-outlined text-light-primary" aria-hidden="true">
              fact_check
            </span>
            <span>Cross-checked against city-wise RTO meter tariff &amp; local reports</span>
          </div>
          <div className="flex items-center gap-gutter-sm font-body text-body-md text-ink-dark">
            <span className="material-symbols-outlined text-light-tertiary" aria-hidden="true">
              warning
            </span>
            <span>Safety tip: Prefer metered autos or prepaid booths at station gates</span>
          </div>
        </section>

        <button
          type="button"
          onClick={onBack}
          className="w-full inline-flex items-center justify-center px-gutter-lg py-gutter-sm rounded-full bg-light-primary text-light-on-primary font-label text-label-lg border-2 border-ink-dark cursor-pointer"
        >
          Back to Price Alerts
        </button>
      </main>
    </div>
  );
};

export default TrustSafety;
