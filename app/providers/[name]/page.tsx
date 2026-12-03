'use client';

import React, { useState, useMemo, use } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  Building2,
  ArrowLeft,
  ShieldAlert,
  Activity,
  FileDown,
  Copy,
  Check,
  ExternalLink,
  Search,
  Server,
  Layers,
  AlertTriangle,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import DefangButton from '@/components/DefangButton';
import { copyTextToClipboard } from '@/lib/clipboard';
import type { IntelRow, ProviderSummary } from '@/lib/db';

type ProviderPageResponse = {
  provider: ProviderSummary;
  ips: IntelRow[];
  total: number;
  limit: number;
  offset: number;
  hasMore: boolean;
  attackTypes: { type: string; count: number }[];
  targetHosts: { host: string; count: number }[];
};

const EMPTY_IPS: IntelRow[] = [];

function observationDate(value: string | null): string {
  return value && Number.isFinite(Date.parse(value))
    ? new Date(value).toLocaleDateString('id-ID')
    : 'Unknown';
}

type SortOption = 'score_desc' | 'score_asc' | 'alerts_desc' | 'ip_asc' | 'last_seen_desc';

function ipToNumber(ip: string): number {
  const parts = ip.split('.').map(Number);
  if (parts.length === 4 && parts.every((p) => !isNaN(p))) {
    return (
      ((parts[0] << 24) >>> 0) +
      ((parts[1] << 16) >>> 0) +
      ((parts[2] << 8) >>> 0) +
      (parts[3] >>> 0)
    );
  }
  return 0;
}

