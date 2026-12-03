'use client';

import React, { useState } from 'react';
import { useParams } from 'next/navigation';
import type { IntelRow } from '@/lib/db';
import type { IpIntelEventRow } from '@/lib/mock-data';
import type { ScoreBreakdown } from '@/lib/scoring';
import type { IpSummary, TelemetryScope } from '@/lib/telemetry-aggregates';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import {
  Layers,
  RefreshCw,
  ChevronLeft,
  HelpCircle,
  Copy,
  Check,
  ArrowRight,
} from 'lucide-react';
import { copyTextToClipboard } from '@/lib/clipboard';
import ScoreGauge from '@/components/ScoreGauge';
import DefangButton from '@/components/DefangButton';
import MitreHeatmap from '@/components/MitreHeatmap';
import AttackTimeline from '@/components/AttackTimeline';
import EventsTable from '@/components/EventsTable';
import OutcomePanel from '@/components/OutcomePanel';

interface DetailResponse {
  found: boolean;
  intel: IntelRow;
  scoring: ScoreBreakdown;
  hasCriticalOutcome: boolean;
  relatedIps: IntelRow[];
  cacheFreshness: { ageDays: string; ttlDaysLeft: string } | null;
}

interface SummaryResponse extends IpSummary {
  scope: TelemetryScope;
}

