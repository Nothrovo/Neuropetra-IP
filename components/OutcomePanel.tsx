'use client';

import React from 'react';
import { AlertOctagon } from 'lucide-react';

export default function OutcomePanel({
  outcomes,
  hasCritical,
}: {
  outcomes: { outcome: string; count: number }[];
  hasCritical: boolean;
}) {
  return (
    <div className="space-y-4">
      {/* High-Severity Escalation Alert */}
      {hasCritical && (
        <div
          role="alert"
          className="rounded-card border border-threat-critical-border bg-threat-critical-bg p-4 text-threat-critical flex items-start gap-3"
        >
          <AlertOctagon aria-hidden="true" className="h-5 w-5 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <h4 className="text-sm font-semibold text-threat-critical">
              Critical Security Warning: Potential Host Compromise or Allowed Intrusion
            </h4>
            <p className="text-xs text-ink-2 leading-relaxed">
              Telemetric analysis contains one or more alerts where the outcome status was
              evaluated as &ldquo;success&rdquo; or &ldquo;allowed&rdquo;. Immediate containment
              and escalation to SOC Level 2 is strongly advised.
            </p>
          </div>
        </div>
      )}

      {/* Outcome Distribution Strip */}
      {outcomes.length > 0 && (
        <div className="rounded-card border border-rule bg-paper-2 p-4 space-y-3 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-2.5">
            <h4 className="text-sm font-semibold text-ink">Alert Outcome Distribution</h4>
            <span className="text-xs text-muted">
              Defensive enforcement vs adversary success
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {outcomes.map((item) => {
              const isCritical = ['success', 'compromised', 'allowed'].includes(
                item.outcome.toLowerCase()
              );
              const isBlocked = ['blocked', 'denied', 'dropped'].some((b) =>
                item.outcome.toLowerCase().includes(b)
              );
              return (
                <div
                  key={item.outcome}
                  className={`rounded-control p-3 flex flex-col justify-between ${
                    isCritical
                      ? 'bg-threat-critical-bg text-threat-critical'
                      : isBlocked
                      ? 'bg-threat-clean-bg text-threat-clean'
                      : 'bg-paper-3 text-ink-2'
                  }`}
                >
                  <span className="text-xs font-medium capitalize text-ink-2">
                    {item.outcome}
                  </span>
                  <span className="font-mono text-lg font-bold font-tabular mt-1">
                    {item.count}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
