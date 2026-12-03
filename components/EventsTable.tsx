'use client';

import React, { useState } from 'react';
import { IpIntelEventRow } from '@/lib/mock-data';
import { isCriticalOutcome } from '@/lib/scoring';
import {
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  CheckCircle,
  HelpCircle,
  AlertCircle,
} from 'lucide-react';

export default function EventsTable({
  events,
  total,
  page,
  limit,
  onPageChange,
  onFilterChange,
  availableHosts = [],
  error,
  loading = false,
}: {
  events: IpIntelEventRow[];
  total: number;
  page: number;
  limit: number;
  onPageChange: (newPage: number) => void;
  onFilterChange: (filters: { alertType?: string; outcome?: string; targetHost?: string }) => void;
  availableHosts?: string[];
  error?: string;
  loading?: boolean;
}) {
  const [expandedRow, setExpandedRow] = useState<number | null>(null);
  const [selectedType, setSelectedType] = useState<string>('');
  const [selectedHost, setSelectedHost] = useState<string>('');
  const [selectedOutcome, setSelectedOutcome] = useState<string>('');

  const totalPages = Math.ceil(total / limit) || 1;

  function handleFilter(type: string, host: string, outcome: string) {
    setSelectedType(type);
    setSelectedHost(host);
    setSelectedOutcome(outcome);
    onPageChange(1);
    setExpandedRow(null);
    onFilterChange({
      alertType: type || undefined,
      targetHost: host || undefined,
      outcome: outcome || undefined,
    });
  }

  function getOutcomeBadge(outcome?: string | null) {
    if (!outcome) {
      return (
        <span className="inline-flex items-center gap-1 rounded-control bg-paper-3 px-2 py-0.5 text-xs text-muted">
          <HelpCircle aria-hidden="true" className="h-3 w-3 shrink-0" />
          <span>unspecified</span>
        </span>
      );
    }
    const clean = outcome.toLowerCase();
    if (isCriticalOutcome(clean)) {
      return (
        <span className="inline-flex items-center gap-1 rounded-control border border-threat-critical-border bg-threat-critical-bg px-2 py-0.5 text-xs font-semibold text-threat-critical">
          <AlertCircle aria-hidden="true" className="h-3 w-3 shrink-0" />
          <span>{clean}</span>
        </span>
      );
    }
    if (['blocked', 'denied', 'dropped', 'filtered', '403'].some((s) => clean.includes(s))) {
      return (
        <span className="inline-flex items-center gap-1 rounded-control border border-threat-clean-border bg-threat-clean-bg px-2 py-0.5 text-xs font-medium text-threat-clean">
          <CheckCircle aria-hidden="true" className="h-3 w-3 shrink-0" />
          <span>{clean}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-control border border-threat-suspicious-border bg-threat-suspicious-bg px-2 py-0.5 text-xs font-medium text-threat-suspicious">
        <span>{clean}</span>
      </span>
    );
  }

  return (
    <div className="rounded-card border border-rule bg-paper-2 p-5 space-y-4 font-sans shadow-card">
      {/* Table Header and Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-rule pb-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-ink">Granular Incident Logs</h3>
            <span className="rounded-pill bg-paper-3 px-2.5 py-0.5 text-xs font-medium text-ink-2 border border-rule">
              <span className="font-mono font-tabular">{total}</span> Total Logs
            </span>
          </div>
          <p className="text-xs text-muted mt-0.5">
            Per-alert incident audit trail captured from Wazuh detection rules
          </p>
        </div>

        {/* Filter Selects */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            aria-label="Filter by alert type"
            value={selectedType}
            onChange={(e) => handleFilter(e.target.value, selectedHost, selectedOutcome)}
            className="h-8 rounded-control border border-field-border bg-paper px-2.5 text-xs text-ink"
          >
            <option value="">All Alert Types</option>
            <option value="attack">attack</option>
            <option value="system">system</option>
          </select>

          {availableHosts.length > 0 && (
            <select
              aria-label="Filter by target host"
              value={selectedHost}
              onChange={(e) => handleFilter(selectedType, e.target.value, selectedOutcome)}
              className="h-8 rounded-control border border-field-border bg-paper px-2.5 text-xs text-ink"
            >
              <option value="">All Target Hosts</option>
              {availableHosts.map((h) => (
                <option key={h} value={h}>
                  {h}
                </option>
              ))}
            </select>
          )}

          <select
            aria-label="Filter by outcome"
            value={selectedOutcome}
            onChange={(e) => handleFilter(selectedType, selectedHost, e.target.value)}
            className="h-8 rounded-control border border-field-border bg-paper px-2.5 text-xs text-ink"
          >
            <option value="">All Outcomes</option>
            <option value="blocked">blocked</option>
            <option value="failed">failed</option>
            <option value="success">success</option>
          </select>
        </div>
      </div>

      {/* Events Table */}
      {error ? (
        <div
          role="alert"
          className="rounded-control border border-threat-critical-border bg-threat-critical-bg p-3 text-xs text-threat-critical"
        >
          {error}
        </div>
      ) : loading ? (
        <p role="status" className="py-8 text-center text-xs text-muted">
          Loading evidence…
        </p>
      ) : events.length === 0 ? (
        <div className="py-12 text-center text-xs text-muted">
          No alert events found matching the active criteria.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-rule text-xs font-medium text-muted">
                <th scope="col" className="pb-2.5 pl-2">
                  Time (UTC)
                </th>
                <th scope="col" className="pb-2.5">
                  Classification
                </th>
                <th scope="col" className="pb-2.5">
                  MITRE
                </th>
                <th scope="col" className="pb-2.5">
                  Target Host
                </th>
                <th scope="col" className="pb-2.5">
                  Endpoint
                </th>
                <th scope="col" className="pb-2.5">
                  Outcome
                </th>
                <th scope="col" className="pb-2.5 pr-2 text-right">
                  Details
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rule">
              {events.map((ev) => {
                const isExpanded = expandedRow === ev.id;
                return (
                  <React.Fragment key={ev.id}>
                    <tr
                      className={`hover:bg-paper-3/60 transition-colors cursor-pointer ${
                        isExpanded ? 'bg-paper-3/70' : ''
                      }`}
                      onClick={() => setExpandedRow(isExpanded ? null : ev.id)}
                    >
                      <td className="py-2.5 pl-2 font-mono text-ink-2 whitespace-nowrap text-[11px] font-tabular">
                        {new Date(ev.seen_at).toLocaleString('id-ID', {
                          timeZone: 'UTC',
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </td>
                      <td className="py-2.5">
                        <div className="flex flex-col">
                          <span className="font-mono text-ink font-semibold">
                            {ev.alert_type || 'N/A'}
                          </span>
                          <span className="text-[11px] text-muted">
                            {ev.attack_subtype || 'general'}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5">
                        <div className="flex flex-wrap gap-1">
                          {ev.mitre && ev.mitre.length > 0 ? (
                            ev.mitre.map((m) => (
                              <span
                                key={m}
                                className="rounded-control bg-threat-suspicious-bg border border-threat-suspicious-border px-1.5 py-0.5 text-[11px] font-mono text-threat-suspicious"
                              >
                                {m}
                              </span>
                            ))
                          ) : (
                            <span className="text-xs text-muted">-</span>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 text-ink-2 text-xs">
                        {ev.target_host || 'Unknown'}
                      </td>
                      <td
                        className="py-2.5 max-w-[200px] truncate font-mono text-ink-2 text-[11px]"
                        title={ev.endpoint || ''}
                      >
                        {ev.endpoint || '/'}
                      </td>
                      <td className="py-2.5">{getOutcomeBadge(ev.outcome)}</td>
                      <td className="py-2.5 pr-2 text-right">
                        <button
                          type="button"
                          aria-label={`Toggle evidence for event ${ev.id}`}
                          aria-expanded={isExpanded}
                          onClick={(e) => {
                            e.stopPropagation();
                            setExpandedRow(isExpanded ? null : ev.id);
                          }}
                          className="p-1 rounded-control text-muted hover:text-ink transition-colors"
                        >
                          {isExpanded ? (
                            <ChevronUp aria-hidden="true" className="h-4 w-4" />
                          ) : (
                            <ChevronDown aria-hidden="true" className="h-4 w-4" />
                          )}
                        </button>
                      </td>
                    </tr>

                    {/* Expandable row with plain text raw_summary */}
                    {isExpanded && (
                      <tr className="bg-paper-3/50">
                        <td colSpan={7} className="p-3.5">
                          <div className="rounded-control bg-paper-3 p-3.5 space-y-2 border border-rule">
                            <div className="flex items-center justify-between text-xs font-semibold text-ink-2">
                              <span>Raw Alert Summary &amp; Forensic Evidence</span>
                              <span className="text-[11px] text-muted">
                                Event ID #<span className="font-mono font-tabular">{ev.id}</span>
                              </span>
                            </div>
                            {/* Strictly plain text rendering - NO innerHTML */}
                            <pre className="whitespace-pre-wrap font-mono text-[11px] text-ink max-h-48 overflow-y-auto leading-relaxed select-text bg-paper p-3 rounded-control border border-rule">
                              {ev.raw_summary || 'No raw summary log attached for this alert event.'}
                            </pre>
                            {ev.endpoint && (
                              <div className="text-xs text-ink-2">
                                <span className="font-semibold text-ink">
                                  Targeted Resource / URL:
                                </span>{' '}
                                <code className="text-accent font-mono">{ev.endpoint}</code>
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-3 text-xs text-muted">
        <span>
          Showing page <span className="font-mono font-tabular text-ink">{page}</span> of{' '}
          <span className="font-mono font-tabular text-ink">{totalPages}</span> ({total} events)
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onPageChange(Math.max(1, page - 1))}
            disabled={page <= 1}
            className="inline-flex h-8 items-center gap-1 rounded-control border border-rule bg-paper-3 px-3 text-xs font-medium text-ink-2 hover:bg-paper-hover hover:text-ink disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap transition-colors"
          >
            <ChevronLeft aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
            <span>Prev</span>
          </button>
          <button
            type="button"
            onClick={() => onPageChange(Math.min(totalPages, page + 1))}
            disabled={page >= totalPages}
            className="inline-flex h-8 items-center gap-1 rounded-control border border-rule bg-paper-3 px-3 text-xs font-medium text-ink-2 hover:bg-paper-hover hover:text-ink disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap transition-colors"
          >
            <span>Next</span>
            <ChevronRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
          </button>
        </div>
      </div>
    </div>
  );
}
