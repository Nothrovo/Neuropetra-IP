'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  Search,
  ChevronRight,
  Building2,
  FileDown,
  Sparkles,
  AlertCircle,
} from 'lucide-react';
import DefangButton from '@/components/DefangButton';
import { isValidIP, normalizeIp } from '@/lib/ip-validator';
import type { GlobalStats, IntelRow } from '@/lib/db';
import type { IpIntelEventRow } from '@/lib/mock-data';

type StatsResponse = {
  stats: GlobalStats;
  topAttackers: IntelRow[];
  recentEvents: IpIntelEventRow[];
};

export default function HomePage() {
  const router = useRouter();
  const [searchInput, setSearchInput] = useState('');
  const [searchError, setSearchError] = useState('');
  const [searchMode, setSearchMode] = useState<'auto' | 'ip' | 'provider'>('auto');

  const { data, isLoading, isError } = useQuery<StatsResponse>({
    queryKey: ['soc-stats'],
    queryFn: async () => {
      const res = await fetch('/api/stats');
      if (!res.ok) throw new Error('Failed to load SOC statistics');
      return res.json();
    },
  });

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const clean = searchInput.trim();
    if (!clean) return;

    if (searchMode === 'provider') {
      router.push(`/providers?q=${encodeURIComponent(clean)}`);
      return;
    }

    if (clean.includes('/') || (searchMode === 'ip' && !isValidIP(clean))) {
      setSearchError('Enter a valid exact IP address; subnet lookup is not supported.');
      return;
    }

    if (isValidIP(clean)) {
      router.push(`/ip/${encodeURIComponent(normalizeIp(clean))}`);
    } else {
      router.push(`/providers?q=${encodeURIComponent(clean)}`);
    }
  }

  const stats = data?.stats;
  const topAttackers = data?.topAttackers || [];
  const recentEvents = data?.recentEvents || [];

  const placeholderText =
    searchMode === 'provider'
      ? 'Search network provider or ASN (e.g. Hostkey, DigitalOcean, AS208294)…'
      : searchMode === 'ip'
      ? 'Enter exact IPv4 or IPv6 address (e.g. 185.220.101.5)…'
      : 'Search exact IP or Provider (e.g. 185.220.101.5, Tor, AS208294)…';

  const totalTracked = stats?.ipsTracked || 0;
  const maliciousCount = stats?.maliciousCount || 0;
  const malPct = totalTracked > 0 ? Math.round((maliciousCount / totalTracked) * 100) : 0;

  if (isError) {
    return (
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
        <div
          role="alert"
          className="flex items-center gap-3 rounded-card border border-threat-critical-border bg-threat-critical-bg p-4 text-sm text-threat-critical"
        >
          <AlertCircle aria-hidden="true" className="h-4 w-4 shrink-0" />
          <span>Failed to load SOC statistics. Please retry.</span>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Top Bar: Operational Status & Metrics */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-rule">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-bold tracking-tight text-ink">
              Threat Triage &amp; Incident Telemetry
            </h1>
            <span className="inline-flex items-center rounded-pill bg-mint-tint px-2.5 py-0.5 text-xs font-medium text-accent">
              Live Telemetry
            </span>
          </div>
          <p className="text-xs text-muted mt-1">
            Real-time correlation against PostgreSQL incident logs, AbuseIPDB confidence, and
            MITRE ATT&amp;CK vectors.
          </p>
        </div>

        {/* Hairline-divided Quick Stats Strip */}
        <div className="grid grid-cols-3 divide-x divide-rule rounded-card border border-rule bg-paper-2 shadow-card text-xs">
          <div className="px-3.5 py-2">
            <span className="text-[11px] text-muted block">Tracked IPs</span>
            <span className="font-mono text-sm font-semibold text-ink font-tabular">
              {isLoading ? '…' : totalTracked.toLocaleString()}
            </span>
          </div>
          <div className="px-3.5 py-2 bg-threat-critical-bg/50">
            <span className="text-[11px] text-threat-critical block">Malicious Ratio</span>
            <span className="font-mono text-sm font-semibold text-threat-critical font-tabular">
              {isLoading ? '…' : `${maliciousCount.toLocaleString()} (${malPct}%)`}
            </span>
          </div>
          <div className="px-3.5 py-2">
            <span className="text-[11px] text-muted block">24h Events</span>
            <span className="font-mono text-sm font-semibold text-ink font-tabular">
              {isLoading ? '…' : stats?.events24h?.toLocaleString() || '0'}
            </span>
          </div>
        </div>
      </div>

      {/* Investigation Omnibar */}
      <div className="rounded-card border border-rule bg-paper-2 p-5 space-y-3.5 shadow-card">
        <form onSubmit={handleSearch} className="space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            {/* Mode Switcher */}
            <div className="inline-flex rounded-control border border-rule bg-paper-3 p-0.5 text-xs font-medium">
              <button
                type="button"
                onClick={() => setSearchMode('auto')}
                className={`rounded-control px-3 py-1.5 whitespace-nowrap transition-colors ${
                  searchMode === 'auto'
                    ? 'bg-paper-2 text-ink font-semibold'
                    : 'text-ink-2 hover:text-ink'
                }`}
              >
                Auto Detect
              </button>
              <button
                type="button"
                onClick={() => setSearchMode('ip')}
                className={`rounded-control px-3 py-1.5 whitespace-nowrap transition-colors ${
                  searchMode === 'ip'
                    ? 'bg-paper-2 text-ink font-semibold'
                    : 'text-ink-2 hover:text-ink'
                }`}
              >
                Exact IP
              </button>
              <button
                type="button"
                onClick={() => setSearchMode('provider')}
                className={`rounded-control px-3 py-1.5 whitespace-nowrap transition-colors inline-flex items-center gap-1.5 ${
                  searchMode === 'provider'
                    ? 'bg-paper-2 text-ink font-semibold'
                    : 'text-ink-2 hover:text-ink'
                }`}
              >
                <Building2 aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                <span>Provider / ASN</span>
              </button>
            </div>

            {/* Quick Actions */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Link
                href="/investigate?mode=local"
                className="inline-flex items-center gap-1.5 rounded-control border border-rule bg-paper-3 px-3 py-1.5 font-medium text-ink-2 hover:bg-paper-hover hover:text-ink whitespace-nowrap transition-colors"
              >
                <Sparkles aria-hidden="true" className="h-3.5 w-3.5 text-accent shrink-0" />
                <span>Batch Investigation</span>
              </Link>
              <Link
                href="/investigate?mode=external"
                className="inline-flex items-center rounded-control border border-rule bg-paper-3 px-3 py-1.5 font-medium text-ink-2 hover:bg-paper-hover hover:text-ink whitespace-nowrap transition-colors"
              >
                External Enrichment
              </Link>
              <Link
                href="/blocklist"
                className="inline-flex items-center gap-1.5 rounded-control border border-rule bg-paper-3 px-3 py-1.5 font-medium text-ink-2 hover:bg-paper-hover hover:text-ink whitespace-nowrap transition-colors"
              >
                <FileDown aria-hidden="true" className="h-3.5 w-3.5 text-muted shrink-0" />
                <span>Export Blocklist</span>
              </Link>
            </div>
          </div>

          {/* Search Input Bar */}
          <div className="relative flex items-center gap-2">
            <div className="relative flex-1">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-muted"
              />
              <input
                type="text"
                aria-label="Search exact IP, network provider, or ASN"
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  setSearchError('');
                }}
                placeholder={placeholderText}
                className="h-10 w-full rounded-control border border-field-border bg-paper pl-10 pr-4 font-mono text-sm text-ink placeholder:font-sans placeholder:text-muted transition-colors focus:border-accent"
              />
            </div>
            <button
              type="submit"
              className="h-10 shrink-0 rounded-control bg-accent px-5 text-xs font-semibold text-accent-ink hover:bg-accent-hover whitespace-nowrap transition-colors"
            >
              Investigate
            </button>
          </div>
          {searchError && (
            <p role="alert" className="text-xs text-threat-critical font-mono">
              {searchError}
            </p>
          )}

          {/* Suggested Fast Pills */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-muted">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-muted">Recent queries:</span>
              {['185.220.101.5', '45.154.255.89', '194.26.29.112', '103.145.22.40'].map((ip) => (
                <button
                  key={ip}
                  type="button"
                  onClick={() => router.push(`/ip/${ip}`)}
                  className="rounded-control border border-rule bg-paper-3 px-2 py-0.5 font-mono text-[11px] text-ink-2 hover:bg-paper-hover hover:text-ink transition-colors"
                >
                  {ip}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-muted">Popular providers:</span>
              {['Tor Exit Nodes', 'Hostkey', 'Serverius', 'Telkomsel'].map((prov) => (
                <button
                  key={prov}
                  type="button"
                  onClick={() => router.push(`/providers?q=${encodeURIComponent(prov)}`)}
                  className="rounded-control border border-rule bg-paper-3 px-2 py-0.5 text-[11px] text-ink-2 hover:bg-paper-hover hover:text-ink transition-colors"
                >
                  {prov}
                </button>
              ))}
            </div>
          </div>
        </form>
      </div>

      {/* Main Grid: Active Threat Actors & Real-Time Incident Stream */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Top Attackers Triage Table (7 cols) */}
        <div className="lg:col-span-7 rounded-card border border-rule bg-paper-2 p-5 space-y-4 shadow-card">
          <div className="flex items-center justify-between gap-2 border-b border-rule pb-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold text-ink">Active Adversary Feed</h2>
                <span className="rounded-pill bg-threat-critical-bg px-2 py-0.5 text-[11px] font-medium text-threat-critical border border-threat-critical-border">
                  Priority Triage
                </span>
              </div>
              <p className="text-xs text-muted mt-0.5">
                High-frequency threat sources detected across client perimeters
              </p>
            </div>
            <Link
              href="/dashboard"
              className="text-xs font-medium text-accent hover:text-accent-hover inline-flex items-center gap-1 whitespace-nowrap transition-colors"
            >
              <span>Trends &amp; Analytics</span>
              <ChevronRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-rule text-xs font-medium text-muted">
                  <th scope="col" className="pb-2.5">
                    IP Address
                  </th>
                  <th scope="col" className="pb-2.5">
                    ISP / Country
                  </th>
                  <th scope="col" className="pb-2.5">
                    Abuse Score
                  </th>
                  <th scope="col" className="pb-2.5">
                    Alerts
                  </th>
                  <th scope="col" className="pb-2.5 pr-1 text-right">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rule">
                {isLoading ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-xs text-muted">
                      Loading threat actors…
                    </td>
                  </tr>
                ) : (
                  topAttackers.map((att) => {
                    const score = att.abuse_score ?? 0;
                    const isHigh = score >= 75;
                    const isMedium = score >= 40 && score < 75;
                    return (
                      <tr key={att.ip} className="hover:bg-paper-3/60 transition-colors group">
                        <td className="py-2.5 font-mono">
                          <Link
                            href={`/ip/${encodeURIComponent(att.ip)}`}
                            className="font-bold text-ink group-hover:text-accent group-hover:underline"
                          >
                            {att.ip}
                          </Link>
                        </td>
                        <td className="py-2.5">
                          <div className="flex items-center gap-1.5">
                            <span className="rounded-control bg-paper-3 px-1.5 py-0.5 text-[11px] font-mono text-ink-2 border border-rule">
                              {att.country_code || 'XX'}
                            </span>
                            <span
                              className="text-xs text-ink-2 max-w-[140px] truncate"
                              title={att.isp ?? undefined}
                            >
                              {att.isp || 'Unknown ISP'}
                            </span>
                          </div>
                        </td>
                        <td className="py-2.5">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-control font-mono text-xs font-semibold border font-tabular ${
                              isHigh
                                ? 'bg-threat-critical-bg text-threat-critical border-threat-critical-border'
                                : isMedium
                                ? 'bg-threat-suspicious-bg text-threat-suspicious border-threat-suspicious-border'
                                : 'bg-threat-clean-bg text-threat-clean border-threat-clean-border'
                            }`}
                          >
                            {att.abuse_score !== null ? `${att.abuse_score}%` : 'N/A'}
                          </span>
                        </td>
                        <td className="py-2.5 text-ink font-mono font-tabular">
                          {att.total_alert_count ?? 0}
                        </td>
                        <td className="py-2.5 pr-1 text-right">
                          <DefangButton ip={att.ip} />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Column: Recent Incident Stream (5 cols — hairline-divided list, no nested cards) */}
        <div className="lg:col-span-5 rounded-card border border-rule bg-paper-2 p-5 space-y-4 shadow-card">
          <div className="border-b border-rule pb-3">
            <h2 className="text-sm font-semibold text-ink">Recent Wazuh Security Logs</h2>
            <p className="text-xs text-muted mt-0.5">
              Live incoming events captured by detection rules
            </p>
          </div>

          <div className="divide-y divide-rule">
            {isLoading ? (
              <div className="py-8 text-center text-xs text-muted">Loading recent events…</div>
            ) : recentEvents.length === 0 ? (
              <div className="py-8 text-center text-xs text-muted">
                No recent events observed.
              </div>
            ) : (
              recentEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="py-3 first:pt-1 last:pb-1 space-y-1.5 hover:bg-paper-3/40 rounded-control px-2 -mx-2 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      href={`/ip/${encodeURIComponent(ev.ip)}`}
                      className="font-mono text-xs font-semibold text-accent hover:underline"
                    >
                      {ev.ip}
                    </Link>
                    <span className="text-[11px] text-muted font-mono font-tabular">
                      {new Date(ev.seen_at).toLocaleTimeString('id-ID', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-ink-2 font-medium truncate max-w-[190px]">
                      {ev.target_host || 'Unspecified Host'}
                    </span>
                    <span className="rounded-control bg-paper-3 px-2 py-0.5 text-[11px] font-medium text-ink-2 border border-rule">
                      {ev.alert_type || 'alert'}
                    </span>
                  </div>
                  <p
                    className="text-[11px] text-muted font-mono truncate"
                    title={ev.raw_summary ?? undefined}
                  >
                    {ev.raw_summary || ev.endpoint || 'Triggered detection rule'}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
