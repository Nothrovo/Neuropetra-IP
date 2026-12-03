'use client';

import React, { useState } from 'react';
import { ScoreBreakdown } from '@/lib/scoring';
import {
  ChevronDown,
  ChevronUp,
  ShieldAlert,
  AlertTriangle,
  ShieldCheck,
  HelpCircle,
} from 'lucide-react';

export default function ScoreGauge({ scoring }: { scoring: ScoreBreakdown }) {
  const [showBreakdown, setShowBreakdown] = useState(false);
  const { compositeScore, verdict, verdictColor, components } = scoring;

  const colorMap = {
    red: {
      bar: 'bg-threat-critical-bar',
      text: 'text-threat-critical',
      badgeBg:
        'bg-threat-critical-bg border-threat-critical-border text-threat-critical',
      icon: ShieldAlert,
    },
    amber: {
      bar: 'bg-threat-suspicious-bar',
      text: 'text-threat-suspicious',
      badgeBg:
        'bg-threat-suspicious-bg border-threat-suspicious-border text-threat-suspicious',
      icon: AlertTriangle,
    },
    emerald: {
      bar: 'bg-threat-clean-bar',
      text: 'text-threat-clean',
      badgeBg:
        'bg-threat-clean-bg border-threat-clean-border text-threat-clean',
      icon: ShieldCheck,
    },
    slate: {
      bar: 'bg-muted',
      text: 'text-muted',
      badgeBg: 'bg-paper-3 border-rule text-muted',
      icon: HelpCircle,
    },
  };

  const currentTheme = colorMap[verdictColor];
  const IconComponent = currentTheme.icon;
  const clampedRatio = Math.min(100, Math.max(0, compositeScore)) / 100;

  return (
    <div className="w-full space-y-3 font-sans">
      {/* Top Row: Score & Verdict */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-baseline gap-2.5">
          <span className="font-mono text-3xl font-bold tracking-tight text-ink font-tabular">
            {compositeScore}
          </span>
          <span className="font-mono text-xs text-muted font-tabular">/100</span>
          <div
            className={`inline-flex items-center gap-1.5 rounded-pill border px-2.5 py-0.5 text-xs font-semibold ${currentTheme.badgeBg}`}
          >
            <IconComponent aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
            <span>{verdict}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowBreakdown(!showBreakdown)}
          aria-expanded={showBreakdown}
          className="inline-flex items-center gap-1 rounded-control px-2.5 py-1 text-xs font-medium text-ink-2 transition-colors hover:bg-paper-3 hover:text-ink whitespace-nowrap"
        >
          <span>Score breakdown</span>
          {showBreakdown ? (
            <ChevronUp aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
          ) : (
            <ChevronDown aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
          )}
        </button>
      </div>

      {/* Linear Segmented Progress Meter */}
      <div className="space-y-1.5">
        <div className="h-2 w-full overflow-hidden rounded-pill bg-paper-3 border border-rule">
          <div
            className={`h-full w-full origin-left transition-transform duration-300 ${currentTheme.bar}`}
            style={{ transform: `scaleX(${clampedRatio})` }}
          />
        </div>
        <div className="flex justify-between text-[11px] text-muted">
          <span>0 (No weighted signal)</span>
          <span>40 (Suspicious)</span>
          <span>75 (Malicious)</span>
          <span className="font-mono font-tabular">100</span>
        </div>
      </div>

      {/* Micro Metrics Strip (Hairline-divided well, no nested bordered cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-rule rounded-control bg-paper-3 text-xs">
        <div className="p-3 space-y-0.5">
          <span className="text-xs text-muted block truncate">Abuse Confidence</span>
          <span className="font-mono font-semibold text-ink font-tabular">
            {components.abuseipdb.rawScore !== null
              ? `${components.abuseipdb.rawScore}%`
              : 'N/A'}
          </span>
        </div>

        <div className="p-3 space-y-0.5">
          <span className="text-xs text-muted block truncate">VirusTotal Normalized Signal</span><span className="font-mono font-semibold text-ink font-tabular">
            {components.virustotal.rawScore !== null
              ? `${components.virustotal.rawScore}/100`
              : 'N/A'}
          </span>
        </div>

        <div className="p-3 space-y-0.5">
          <span className="text-xs text-muted block truncate">Local SOC Weight</span>
          <span className="font-mono font-semibold text-ink font-tabular">
            {components.localSignal.rawScore}/100
          </span>
        </div>
      </div>

      {/* Expandable Breakdown Drawer */}
      {showBreakdown && (
        <div className="rounded-control bg-paper-3 p-3.5 text-xs space-y-2.5 border border-rule">
          <div className="text-xs font-semibold text-ink border-b border-rule pb-1.5">
            Engine Weight Attribution
          </div>

          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between items-center text-ink-2">
              <span>AbuseIPDB ({Math.round(components.abuseipdb.weight * 100)}% wt)</span>
              <span className="font-medium text-ink">
                +<span className="font-mono font-tabular">{components.abuseipdb.weightedScore}</span>{' '}
                pts
              </span>
            </div>

            <div className="flex justify-between items-center text-ink-2">
              <span>VirusTotal ({Math.round(components.virustotal.weight * 100)}% wt)</span>
              <span className="font-medium text-ink">
                +<span className="font-mono font-tabular">{components.virustotal.weightedScore}</span>{' '}
                pts
              </span>
            </div>

            <div className="flex justify-between items-center text-ink-2">
              <span>Local Telemetry ({Math.round(components.localSignal.weight * 100)}% wt)</span>
              <span className="font-medium text-ink">
                +<span className="font-mono font-tabular">{components.localSignal.weightedScore}</span>{' '}
                pts
              </span>
            </div>

            {components.localSignal.details.criticalOutcomeBonus > 0 && (
              <div className="flex items-center gap-2 rounded-control bg-threat-critical-bg border border-threat-critical-border p-2 text-xs text-threat-critical">
                <AlertTriangle aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                <span>Critical Compromise outcome detected (+35 pts bonus applied).</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