export default function IpDetailPage() {
  const params = useParams();
  const rawIp = decodeURIComponent((params.ip as string) || '').trim();

  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState<{
    alertType?: string;
    outcome?: string;
    targetHost?: string;
  }>({});
  const [copiedIp, setCopiedIp] = useState(false);
  const [range, setRange] = useState(() => ({ days: 30, to: new Date().toISOString() }));
  const scopeParams = new URLSearchParams({
    from: new Date(Date.parse(range.to) - range.days * 86400000).toISOString(),
    to: range.to,
    ...(filters.alertType ? { alert_type: filters.alertType } : {}),
    ...(filters.outcome ? { outcome: filters.outcome } : {}),
    ...(filters.targetHost ? { target_host: filters.targetHost } : {}),
  }).toString();

  const {
    data: summaryData,
    error: summaryError,
    isLoading: isLoadingSummary,
  } = useQuery<SummaryResponse>({
    queryKey: ['ip-summary', rawIp, scopeParams],
    queryFn: async () => {
      const response = await fetch(
        `/api/ip/${encodeURIComponent(rawIp)}/summary?${scopeParams}`
      );
      if (!response.ok) throw new Error('Failed to retrieve scoped aggregates');
      return response.json();
    },
  });

  const {
    data: intelData,
    isLoading: isLoadingIntel,
    error: intelError,
  } = useQuery<DetailResponse>({
    queryKey: ['ip-intel', rawIp, scopeParams],
    queryFn: async () => {
      const res = await fetch(`/api/ip/${encodeURIComponent(rawIp)}?${scopeParams}`);
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to fetch intel');
      }
      return res.json();
    },
  });

  const {
    data: eventsData,
    isLoading: isLoadingEvents,
    error: eventsError,
  } = useQuery<{ events: IpIntelEventRow[]; total: number }>({
    queryKey: ['ip-events', rawIp, page, scopeParams],
    queryFn: async () => {
      const queryParams = new URLSearchParams({
        limit: '15',
        offset: ((page - 1) * 15).toString(),
        ...(filters.alertType ? { alert_type: filters.alertType } : {}),
        ...(filters.outcome ? { outcome: filters.outcome } : {}),
        ...(filters.targetHost ? { target_host: filters.targetHost } : {}),
      });
      const res = await fetch(
        `/api/ip/${encodeURIComponent(rawIp)}/events?${queryParams}&${scopeParams}`
      );
      if (!res.ok) throw new Error('Failed to load events');
      return res.json();
    },
  });

  async function handleCopyIp() {
    const success = await copyTextToClipboard(rawIp);
    if (success) {
      setCopiedIp(true);
      setTimeout(() => setCopiedIp(false), 2000);
    }
  }

  if (isLoadingIntel) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-24 text-center space-y-3 font-sans">
        <RefreshCw aria-hidden="true" className="mx-auto h-7 w-7 text-accent animate-spin" />
        <p className="text-xs text-muted">
          Loading intelligence telemetry for <span className="font-mono text-ink">{rawIp}</span>…
        </p>
      </div>
    );
  }

  if (intelError) {
    return (
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
        <div
          role="alert"
          className="rounded-card border border-threat-critical-border bg-threat-critical-bg p-5 text-sm text-threat-critical"
        >
          Unable to load intelligence: {intelError.message}. This is not an empty telemetry result.
        </div>
      </div>
    );
  }

  if (!intelData?.found) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 font-sans">
        <div className="rounded-card border border-rule bg-paper-2 p-8 text-center space-y-5 shadow-card">
          <div className="inline-flex p-3 rounded-control bg-mint-tint text-accent">
            <HelpCircle aria-hidden="true" className="h-8 w-8" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-bold text-ink">
              No Telemetry Recorded for <span className="font-mono">{rawIp}</span>
            </h1>
            <p className="text-sm text-muted max-w-md mx-auto">
              This IP address has not been observed in any local Wazuh alerts or cached in the
              PostgreSQL threat database.
            </p>
          </div>
          <div className="pt-2 flex flex-wrap justify-center gap-3">
            <Link
              href="/"
              className="inline-flex h-9 items-center gap-1.5 rounded-control border border-rule bg-paper-3 px-4 text-xs font-medium text-ink-2 hover:bg-paper-hover hover:text-ink whitespace-nowrap transition-colors"
            >
              <ChevronLeft aria-hidden="true" className="h-4 w-4 shrink-0" />
              <span>Return to Search</span>
            </Link>
            <Link
              href={`/investigate?mode=external&ip=${encodeURIComponent(rawIp)}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-control bg-accent px-4 text-xs font-semibold text-accent-ink hover:bg-accent-hover whitespace-nowrap transition-colors"
            >
              <span>Live Enrich Externally</span>
              <ArrowRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const intel = intelData.intel;
  const scoring = intelData.scoring;
  const freshness = intelData.cacheFreshness;
  const relatedIps = intelData.relatedIps || [];
  const events = eventsData?.events || [];
  const totalEvents = eventsData?.total || 0;

  const outcomeList = summaryData?.outcomes ?? [];
  const lastEvent = summaryData?.latestEvent;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Navigation Breadcrumb & Meta Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-rule">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-2 hover:text-accent transition-colors"
        >
          <ChevronLeft aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
          <span>Investigation Overview</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {freshness && (
            <span className="text-muted">
              Cached <span className="font-mono font-tabular">{freshness.ageDays}</span>d ago (
              <span className="font-mono font-tabular">{freshness.ttlDaysLeft}</span>d TTL)
            </span>
          )}
          <span className="rounded-pill bg-paper-3 px-2.5 py-0.5 text-xs font-medium text-ink-2 border border-rule">
            Source: {intel.reputation_source || 'PostgreSQL'}
          </span>
        </div>
      </div>

      {/* Critical Banner & Outcome Distribution */}
      {summaryError ? (
        <p role="alert" className="text-sm text-threat-critical">
          {summaryError.message}
        </p>
      ) : isLoadingSummary ? (
        <p role="status" className="text-xs text-muted">
          Loading scoped aggregates…
        </p>
      ) : (
        <OutcomePanel
          outcomes={outcomeList}
          hasCritical={summaryData?.hasCriticalOutcome ?? false}
        />
      )}

      <p className="text-xs text-muted">
        Selected UTC half-open interval:{' '}
        <span className="font-mono">
          {new Date(Date.parse(range.to) - range.days * 86400000).toISOString()}
        </span>{' '}
        &le; event time &lt; <span className="font-mono">{range.to}</span>. Summary and score cover
        all matching events, not the displayed page. Identity metadata below is all-time.
      </p>

      {/* Triage Command Header: IP Identity + Hairline-divided 3 Core Triage Anchors */}
      <div className="rounded-card border border-rule bg-paper-2 p-5 space-y-5 shadow-card">
        {/* Top: IP Headline & Attribution */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-rule pb-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-mono text-2xl sm:text-3xl font-bold tracking-tight text-ink font-tabular">
                {rawIp}
              </h1>
              <button
                type="button"
                onClick={handleCopyIp}
                title="Copy raw IP address"
                className="inline-flex items-center gap-1 rounded-control bg-paper-3 border border-rule px-2.5 py-1 text-xs font-medium text-ink-2 hover:bg-paper-hover hover:text-ink transition-colors whitespace-nowrap"
              >
                {copiedIp ? (
                  <Check aria-hidden="true" className="h-3.5 w-3.5 text-threat-clean shrink-0" />
                ) : (
                  <Copy aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                )}
                <span>{copiedIp ? 'Copied' : 'Raw'}</span>
              </button>
              <DefangButton ip={rawIp} />
            </div>

            <div className="flex flex-wrap items-center gap-2.5 text-xs text-ink-2">
              <span className="rounded-control bg-paper-3 px-2 py-0.5 font-mono text-ink border border-rule">
                {intel.country_code || 'XX'}
              </span>
              <span>{intel.geo_json?.country || 'Unknown Location'}</span>
              {intel.isp ? (
                <Link
                  href={`/providers/${encodeURIComponent(intel.isp)}`}
                  className="text-accent hover:underline font-medium"
                >
                  {intel.isp}
                </Link>
              ) : (
                <span className="text-muted">Unspecified ISP</span>
              )}
              {intel.geo_json?.as && (
                <span className="font-mono text-xs text-muted">{intel.geo_json.as}</span>
              )}
            </div>
          </div>

          {/* Quick Dates */}
          <div className="flex items-center gap-4 text-xs text-right text-ink-2">
            <div>
              <span className="text-[11px] text-muted block">First Seen</span>
              <span className="font-mono font-tabular text-ink font-medium">
                {intel.first_seen
                  ? new Date(intel.first_seen).toLocaleDateString('id-ID', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })
                  : 'Not observed'}
              </span>
            </div>
            <div className="border-l border-rule pl-4">
              <span className="text-[11px] text-muted block">Last Seen</span>
              <span className="font-mono font-tabular text-ink font-medium">
                {intel.last_seen
                  ? new Date(intel.last_seen).toLocaleDateString('id-ID', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })
                  : 'Not observed'}
              </span>
            </div>
          </div>
        </div>

        {/* 3 Most Searched Triage Pillars (Hairline-divided well, no nested cards) */}
        <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-rule rounded-control bg-paper-3">
          {/* Pillar 1: Abuse Confidence */}
          <div className="p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-ink">1. Abuse Confidence</span>
              <span
                className={`font-mono text-xs font-bold px-2 py-0.5 rounded-control border font-tabular ${
                  (intel.abuse_score ?? 0) >= 75
                    ? 'bg-threat-critical-bg text-threat-critical border-threat-critical-border'
                    : (intel.abuse_score ?? 0) >= 40
                    ? 'bg-threat-suspicious-bg text-threat-suspicious border-threat-suspicious-border'
                    : 'bg-threat-clean-bg text-threat-clean border-threat-clean-border'
                }`}
              >
                {intel.abuse_score !== null ? `${intel.abuse_score}% Confidence` : 'Not Evaluated'}
              </span>
            </div>
            <p className="text-xs text-ink-2">
              {typeof intel.reputation_json?.totalReports === 'number'
                ? `${intel.reputation_json.totalReports} global abuse reports across ${
                    intel.reputation_json.numDistinctUsers || 'multiple'
                  } contributors.`
                : 'AbuseIPDB reputation telemetry recorded in PostgreSQL.'}
            </p>
            <div className="text-xs text-muted">
              VirusTotal:{' '}
              <span className="font-mono text-ink-2">
                {intel.vt_malicious !== null
                  ? `${intel.vt_malicious} vendors malicious`
                  : 'Not evaluated'}
              </span>
            </div>
          </div>

          {/* Pillar 2: Last Incident Event */}
          <div className="p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-ink">2. Last Incident Event</span>
              <span className="font-mono font-tabular text-xs text-muted">
                {lastEvent
                  ? new Date(lastEvent.seen_at).toLocaleTimeString('id-ID', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : 'N/A'}
              </span>
            </div>
            {lastEvent ? (
              <div className="space-y-1">
                <div className="flex items-center gap-2 font-mono text-xs text-ink">
                  <span className="font-semibold text-threat-suspicious">
                    {lastEvent.alert_type}
                  </span>
                  <span className="text-ink-2 truncate">
                    {lastEvent.attack_subtype || 'general'}
                  </span>
                </div>
                <p
                  className="text-xs text-muted font-mono truncate"
                  title={lastEvent.raw_summary ?? undefined}
                >
                  {lastEvent.raw_summary || lastEvent.endpoint || 'Security rule triggered'}
                </p>
              </div>
            ) : (
              <p className="text-xs text-muted">No recent event log entries attached.</p>
            )}
            <div className="text-xs text-muted">
              Total Recorded Alerts:{' '}
              <span className="font-mono font-tabular text-ink font-semibold">
                {intel.total_alert_count ?? 0}
              </span>
            </div>
          </div>

          {/* Pillar 3: Targeted Hosts */}
          <div className="p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-ink">3. Targeted Hosts</span>
              <span className="font-mono font-tabular text-xs text-muted">
                {intel.target_hosts?.length || 0} Victim Host(s)
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {intel.target_hosts && intel.target_hosts.length > 0 ? (
                intel.target_hosts.map((host: string) => (
                  <span
                    key={host}
                    className="rounded-control bg-paper-2 border border-rule px-2 py-0.5 text-xs font-mono text-ink"
                  >
                    {host}
                  </span>
                ))
              ) : (
                <span className="text-xs text-muted">No specific internal hosts mapped.</span>
              )}
            </div>
            <div className="text-xs text-muted truncate">
              Probed Endpoints:{' '}
              <span className="font-mono text-ink-2">
                {intel.endpoints_targeted?.slice(0, 3).join(', ') || '/'}
              </span>
            </div>
          </div>
        </div>

        {/* Threat Verdict Engine Strip (Composite Score) */}
        <div className="border-t border-rule pt-4">
          <ScoreGauge scoring={scoring} />
        </div>
      </div>

      {/* Chronological Incident Timeline */}
      {!summaryError && !isLoadingSummary && (
        <AttackTimeline
          timeline={summaryData?.timeline ?? []}
          rangeDays={range.days}
          onRangeChange={(days) => {
            setRange({ days, to: new Date().toISOString() });
            setPage(1);
          }}
        />
      )}

      {/* MITRE ATT&CK Matrix Alignment */}
      <MitreHeatmap techniques={intel.mitre_tactics || []} />

      {/* Granular Telemetry Events Table */}
      <EventsTable
        events={events}
        total={totalEvents}
        page={page}
        limit={15}
        onPageChange={setPage}
        onFilterChange={(value) => {
          setFilters(value);
          setPage(1);
        }}
        error={eventsError?.message}
        loading={isLoadingEvents}
        availableHosts={intel.target_hosts || []}
      />

      {/* Related Threat Actors in Same Subnet or ASN */}
      {relatedIps.length > 0 && (
        <div className="rounded-card border border-rule bg-paper-2 p-5 space-y-4 shadow-card">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-rule pb-3">
            <div>
              <h3 className="text-sm font-semibold text-ink flex items-center gap-2">
                <Layers aria-hidden="true" className="h-4 w-4 text-accent shrink-0" />
                <span>Correlated Threat Actors (Same Subnet / ASN)</span>
              </h3>
              <p className="text-xs text-muted mt-0.5">
                Other adversarial IPs in local telemetry sharing the same network provider or CIDR
                range
              </p>
            </div>
            {intel.isp && (
              <Link
                href={`/providers/${encodeURIComponent(intel.isp)}`}
                className="text-xs font-medium text-accent hover:text-accent-hover transition-colors inline-flex items-center gap-1 whitespace-nowrap"
              >
                <span>Browse All {intel.isp} Threats</span>
                <ArrowRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
              </Link>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {relatedIps.map((rel: IntelRow) => {
              const relScore = rel.abuse_score ?? 0;
              const isRelHigh = relScore >= 75;
              return (
                <Link
                  key={rel.ip}
                  href={`/ip/${encodeURIComponent(rel.ip)}`}
                  className="rounded-control bg-paper-3 p-3.5 hover:bg-paper-hover transition-colors group space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-ink group-hover:text-accent group-hover:underline">
                      {rel.ip}
                    </span>
                    <span className="rounded-control bg-paper-2 px-1.5 py-0.5 text-[11px] font-mono text-ink-2 border border-rule">
                      {rel.country_code || 'XX'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-muted">
                    <span>
                      Alerts:{' '}
                      <span className="font-mono font-tabular text-ink">
                        {rel.total_alert_count}
                      </span>
                    </span>
                    <span
                      className={`font-semibold ${
                        isRelHigh ? 'text-threat-critical' : 'text-ink-2'
                      }`}
                    >
                      Score:{' '}
                      <span className="font-mono font-tabular">{rel.abuse_score ?? 0}</span>
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
