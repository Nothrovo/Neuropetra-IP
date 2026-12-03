'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  Globe2,
  TrendingUp,
  Layers,
  ShieldAlert,
  Building2,
  ArrowRight,
  AlertCircle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import MitreHeatmap from '@/components/MitreHeatmap';
import type { getDashboardAnalytics } from '@/lib/db';

type DashboardResponse = Awaited<ReturnType<typeof getDashboardAnalytics>>;

export default function DashboardPage() {
  const [days, setDays] = useState(30);

  const { data, isLoading, isError } = useQuery<DashboardResponse>({
    queryKey: ['soc-analytics', days],
    queryFn: async () => {
      const res = await fetch(`/api/dashboard?days=${days}`);
      if (!res.ok) throw new Error('Failed to load dashboard data');
      return res.json();
    },
  });

  const timeline = data?.timeline || [];
  const topCountries = data?.topCountries || [];
  const topAttackTypes = data?.topAttackTypes || [];
  const topMitre = data?.topMitre || [];
  const topAsns = data?.topAsns || [];
  const outcomeDist = data?.outcomeDistribution || [];

  if (isError) {
    return (
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
        <div
          role="alert"
          className="flex items-center gap-3 rounded-card border border-threat-critical-border bg-threat-critical-bg p-4 text-sm text-threat-critical"
        >
          <AlertCircle aria-hidden="true" className="h-4 w-4 shrink-0" />
          <span>Failed to load dashboard data. Please retry.</span>
        </div>
      </div>
    );
  }

  const maxAsnCount = topAsns[0]?.count || 1;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 space-y-6 font-sans">
      {/* Header and Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-rule pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-bold tracking-tight text-ink">
              Global Threat Telemetry &amp; Macro Analytics
            </h1>
            <span className="rounded-pill bg-mint-tint px-2.5 py-0.5 text-xs font-medium text-accent">
              <span className="font-mono font-tabular">{days}</span>d Window
            </span>
          </div>
          <p className="text-xs text-muted mt-1">
            All panels use the selected UTC half-open window [from, to).
            {data?.scope && (
              <>
                {' '}
                <span className="font-mono">{data.scope.from}</span> to{' '}
                <span className="font-mono">{data.scope.to}</span> UTC
              </>
            )}
          </p>
        </div>

        {/* Actions & Date Filter */}
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/providers"
            className="inline-flex h-8 items-center gap-1.5 rounded-control border border-rule bg-paper-2 px-3 text-xs font-medium text-ink-2 hover:bg-paper-3 hover:text-ink whitespace-nowrap transition-colors"
          >
            <Building2 aria-hidden="true" className="h-3.5 w-3.5 text-accent shrink-0" />
            <span>Providers Directory</span>
            <ArrowRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
          </Link>

          <div className="inline-flex rounded-control border border-rule bg-paper-3 p-0.5 text-xs">
            {[7, 14, 30, 90].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                className={`rounded-control px-2.5 py-1 font-medium whitespace-nowrap transition-colors ${
                  days === d
                    ? 'bg-paper-2 text-ink font-semibold'
                    : 'text-ink-2 hover:text-ink'
                }`}
              >
                <span className="font-mono font-tabular">{d}</span>d
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Incident Volume Trend (Full width) */}
      <div className="rounded-card border border-rule bg-paper-2 p-5 space-y-4 shadow-card">
        <div className="flex items-center justify-between border-b border-rule pb-3">
          <div>
            <h2 className="text-sm font-semibold text-ink flex items-center gap-2">
              <TrendingUp aria-hidden="true" className="h-4 w-4 text-accent shrink-0" />
              <span>Incident Attack Volume ({days} Days)</span>
            </h2>
            <p className="text-xs text-muted mt-0.5">
              Daily frequency of triggered Wazuh security rules
            </p>
          </div>
        </div>

        <div className="h-60 w-full pt-2">
          {isLoading ? (
            <div className="h-full flex items-center justify-center text-xs text-muted">
              Loading trend telemetry…
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={timeline} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--theme-rule)" vertical={false} />
                <XAxis
                  dataKey="date"
                  stroke="var(--theme-muted)"
                  fontSize={11}
                  tickLine={false}
                  axisLine={{ stroke: 'var(--theme-rule)' }}
                />
                <YAxis
                  stroke="var(--theme-muted)"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  allowDecimals={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--theme-paper-2)',
                    borderColor: 'var(--theme-rule-strong)',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: 'var(--theme-ink)',
                  }}
                  cursor={{ fill: 'var(--theme-mint-tint)', opacity: 0.45 }}
                />
                <Bar
                  dataKey="attacks"
                  name="Attacks"
                  fill="var(--theme-accent)"
                  radius={[3, 3, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Two Column Grid: Top Attack Categories & Top Countries */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Attack Classes */}
        <div className="rounded-card border border-rule bg-paper-2 p-5 space-y-4 shadow-card">
          <div className="border-b border-rule pb-3">
            <h3 className="text-sm font-semibold text-ink flex items-center gap-2">
              <ShieldAlert aria-hidden="true" className="h-4 w-4 text-threat-suspicious shrink-0" />
              <span>Top Attack Categories</span>
            </h3>
            <p className="text-xs text-muted mt-0.5">
              Prevalent exploitation vectors identified in Wazuh logs
            </p>
          </div>

          <div className="space-y-3 pt-1">
            {topAttackTypes.map((item) => {
              const max = topAttackTypes[0]?.count || 1;
              const ratio = Math.min(1, Math.max(0.02, item.count / max));
              return (
                <div key={item.type} className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-ink-2 font-medium">{item.type}</span>
                    <span className="text-ink font-semibold">
                      <span className="font-mono font-tabular">{item.count}</span> alerts
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-pill bg-paper-3 overflow-hidden">
                    <div
                      className="h-full w-full origin-left bg-threat-suspicious-bar transition-transform duration-300"
                      style={{ transform: `scaleX(${ratio})` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Top Attacker Countries */}
        <div className="rounded-card border border-rule bg-paper-2 p-5 space-y-4 shadow-card">
          <div className="border-b border-rule pb-3">
            <h3 className="text-sm font-semibold text-ink flex items-center gap-2">
              <Globe2 aria-hidden="true" className="h-4 w-4 text-accent shrink-0" />
              <span>Adversary Origin Geographies</span>
            </h3>
            <p className="text-xs text-muted mt-0.5">
              Country attribution of events in the selected window; not unique IPs
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
            {topCountries.map((c) => (
              <div
                key={c.code}
                className="rounded-control bg-paper-3 p-3.5 flex flex-col justify-between"
              >
                <div className="flex items-center justify-between">
                  <span className="text-base font-bold font-mono text-ink">{c.code}</span>
                  <span className="text-[11px] text-muted">Country</span>
                </div>
                <div className="mt-2 text-xs font-medium text-ink-2 tabular-nums">
                  {c.count} events
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Top ISPs — Upgraded Ranked Panel */}
      <section className="rounded-card border border-rule bg-paper-2 p-5 space-y-4 shadow-card">
        <div className="border-b border-rule pb-3">
          <h2 className="text-sm font-semibold text-ink flex items-center gap-2">
            <Building2 aria-hidden="true" className="h-4 w-4 text-accent shrink-0" />
            <span>Top ISPs (events in selected window)</span>
          </h2>
          <p className="text-xs text-muted mt-0.5">
            Highest event volume attributed by network provider in the current {days}d window
          </p>
        </div>

        {topAsns.length === 0 ? (
          <p className="text-xs text-muted py-2">No ISP event aggregates in this window.</p>
        ) : (
          <div className="divide-y divide-rule">
            {topAsns.map((item, idx) => {
              const ratio = Math.min(1, Math.max(0.03, item.count / maxAsnCount));
              return (
                <div
                  key={item.name}
                  className="py-2.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span className="font-mono text-xs text-muted font-tabular w-5 shrink-0">
                      #{idx + 1}
                    </span>
                    <Link
                      href={`/providers/${encodeURIComponent(item.name)}`}
                      className="text-xs font-semibold text-ink hover:text-accent hover:underline truncate"
                    >
                      {item.name}
                    </Link>
                  </div>
                  <div className="flex items-center gap-3 sm:w-64 shrink-0">
                    <div className="h-2 flex-1 rounded-pill bg-paper-3 overflow-hidden">
                      <div
                        className="h-full w-full origin-left bg-accent transition-transform duration-300"
                        style={{ transform: `scaleX(${ratio})` }}
                      />
                    </div>
                    <span className="text-xs font-semibold text-ink tabular-nums w-24 text-right">
                      {item.count} events
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Global MITRE Matrix Heatmap Card */}
      <MitreHeatmap techniques={topMitre.map((m) => m.id)} />

      {/* Outcome Ratios Card */}
      <div className="rounded-card border border-rule bg-paper-2 p-5 space-y-4 shadow-card">
        <div className="border-b border-rule pb-3">
          <h3 className="text-sm font-semibold text-ink flex items-center gap-2">
            <Layers aria-hidden="true" className="h-4 w-4 text-accent shrink-0" />
            <span>Attack Resolution &amp; Outcome Ratios</span>
          </h3>
          <p className="text-xs text-muted mt-0.5">
            Proportion of blocked, attempted, or succeeded attacks
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {outcomeDist.map((item) => {
            const isCritical = ['success', 'compromised', 'allowed'].includes(
              item.outcome.toLowerCase()
            );
            const isBlocked = ['blocked', 'denied', 'dropped'].some((b) =>
              item.outcome.toLowerCase().includes(b)
            );
            return (
              <div
                key={item.outcome}
                className={`rounded-control p-4 flex flex-col justify-between space-y-1.5 ${
                  isCritical
                    ? 'bg-threat-critical-bg text-threat-critical'
                    : isBlocked
                    ? 'bg-threat-clean-bg text-threat-clean'
                    : 'bg-paper-3 text-ink'
                }`}
              >
                <span className="text-xs font-medium capitalize text-ink-2">{item.outcome}</span>
                <span className="font-mono text-2xl font-bold font-tabular">{item.count}</span>
                <span className="text-[11px] text-muted">Wazuh security detection status</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
