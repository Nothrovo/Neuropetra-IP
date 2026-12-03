'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  Building2,
  Search,
  Activity,
  ChevronRight,
  ChevronLeft,
} from 'lucide-react';
import type { ProviderSummary } from '@/lib/db';

type DirectoryResponse = {
  providers: ProviderSummary[];
  total: number;
  limit: number;
  offset: number;
};

function ProvidersContent() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get('q') || '';

  const [offset, setOffset] = useState(0);
  const limit = 100;
  const [searchTerm, setSearchTerm] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery);
  const [filterSeverity, setFilterSeverity] = useState<'all' | 'high' | 'active'>('all');

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedQuery(searchTerm.trim());
      setOffset(0);
    }, 300);
    return () => clearTimeout(handler);
  }, [searchTerm]);

  const { data, isLoading, isError, refetch } = useQuery<DirectoryResponse>({
    queryKey: ['providers-list', debouncedQuery, limit, offset],
    queryFn: async () => {
      const res = await fetch(
        `/api/providers?q=${encodeURIComponent(debouncedQuery)}&limit=${limit}&offset=${offset}`
      );
      if (!res.ok) throw new Error('Failed to load provider directory');
      return res.json();
    },
  });

  const rawProviders = data?.providers || [];

  const filteredProviders = rawProviders.filter((p) => {
    if (filterSeverity === 'high') {
      return (
        (p.avg_abuse_score !== null && p.avg_abuse_score >= 75) ||
        (p.max_abuse_score !== null && p.max_abuse_score >= 75)
      );
    }
    if (filterSeverity === 'active') {
      return p.total_alerts >= 10;
    }
    return true;
  });

  const totalProviders = data?.total ?? 0;
  const totalIps = rawProviders.reduce((acc, curr) => acc + (curr.ip_count || 0), 0);
  const highRiskCount = rawProviders.filter(
    (p) =>
      (p.avg_abuse_score !== null && p.avg_abuse_score >= 75) ||
      (p.max_abuse_score !== null && p.max_abuse_score >= 75)
  ).length;
  const totalAlerts = rawProviders.reduce((acc, curr) => acc + (curr.total_alerts || 0), 0);

  function getScoreColor(score: number | null) {
    if (score == null) return 'text-muted bg-paper-3 border-rule';
    if (score >= 75)
      return 'text-threat-critical bg-threat-critical-bg border-threat-critical-border';
    if (score >= 40)
      return 'text-threat-suspicious bg-threat-suspicious-bg border-threat-suspicious-border';
    return 'text-threat-clean bg-threat-clean-bg border-threat-clean-border';
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 space-y-6 font-sans">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-rule">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-bold tracking-tight text-ink">
              Network Providers &amp; ASN Directory
            </h1>
            <span className="rounded-pill bg-mint-tint px-2.5 py-0.5 text-xs font-medium text-accent">
              <span className="font-mono font-tabular">{totalProviders}</span> Networks Monitored
            </span>
          </div>
          <p className="text-xs text-muted mt-1">
            Aggregate threat actors by Autonomous System and Internet Service Provider to analyze
            adversary infrastructure.
          </p>
        </div>

        {/* Hairline-divided Page KPI Strip */}
        <div className="grid grid-cols-3 divide-x divide-rule rounded-card border border-rule bg-paper-2 shadow-card text-xs">
          <div className="px-3.5 py-2">
            <span className="text-[11px] text-muted block">Page IPs</span>
            <span className="font-mono text-sm font-semibold text-ink font-tabular">
              {isLoading ? '…' : totalIps.toLocaleString()}
            </span>
          </div>
          <div className="px-3.5 py-2 bg-threat-critical-bg/50">
            <span className="text-[11px] text-threat-critical block">Page High-Risk ISPs</span>
            <span className="font-mono text-sm font-semibold text-threat-critical font-tabular">
              {isLoading ? '…' : highRiskCount.toLocaleString()}
            </span>
          </div>
          <div className="px-3.5 py-2">
            <span className="text-[11px] text-muted block">Page Alerts</span>
            <span className="font-mono text-sm font-semibold text-ink font-tabular">
              {isLoading ? '…' : totalAlerts.toLocaleString()}
            </span>
          </div>
        </div>
      </div>

      {/* Search Bar & Filter Controls */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-xl">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted"
          />
          <input
            type="text"
            aria-label="Search provider name or ASN"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search provider name (e.g. DigitalOcean, Hostkey) or ASN…"
            className="h-10 w-full rounded-control border border-field-border bg-paper-2 pl-9 pr-16 font-mono text-xs sm:text-sm text-ink placeholder:font-sans placeholder:text-muted focus:border-accent transition-colors"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="absolute right-2 top-2 rounded-control border border-rule bg-paper-3 px-2 py-1 text-xs font-medium text-ink-2 hover:bg-paper-hover hover:text-ink transition-colors"
            >
              Clear
            </button>
          )}
        </div>

        {/* Filter Tabs */}
        <div className="inline-flex flex-wrap items-center gap-1 bg-paper-3 p-1 rounded-control border border-rule self-start sm:self-auto text-xs">
          <button
            type="button"
            onClick={() => setFilterSeverity('all')}
            className={`px-3 py-1 rounded-control whitespace-nowrap transition-colors ${
              filterSeverity === 'all'
                ? 'bg-paper-2 text-ink font-semibold'
                : 'text-ink-2 hover:text-ink'
            }`}
          >
            All ({rawProviders.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterSeverity('high')}
            className={`px-3 py-1 rounded-control whitespace-nowrap transition-colors ${
              filterSeverity === 'high'
                ? 'bg-threat-critical-bg text-threat-critical font-semibold border border-threat-critical-border'
                : 'text-ink-2 hover:text-ink'
            }`}
          >
            High risk (&ge;75)
          </button>
          <button
            type="button"
            onClick={() => setFilterSeverity('active')}
            className={`px-3 py-1 rounded-control whitespace-nowrap transition-colors ${
              filterSeverity === 'active'
                ? 'bg-threat-suspicious-bg text-threat-suspicious font-semibold border border-threat-suspicious-border'
                : 'text-ink-2 hover:text-ink'
            }`}
          >
            Active (&ge;10 alerts)
          </button>
        </div>
      </div>

      {/* Provider List / Grid */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center p-16 text-muted space-y-3 text-xs">
          <Activity aria-hidden="true" className="h-6 w-6 text-accent animate-spin" />
          <span>Querying PostgreSQL provider telemetry…</span>
        </div>
      ) : isError ? (
        <div
          role="alert"
          className="rounded-card border border-threat-critical-border bg-threat-critical-bg p-6 text-center text-threat-critical text-sm"
        >
          <span>Failed to load provider intelligence.</span>
          <button
            type="button"
            onClick={() => refetch()}
            className="ml-3 underline font-medium text-xs"
          >
            Retry
          </button>
        </div>
      ) : filteredProviders.length === 0 ? (
        <div className="rounded-card border border-rule bg-paper-2 p-12 text-center text-muted space-y-2 shadow-card">
          <Building2 aria-hidden="true" className="h-7 w-7 text-muted mx-auto opacity-70" />
          <p className="text-sm font-medium text-ink">
            No providers matching query &ldquo;{searchTerm}&rdquo;
          </p>
          <p className="text-xs text-muted">
            Try searching with a partial name or Autonomous System identifier.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredProviders.map((provider) => {
            const scoreClass = getScoreColor(provider.avg_abuse_score);
            return (
              <div
                key={provider.isp}
                className="rounded-card border border-rule bg-paper-2 p-4 hover:border-rule-strong transition-colors group flex flex-col justify-between space-y-3.5 shadow-card"
              >
                <div className="space-y-3">
                  {/* Top Bar: Title & Severity Badge */}
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="space-y-1.5 flex-1 min-w-0">
                      <h3
                        className="font-semibold text-sm text-ink group-hover:text-accent transition-colors truncate"
                        title={provider.isp}
                      >
                        {provider.isp}
                      </h3>
                      {/* ASN & Country Tags */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        {provider.countries?.slice(0, 3).map((code: string) => (
                          <span
                            key={code}
                            className="rounded-control bg-paper-3 px-1.5 py-0.5 text-[11px] font-mono text-ink-2 border border-rule"
                          >
                            {code}
                          </span>
                        ))}
                        {provider.asns?.slice(0, 1).map((asn: string) => (
                          <span
                            key={asn}
                            className="rounded-control bg-paper-3 px-1.5 py-0.5 text-[11px] font-mono text-muted border border-rule truncate max-w-[150px]"
                            title={asn}
                          >
                            {asn}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div
                      className={`rounded-control border px-2.5 py-1 text-center shrink-0 ${scoreClass}`}
                      title={`Average Abuse Score: ${provider.avg_abuse_score} / Max: ${provider.max_abuse_score}`}
                    >
                      <span className="text-[11px] block opacity-85">Avg Score</span>
                      <span className="font-mono text-xs font-bold font-tabular">
                        {provider.avg_abuse_score == null ? 'N/A' : `${provider.avg_abuse_score}%`}
                      </span>
                    </div>
                  </div>

                  {/* Metadata Stats (Hairline-divided strip inside card — no nested card borders) */}
                  <div className="grid grid-cols-3 divide-x divide-rule rounded-control bg-paper-3 text-center">
                    <div className="py-2 px-1">
                      <span className="text-[11px] text-muted block">IPs</span>
                      <span className="font-mono text-xs font-bold text-ink font-tabular">
                        {provider.ip_count}
                      </span>
                    </div>
                    <div className="py-2 px-1">
                      <span className="text-[11px] text-muted block">Alerts</span>
                      <span className="font-mono text-xs font-bold text-ink font-tabular">
                        {provider.total_alerts}
                      </span>
                    </div>
                    <div className="py-2 px-1">
                      <span className="text-[11px] text-muted block">Peak</span>
                      <span className="font-mono text-xs font-bold text-threat-critical font-tabular">
                        {provider.max_abuse_score == null ? 'N/A' : `${provider.max_abuse_score}%`}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Footer Action */}
                <Link
                  href={`/providers/${encodeURIComponent(provider.isp)}`}
                  className="flex items-center justify-between rounded-control bg-paper-3 px-3 py-2 text-xs font-medium text-ink-2 group-hover:bg-mint-tint group-hover:text-accent transition-colors"
                >
                  <span>Investigate Provider Telemetry</span>
                  <ChevronRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                </Link>
              </div>
            );
          })}
        </div>
      )}

      {/* Styled Pagination Footer */}
      <nav
        aria-label="Provider directory pagination"
        className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-rule bg-paper-2 px-4 py-3 text-xs text-muted shadow-card"
      >
        <span>
          Page <span className="font-mono font-tabular text-ink">{Math.floor(offset / limit) + 1}</span>
          {': '}
          <span className="font-mono font-tabular text-ink">{totalProviders}</span> providers
          matching search. Severity filters apply to this page.
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={offset === 0 || isLoading}
            onClick={() => setOffset(Math.max(0, offset - limit))}
            className="inline-flex h-8 items-center gap-1 rounded-control border border-rule bg-paper-3 px-3 font-medium text-ink-2 hover:bg-paper-hover hover:text-ink disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap transition-colors"
          >
            <ChevronLeft aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
            <span>Previous page</span>
          </button>
          <button
            type="button"
            disabled={isLoading || offset + rawProviders.length >= totalProviders}
            onClick={() => setOffset(offset + limit)}
            className="inline-flex h-8 items-center gap-1 rounded-control border border-rule bg-paper-3 px-3 font-medium text-ink-2 hover:bg-paper-hover hover:text-ink disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap transition-colors"
          >
            <span>Next page</span>
            <ChevronRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
          </button>
        </div>
      </nav>
    </div>
  );
}

export default function ProvidersPage() {
  return (
    <Suspense
      fallback={
        <div className="p-16 text-center text-xs text-muted">
          Loading provider intelligence directory…
        </div>
      }
    >
      <ProvidersContent />
    </Suspense>
  );
}