export default function ProviderDetailPage(props: { params: Promise<{ name: string }> }) {
  const params = use(props.params);
  const providerName = decodeURIComponent(params.name || '');

  const [offset, setOffset] = useState(0);
  const limit = 100;
  const [copied, setCopied] = useState(false);
  const [ipFilter, setIpFilter] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('score_desc');

  const { data, isLoading, isError } = useQuery<ProviderPageResponse>({
    queryKey: ['provider-detail', providerName, limit, offset],
    queryFn: async () => {
      const res = await fetch(
        `/api/providers/${encodeURIComponent(providerName)}?limit=${limit}&offset=${offset}`
      );
      if (!res.ok) throw new Error('Failed to load provider details');
      return res.json();
    },
  });

  const provider = data?.provider;
  const attackTypes = data?.attackTypes || [];
  const targetHosts = data?.targetHosts || [];
  const rawIps = data?.ips ?? EMPTY_IPS;

  const processedIps = useMemo(() => {
    const list = rawIps.filter((item) => {
      if (!ipFilter) return true;
      const term = ipFilter.toLowerCase();
      return (
        item.ip.toLowerCase().includes(term) ||
        (item.attack_types && item.attack_types.some((t: string) => t.toLowerCase().includes(term)))
      );
    });

    return list.sort((a, b) => {
      switch (sortBy) {
        case 'score_desc':
          return (b.abuse_score ?? 0) - (a.abuse_score ?? 0);
        case 'score_asc':
          return (a.abuse_score ?? 0) - (b.abuse_score ?? 0);
        case 'alerts_desc':
          return (b.total_alert_count ?? 0) - (a.total_alert_count ?? 0);
        case 'ip_asc':
          return ipToNumber(a.ip) - ipToNumber(b.ip);
        case 'last_seen_desc':
          return (
            (b.last_seen ? Date.parse(b.last_seen) : -Infinity) -
            (a.last_seen ? Date.parse(a.last_seen) : -Infinity)
          );
        default:
          return 0;
      }
    });
  }, [rawIps, ipFilter, sortBy]);

  async function handleCopyPageIps() {
    if (!processedIps.length) return;
    const text = processedIps.map((i) => i.ip).join('\n');
    try {
      const success = await copyTextToClipboard(text);
      if (success) {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch (err) {
      console.error('Failed to copy to clipboard', err);
    }
  }

  function getScoreBadge(score: number | null) {
    if (score === null) return <span className="text-muted">N/A</span>;
    const val = score;
    if (val >= 75) {
      return (
        <span className="rounded-control bg-threat-critical-bg px-2 py-0.5 text-xs font-mono font-bold text-threat-critical border border-threat-critical-border font-tabular">
          {val}%
        </span>
      );
    }
    if (val >= 40) {
      return (
        <span className="rounded-control bg-threat-suspicious-bg px-2 py-0.5 text-xs font-mono font-bold text-threat-suspicious border border-threat-suspicious-border font-tabular">
          {val}%
        </span>
      );
    }
    return (
      <span className="rounded-control bg-threat-clean-bg px-2 py-0.5 text-xs font-mono font-bold text-threat-clean border border-threat-clean-border font-tabular">
        {val}%
      </span>
    );
  }

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-24 flex flex-col items-center justify-center space-y-3 text-xs text-muted">
        <Activity aria-hidden="true" className="h-6 w-6 text-accent animate-spin" />
        <span>Correlating provider telemetry &amp; historical indicators…</span>
      </div>
    );
  }

  if (isError || !provider) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 space-y-4 font-sans">
        <Link
          href="/providers"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-2 hover:text-accent transition-colors"
        >
          <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
          <span>Back to Providers Directory</span>
        </Link>
        <div
          role="alert"
          className="rounded-card border border-threat-critical-border bg-threat-critical-bg p-8 text-center text-threat-critical space-y-3"
        >
          <AlertTriangle aria-hidden="true" className="h-8 w-8 mx-auto" />
          <h2 className="text-base font-bold">
            {isError ? 'Failed to load provider details' : 'Provider Not Found'}
          </h2>
          <p className="text-xs text-ink-2 max-w-md mx-auto">
            {isError
              ? 'The request failed. Please retry; this is not evidence of an empty provider roster.'
              : `No indicators currently mapped to network provider "${providerName}".`}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Navigation & Metadata Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-rule">
        <Link
          href="/providers"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-2 hover:text-accent transition-colors"
        >
          <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
          <span>Back to Provider Directory</span>
        </Link>
        <span className="text-xs text-muted">
          Last Active:{' '}
          <span className="font-mono text-ink-2">{observationDate(provider.last_seen)}</span>
        </span>
      </div>

      {/* Provider Dossier Header */}
      <div className="rounded-card border border-rule bg-paper-2 p-6 space-y-5 shadow-card font-sans">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-pill bg-mint-tint px-2.5 py-0.5 text-xs font-medium text-accent inline-flex items-center gap-1.5">
                <Building2 aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                <span>ASN &amp; ISP Attribution</span>
              </span>
              {provider.countries?.map((c: string) => (
                <span
                  key={c}
                  className="rounded-control bg-paper-3 px-2 py-0.5 text-xs font-mono text-ink-2 border border-rule"
                >
                  {c}
                </span>
              ))}
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold text-ink tracking-tight">
              {provider.isp}
            </h1>

            {provider.asns?.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <span className="text-xs text-muted">Autonomous Systems:</span>
                {provider.asns.map((asn: string) => (
                  <span
                    key={asn}
                    className="rounded-control bg-paper-3 px-2 py-0.5 text-xs font-mono text-ink-2 border border-rule"
                  >
                    {asn}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Quick Actions Bar */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyPageIps}
              className="inline-flex h-9 items-center gap-1.5 rounded-control border border-rule bg-paper-3 px-3 text-xs font-medium text-ink-2 hover:bg-paper-hover hover:text-ink disabled:opacity-45 whitespace-nowrap transition-colors"
              title="Copy visible IPs on this page only"
              disabled={!processedIps.length}
            >
              {copied ? (
                <Check aria-hidden="true" className="h-3.5 w-3.5 text-threat-clean shrink-0" />
              ) : (
                <Copy aria-hidden="true" className="h-3.5 w-3.5 text-muted shrink-0" />
              )}
              <span>{copied ? 'Copied' : `Copy page (${processedIps.length})`}</span>
            </button>

            {/* Blocklist Export Downloads */}
            <div className="inline-flex rounded-control border border-rule bg-paper-3 p-0.5 text-xs font-medium">
              <a
                href={`/api/providers/${encodeURIComponent(provider.isp)}/export?format=cdb`}
                download
                className="px-3 py-1.5 text-ink-2 hover:text-ink hover:bg-paper-2 rounded-control transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                title="Download Wazuh CDB-list format"
              >
                <FileDown aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                <span>Wazuh CDB</span>
              </a>
              <a
                href={`/api/providers/${encodeURIComponent(provider.isp)}/export?format=csv`}
                download
                className="px-3 py-1.5 text-ink-2 hover:text-ink hover:bg-paper-2 rounded-control transition-colors whitespace-nowrap"
              >
                CSV
              </a>
              <a
                href={`/api/providers/${encodeURIComponent(provider.isp)}/export?format=txt`}
                download
                className="px-3 py-1.5 text-ink-2 hover:text-ink hover:bg-paper-2 rounded-control transition-colors whitespace-nowrap"
              >
                TXT
              </a>
            </div>
          </div>
        </div>

        {/* Hairline-divided Aggregate KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-rule rounded-control bg-paper-3">
          <div className="p-3.5 space-y-0.5">
            <span className="text-xs text-muted block">Attributed IPs (all time)</span>
            <p className="font-mono text-xl font-bold text-ink font-tabular">{provider.ip_count}</p>
          </div>

          <div className="p-3.5 space-y-0.5">
            <span className="text-xs text-muted block">Cumulative Alerts</span>
            <p className="font-mono text-xl font-bold text-ink font-tabular">
              {provider.total_alerts}
            </p>
          </div>

          <div className="p-3.5 space-y-0.5">
            <span className="text-xs text-muted block">Avg Abuse Confidence</span>
            <p className="font-mono text-xl font-bold text-threat-suspicious font-tabular">
              {provider.avg_abuse_score == null ? 'N/A' : `${provider.avg_abuse_score}%`}
            </p>
          </div>

          <div className="p-3.5 space-y-0.5">
            <span className="text-xs text-muted block">Peak Threat Score</span>
            <p className="font-mono text-xl font-bold text-threat-critical font-tabular">
              {provider.max_abuse_score == null ? 'N/A' : `${provider.max_abuse_score}%`}
            </p>
          </div>
        </div>
      </div>

      {/* Two-Column Telemetry: Attack Vectors & Targeted Assets */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Attack Vectors */}
        <div className="rounded-card border border-rule bg-paper-2 p-5 space-y-4 font-sans shadow-card">
          <div className="border-b border-rule pb-3">
            <h3 className="text-sm font-semibold text-ink flex items-center gap-2">
              <ShieldAlert aria-hidden="true" className="h-4 w-4 text-threat-critical shrink-0" />
              <span>Attack Vectors From This Provider</span>
            </h3>
            <p className="text-xs text-muted mt-0.5">
              Tactics and exploit techniques originating from this network
            </p>
          </div>

          {attackTypes.length === 0 ? (
            <p className="text-xs text-muted py-4">No specific exploit categories identified yet.</p>
          ) : (
            <div className="space-y-3">
              {attackTypes.map((item) => {
                const max = attackTypes[0]?.count || 1;
                const ratio = Math.min(1, Math.max(0.02, item.count / max));
                return (
                  <div key={item.type} className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="text-ink-2 font-medium">{item.type}</span>
                      <span className="text-ink font-semibold">
                        <span className="font-mono font-tabular">{item.count}</span> IPs
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-pill bg-paper-3 overflow-hidden">
                      <div
                        className="h-full w-full origin-left bg-threat-critical-bar transition-transform duration-300"
                        style={{ transform: `scaleX(${ratio})` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Targeted Hosts */}
        <div className="rounded-card border border-rule bg-paper-2 p-5 space-y-4 font-sans shadow-card">
          <div className="border-b border-rule pb-3">
            <h3 className="text-sm font-semibold text-ink flex items-center gap-2">
              <Server aria-hidden="true" className="h-4 w-4 text-accent shrink-0" />
              <span>Targeted Internal Assets</span>
            </h3>
            <p className="text-xs text-muted mt-0.5">
              Local machines &amp; endpoints probed by this ISP
            </p>
          </div>

          {targetHosts.length === 0 ? (
            <p className="text-xs text-muted py-4">No internal host telemetry recorded.</p>
          ) : (
            <div className="divide-y divide-rule rounded-control bg-paper-3 px-3.5">
              {targetHosts.map((h) => (
                <div
                  key={h.host}
                  className="flex items-center justify-between py-2.5 text-xs"
                >
                  <span className="font-mono text-ink font-semibold">{h.host}</span>
                  <span className="text-ink-2">
                    <span className="font-mono font-tabular">{h.count}</span> IPs targeting
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Complete IP Roster Table with Multi-Attribute Sorting */}
      <div className="rounded-card border border-rule bg-paper-2 p-5 space-y-4 font-sans shadow-card">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-rule pb-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold text-ink flex items-center gap-2">
                <Layers aria-hidden="true" className="h-4 w-4 text-accent shrink-0" />
                <span>Attributed Threat Indicators</span>
              </h3>
              <span className="rounded-pill bg-paper-3 px-2.5 py-0.5 text-xs font-medium text-ink-2 border border-rule">
                <span className="font-mono font-tabular">{processedIps.length}</span> visible on
                page; <span className="font-mono font-tabular">{data?.total ?? 0}</span> IPs total
              </span>
            </div>
            <p className="text-xs text-muted mt-0.5">
              All-time attribution for {provider.isp}. Filtering, sorting and copying affect this
              page only.
            </p>
          </div>

          {/* Controls: Filter + Sort */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Sort Selector */}
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-muted flex items-center gap-1">
                <ArrowUpDown aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                <span>Sort page:</span>
              </span>
              <select
                aria-label="Sort page"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="h-8 rounded-control border border-field-border bg-paper px-2.5 text-xs text-ink"
              >
                <option value="score_desc">Malicious Score (High to Low)</option>
                <option value="score_asc">Malicious Score (Low to High)</option>
                <option value="alerts_desc">Alert Volume (Highest)</option>
                <option value="ip_asc">IP Address / Octet Range</option>
                <option value="last_seen_desc">Last Observed Date</option>
              </select>
            </div>

            {/* Quick Text Filter */}
            <div className="relative w-full sm:w-56">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted"
              />
              <input
                type="text"
                value={ipFilter}
                onChange={(e) => setIpFilter(e.target.value)}
                placeholder="Filter this page: IP or attack type…"
                aria-label="Filter this page"
                className="h-8 w-full rounded-control border border-field-border bg-paper pl-8 pr-3 font-mono text-xs text-ink placeholder:font-sans placeholder:text-muted focus:border-accent"
              />
            </div>
          </div>
        </div>

        {/* IP Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-rule text-muted font-medium">
                <th scope="col" className="py-2.5 px-3">
                  IP Address
                </th>
                <th scope="col" className="py-2.5 px-3">
                  Abuse Score
                </th>
                <th scope="col" className="py-2.5 px-3">
                  VirusTotal
                </th>
                <th scope="col" className="py-2.5 px-3">
                  Alerts
                </th>
                <th scope="col" className="py-2.5 px-3">
                  Attack Categories
                </th>
                <th scope="col" className="py-2.5 px-3">
                  Last Seen
                </th>
                <th scope="col" className="py-2.5 px-3 text-right">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rule text-ink-2">
              {processedIps.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-muted">
                    No IP addresses found matching active filter.
                  </td>
                </tr>
              ) : (
                processedIps.map((row) => (
                  <tr key={row.ip} className="hover:bg-paper-3/60 transition-colors">
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/ip/${encodeURIComponent(row.ip)}`}
                          className="font-mono font-bold text-ink hover:text-accent hover:underline"
                        >
                          {row.ip}
                        </Link>
                        <DefangButton ip={row.ip} />
                      </div>
                    </td>
                    <td className="py-3 px-3">{getScoreBadge(row.abuse_score)}</td>
                    <td className="py-3 px-3">
                      {row.vt_malicious !== null ? (
                        <span
                          className={`font-medium ${
                            row.vt_malicious >= 5 ? 'text-threat-critical' : 'text-ink-2'
                          }`}
                        >
                          <span className="font-mono font-tabular">{row.vt_malicious}</span> detections
                        </span>
                      ) : (
                        <span className="text-muted">N/A</span>
                      )}
                    </td>
                    <td className="py-3 px-3 font-mono font-medium text-ink font-tabular">
                      {row.total_alert_count ?? 0}
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex flex-wrap gap-1 max-w-xs">
                        {row.attack_types?.slice(0, 2).map((t: string) => (
                          <span
                            key={t}
                            className="rounded-control bg-paper-3 px-1.5 py-0.5 text-[11px] text-ink-2 border border-rule"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-3 px-3 font-mono text-muted text-[11px] font-tabular">
                      {observationDate(row.last_seen)}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <Link
                        href={`/ip/${encodeURIComponent(row.ip)}`}
                        className="inline-flex items-center gap-1 text-accent hover:text-accent-hover transition-colors text-xs font-medium whitespace-nowrap"
                      >
                        <span>Investigate</span>
                        <ExternalLink aria-hidden="true" className="h-3 w-3 shrink-0" />
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Styled Pagination Footer */}
        <nav
          aria-label="Provider roster pagination"
          className="flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-3 text-xs text-muted"
        >
          <span>
            Page{' '}
            <span className="font-mono font-tabular text-ink">
              {Math.floor(offset / limit) + 1}
            </span>{' '}
            (<span className="font-mono font-tabular text-ink">{data?.total ?? 0}</span> IPs total)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={offset === 0}
              onClick={() => {
                setOffset(Math.max(0, offset - limit));
                setCopied(false);
              }}
              className="inline-flex h-8 items-center gap-1 rounded-control border border-rule bg-paper-3 px-3 font-medium text-ink-2 hover:bg-paper-hover hover:text-ink disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap transition-colors"
            >
              <ChevronLeft aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
              <span>Previous page</span>
            </button>
            <button
              type="button"
              disabled={!data?.hasMore}
              onClick={() => {
                setOffset(offset + limit);
                setCopied(false);
              }}
              className="inline-flex h-8 items-center gap-1 rounded-control border border-rule bg-paper-3 px-3 font-medium text-ink-2 hover:bg-paper-hover hover:text-ink disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap transition-colors"
            >
              <span>Next page</span>
              <ChevronRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
            </button>
          </div>
        </nav>
      </div>
    </div>
  );
}
