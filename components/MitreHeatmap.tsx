'use client';

import React from 'react';
import { groupTechniquesByTactic, MITRE_TACTICS } from '@/lib/mitre-matrix';
import { ExternalLink, Shield, ChevronRight } from 'lucide-react';

export default function MitreHeatmap({ techniques }: { techniques: string[] }) {
  if (!techniques || techniques.length === 0) {
    return (
      <div className="rounded-card border border-rule bg-paper-2 p-6 text-center shadow-card">
        <Shield aria-hidden="true" className="mx-auto h-7 w-7 text-muted mb-2 opacity-60" />
        <p className="text-xs text-muted">
          No MITRE ATT&amp;CK techniques associated with this activity.
        </p>
      </div>
    );
  }

  const grouped = groupTechniquesByTactic(techniques);
  const tacticsList = Object.values(grouped).sort((a, b) => a.tactic.order - b.tactic.order);
  const allOrderedTactics = Object.values(MITRE_TACTICS).sort((a, b) => a.order - b.order);

  return (
    <div className="rounded-card border border-rule bg-paper-2 p-5 space-y-4 shadow-card">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-rule pb-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-ink">
              MITRE ATT&amp;CK&reg; Matrix Alignment
            </h3>
            <span className="rounded-pill bg-mint-tint px-2.5 py-0.5 text-xs font-medium text-accent">
              <span className="font-mono font-tabular">{techniques.length}</span> Techniques Detected
            </span>
          </div>
          <p className="text-xs text-muted mt-0.5">
            Enterprise attack sequence ordered sequentially across the cyber kill chain
          </p>
        </div>
      </div>

      {/* Kill Chain Pipeline Strip */}
      <div className="overflow-x-auto pb-1">
        <div className="flex items-center gap-1 min-w-[740px] text-xs">
          {allOrderedTactics.map((t, idx) => {
            const isHit = Boolean(grouped[t.id]);
            const isLast = idx === allOrderedTactics.length - 1;
            return (
              <React.Fragment key={t.id}>
                <div
                  className={`flex-1 rounded-control px-2 py-1.5 text-center truncate border ${
                    isHit
                      ? 'bg-threat-suspicious-bg border-threat-suspicious-border text-threat-suspicious font-semibold'
                      : 'bg-paper-3 border-transparent text-muted'
                  }`}
                  title={`${t.name} (${t.id})`}
                >
                  <span className="block font-mono text-[10px] opacity-75">#{t.order}</span>
                  <span className="truncate block text-[11px]">{t.name}</span>
                </div>
                {!isLast && (
                  <ChevronRight aria-hidden="true" className="h-3 w-3 shrink-0 text-muted" />
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Detected Tactics Wells (Flat borderless wells with hairline-divided technique items) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 pt-1">
        {tacticsList.map(({ tactic, techniques: techList }) => (
          <div
            key={tactic.id}
            className="rounded-control bg-paper-3 p-4 flex flex-col justify-between space-y-2.5"
          >
            {/* Tactic Header */}
            <div className="flex items-center justify-between border-b border-rule pb-2">
              <span className="text-xs font-semibold text-ink">{tactic.name}</span>
              <span className="text-[11px] text-muted font-mono">
                {tactic.id} (Step {tactic.order})
              </span>
            </div>

            {/* Techniques */}
            <div className="divide-y divide-rule">
              {techList.map((tech) => (
                <div key={tech.id} className="py-2 first:pt-0 last:pb-0 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-threat-suspicious">
                      {tech.id}
                    </span>
                    <a
                      href={tech.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-muted hover:text-accent transition-colors"
                      title="View on attack.mitre.org"
                      aria-label={`View ${tech.id} on attack.mitre.org`}
                    >
                      <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
                    </a>
                  </div>
                  <p className="text-xs font-medium text-ink">{tech.name}</p>
                  <p className="text-[11px] text-ink-2 line-clamp-2">{tech.description}</p>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
