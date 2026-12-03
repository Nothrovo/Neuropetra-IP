'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  HelpCircle,
  Download,
  Copy,
  Check,
} from 'lucide-react';
import { copyTextToClipboard } from '@/lib/clipboard';
import {
  exportInvestigationResults,
  investigationFreshness,
  isLocalIndicator,
  isPersistenceWarning,
  sortInvestigationResults,
  type InvestigationResult,
} from './investigation-state';

export default function InvestigationResults({
  results,
  selected,
  onSelectionChange,
  disabled,
  canExport,
}: {
  results: InvestigationResult[];
  selected: string[];
  onSelectionChange: (selected: string[]) => void;
  disabled: boolean;
  canExport: boolean;
}) {
  const [format, setFormat] = useState<'csv' | 'tsv' | 'md' | 'alpha' | 'charlie'>('csv');
  const [scope, setScope] = useState<'all' | 'selected'>('all');
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState('');

  const sortedResults = useMemo(() => sortInvestigationResults(results), [results]);
  const exportRows =
    scope === 'selected'
      ? sortedResults.filter((row) => selected.includes(row.ip))
      : sortedResults;
  const toggle = (ip: string) =>
    onSelectionChange(
      selected.includes(ip) ? selected.filter((value) => value !== ip) : [...selected, ip]
    );

  const exportDisabled = disabled || !canExport || !exportRows.length;
  const content = () => exportInvestigationResults(exportRows, format);

  const copySpecificFormat = async (targetFormat: 'tsv' | 'md', label: string) => {
    if (exportDisabled) return;
    try {
      const text = exportInvestigationResults(exportRows, targetFormat);
      const success = await copyTextToClipboard(text);
      if (success) {
        setNotice(`Copied ${label} to clipboard.`);
        setTimeout(() => setNotice(''), 3000);
      } else {
        setNotice('Clipboard unavailable.');
      }
    } catch {
      setNotice('Clipboard unavailable.');
    }
  };

  const renderVerdictBadge = (row: InvestigationResult) => {
    if (isLocalIndicator(row)) {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-control border border-rule bg-paper-3 px-2 py-0.5 text-xs font-medium text-ink-2">
          <HelpCircle aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
          <span>Local</span>
          <span className="sr-only"> / Local</span>
        </span>
      );
    }

    const verdict = row.verdict ?? 'Unknown';
    const score = row.compositeScore ?? row.abuseScore;

    if (verdict === 'Malicious') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-control border border-threat-critical-border bg-threat-critical-bg px-2.5 py-1 text-xs font-semibold text-threat-critical">
          <AlertTriangle aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
          <span>Malicious ({score != null ? `${score}%` : 'Unknown'})</span>
          <span className="sr-only"> / {verdict}</span>
        </span>
      );
    }

    if (verdict === 'Suspicious') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-control border border-threat-suspicious-border bg-threat-suspicious-bg px-2.5 py-1 text-xs font-semibold text-threat-suspicious">
          <AlertCircle aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
          <span>Suspicious ({score != null ? `${score}%` : 'Unknown'})</span>
          <span className="sr-only"> / {verdict}</span>
        </span>
      );
    }

    if (verdict === 'Low risk') {
      const isZero = score === 0 || score == null;
      const label = isZero ? 'Benign' : 'Low risk';
      return (
        <span className="inline-flex items-center gap-1.5 rounded-control border border-threat-clean-border bg-threat-clean-bg px-2.5 py-1 text-xs font-semibold text-threat-clean">
          <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
          <span>
            {label} ({score != null ? `${score}%` : '0%'})
          </span>
          <span className="sr-only"> / {verdict}</span>
        </span>
      );
    }

    return (
      <span className="inline-flex items-center gap-1.5 rounded-control border border-rule bg-paper-3 px-2 py-0.5 text-xs font-medium text-muted">
        <HelpCircle aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
        <span>Unknown</span>
        <span className="sr-only"> / Unknown</span>
      </span>
    );
  };

  const renderStatusBadge = (row: InvestigationResult) => {
    if (isLocalIndicator(row)) {
      return (
        <span className="rounded-control bg-paper-3 px-2 py-0.5 text-[11px] font-medium text-ink-2 border border-rule">
          Local
        </span>
      );
    }
    if (row.found === false) {
      return (
        <span className="rounded-control bg-paper-3 px-2 py-0.5 text-[11px] font-medium text-muted border border-rule">
          Local miss
        </span>
      );
    }
    if (row.status === 'enriched') {
      return (
        <span className="rounded-control bg-mint-tint px-2 py-0.5 text-[11px] font-medium text-accent border border-rule-strong">
          enriched
        </span>
      );
    }
    if (row.status === 'cached') {
      return (
        <span className="rounded-control bg-threat-low-bg px-2 py-0.5 text-[11px] font-medium text-threat-low border border-threat-low-border">
          cached
        </span>
      );
    }
    if (row.found) {
      return (
        <span className="rounded-control bg-threat-clean-bg px-2 py-0.5 text-[11px] font-medium text-threat-clean border border-threat-clean-border">
          Local hit
        </span>
      );
    }
    return (
      <span className="rounded-control bg-paper-3 px-2 py-0.5 text-[11px] font-medium text-muted border border-rule">
        {row.status ?? 'Unknown'}
      </span>
    );
  };

  return (
    <section className="space-y-4" aria-label="Investigation results">
      {/* Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-3">
        <div className="flex items-center gap-2.5">
          <h2 className="text-base font-semibold text-ink">Investigation Results</h2>
          <span className="rounded-pill bg-mint-tint px-2.5 py-0.5 text-xs font-medium text-accent">
            <span className="font-mono font-tabular">{results.length}</span> indicators
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label className="flex items-center gap-1.5 text-ink-2">
            <span>Format</span>
            <select
              aria-label="Export format"
              value={format}
              onChange={(e) => setFormat(e.target.value as typeof format)}
              className="h-8 rounded-control border border-field-border bg-paper-2 px-2.5 text-ink"
            >
              <option value="csv">CSV (.csv)</option>
              <option value="tsv">TSV / Excel (.tsv)</option>
              <option value="md">IoC Report Markdown (.md)</option>
              <option value="alpha">Alpha IoC Markdown (.md)</option>
              <option value="charlie">Charlie IoC Markdown (.md)</option>
            </select>
          </label>

          <label className="flex items-center gap-1.5 text-ink-2">
            <span>Scope</span>
            <select
              aria-label="Export scope"
              value={scope}
              onChange={(e) => setScope(e.target.value as typeof scope)}
              className="h-8 rounded-control border border-field-border bg-paper-2 px-2.5 text-ink"
            >
              <option value="all">All results</option>
              <option value="selected">Selected ({selected.length})</option>
            </select>
          </label>

          {/* Quick Copy Buttons */}
          <div className="inline-flex rounded-control border border-rule bg-paper-3 p-0.5">
            <button
              type="button"
              disabled={exportDisabled}
              onClick={() => copySpecificFormat('tsv', 'TSV')}
              className="rounded-control px-2.5 py-1 text-xs font-medium text-ink-2 hover:bg-paper-2 hover:text-ink disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap transition-colors"
              title="Copy as TSV for Excel / Spreadsheet paste"
            >
              Copy TSV
            </button>
            <button
              type="button"
              disabled={exportDisabled}
              onClick={() => copySpecificFormat('md', 'IoC Markdown Report')}
              className="rounded-control px-2.5 py-1 text-xs font-medium text-ink-2 hover:bg-paper-2 hover:text-ink disabled:opacity-45 disabled:cursor-not-allowed border-l border-rule whitespace-nowrap transition-colors"
              title="Copy as formatted IoC Markdown Report table"
            >
              Copy .md IoC
            </button>
          </div>

          <button
            type="button"
            disabled={exportDisabled}
            onClick={() => {
              const ext = format === 'csv' ? 'csv' : format === 'tsv' ? 'tsv' : 'md';
              const mime =
                format === 'csv'
                  ? 'text/csv;charset=utf-8'
                  : format === 'tsv'
                  ? 'text/tab-separated-values;charset=utf-8'
                  : 'text/markdown;charset=utf-8';
              const url = URL.createObjectURL(new Blob([content()], { type: mime }));
              const link = document.createElement('a');
              link.href = url;
              link.download = `investigation-${format}.${ext}`;
              link.click();
              setTimeout(() => URL.revokeObjectURL(url), 1000);
            }}
            className="inline-flex h-8 items-center gap-1.5 rounded-control bg-accent hover:bg-accent-hover px-3.5 text-xs font-semibold text-accent-ink disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap transition-colors"
          >
            <Download aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
            <span>Download</span>
          </button>

          <button
            type="button"
            disabled={exportDisabled}
            onClick={async () => {
              try {
                const success = await copyTextToClipboard(content());
                if (success) {
                  setCopied(true);
                  setNotice(`Copied ${format.toUpperCase()} export to clipboard.`);
                  setTimeout(() => setCopied(false), 2000);
                } else {
                  setNotice('Clipboard unavailable. Use Download instead.');
                }
              } catch {
                setNotice('Clipboard unavailable. Use Download instead.');
              }
            }}
            className="inline-flex h-8 items-center gap-1.5 rounded-control border border-rule bg-paper-3 px-3 text-xs font-medium text-ink-2 hover:bg-paper-hover hover:text-ink disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap transition-colors"
          >
            {copied ? (
              <Check aria-hidden="true" className="h-3.5 w-3.5 text-threat-clean shrink-0" />
            ) : (
              <Copy aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
            )}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>

      {!canExport && (
        <p className="text-xs font-medium text-threat-suspicious">
          Export requires export permission.
        </p>
      )}
      {notice && (
        <p role="status" className="text-xs text-muted">
          {notice}
        </p>
      )}

      {/* Results Table */}
      <div className="overflow-x-auto rounded-card border border-rule bg-paper-2 shadow-card">
        <table className="w-full min-w-[1050px] text-left text-xs">
          <thead className="border-b border-rule bg-paper-3 text-ink-2">
            <tr>
              <th className="p-3.5">
                <input
                  type="checkbox"
                  aria-label="Select all results"
                  disabled={disabled || !sortedResults.length}
                  checked={
                    sortedResults.length > 0 &&
                    sortedResults.every((row) => selected.includes(row.ip))
                  }
                  onChange={(e) =>
                    onSelectionChange(e.target.checked ? sortedResults.map((row) => row.ip) : [])
                  }
                  className="h-4 w-4 rounded accent-accent"
                />
              </th>
              <th scope="col" className="p-3.5 font-medium">
                IP / evidence
              </th>
              <th scope="col" className="p-3.5 font-medium">
                Status
              </th>
              <th scope="col" className="p-3.5 font-medium">
                Provider score
              </th>
              <th scope="col" className="p-3.5 font-medium">
                Local alerts
              </th>
              <th scope="col" className="p-3.5 font-medium">
                Composite / verdict
              </th>
              <th scope="col" className="p-3.5 font-medium">
                Country / ISP
              </th>
              <th scope="col" className="p-3.5 font-medium">
                Source / freshness
              </th>
              <th scope="col" className="p-3.5 font-medium">
                Persistence / error
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-rule">
            {sortedResults.map((row) => {
              const barRatio =
                row.abuseScore != null ? Math.max(0.04, Math.min(1, row.abuseScore / 100)) : 0;
              return (
                <tr key={row.ip} className="transition-colors hover:bg-paper-3/60">
                  <td className="p-3.5">
                    <input
                      type="checkbox"
                      aria-label={`Select ${row.ip}`}
                      checked={selected.includes(row.ip)}
                      disabled={disabled}
                      onChange={() => toggle(row.ip)}
                      className="h-4 w-4 rounded accent-accent"
                    />
                  </td>
                  <td className="p-3.5">
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/ip/${encodeURIComponent(row.ip)}`}
                        className="font-mono font-semibold text-accent hover:text-accent-hover underline decoration-accent/40 underline-offset-4"
                      >
                        {row.ip}
                      </Link>
                      {isLocalIndicator(row) && (
                        <span className="rounded-control bg-paper-3 px-1.5 py-0.5 text-[11px] font-medium text-ink-2 border border-rule">
                          Local
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="p-3.5">{renderStatusBadge(row)}</td>
                  <td className="p-3.5">
                    {row.abuseScore == null ? (
                      <span className="text-muted">Unknown</span>
                    ) : (
                      <div>
                        <span
                          className={`font-mono font-bold font-tabular ${
                            row.abuseScore >= 75
                              ? 'text-threat-critical'
                              : row.abuseScore >= 25
                              ? 'text-threat-suspicious'
                              : 'text-threat-clean'
                          }`}
                        >
                          {row.abuseScore}%
                        </span>
                        <div className="mt-1 h-1.5 w-16 overflow-hidden rounded-pill bg-paper-3">
                          <div
                            className={`h-full w-full origin-left ${
                              row.abuseScore >= 75
                                ? 'bg-threat-critical-bar'
                                : row.abuseScore >= 25
                                ? 'bg-threat-suspicious-bar'
                                : 'bg-threat-clean-bar'
                            }`}
                            style={{ transform: `scaleX(${barRatio})` }}
                          />
                        </div>
                      </div>
                    )}
                    {row.vtMalicious != null && (
                      <div className="mt-0.5 text-[11px] text-muted">
                        Cached VT detections:{' '}
                        <span className="font-mono font-tabular">{row.vtMalicious}</span>
                      </div>
                    )}
                  </td>
                  <td className="p-3.5 font-mono font-tabular text-ink">
                    {row.totalAlertCount ?? 'Not loaded'}
                  </td>
                  <td className="p-3.5">
                    <div className="space-y-1">
                      {renderVerdictBadge(row)}
                      {row.scoreContext === 'reputation-only' && (
                        <div className="text-[11px] text-muted">Reputation only</div>
                      )}
                    </div>
                  </td>
                  <td className="p-3.5">
                    <div className="font-medium text-ink">{row.countryCode ?? 'Unknown'}</div>
                    <div className="max-w-48 truncate text-[11px] text-muted" title={row.isp ?? undefined}>
                      {row.isp ?? 'Unknown'}
                    </div>
                  </td>
                  <td className="p-3.5">
                    <div className="text-ink-2">
                      {row.reputationSource ?? row.source ?? 'No reputation source'}
                    </div>
                    <div className="text-[11px] text-muted">{investigationFreshness(row)}</div>
                    {(row.checkedAt ?? row.reputationCheckedAt) && (
                      <time className="text-[11px] font-mono text-muted">
                        {row.checkedAt ?? row.reputationCheckedAt}
                      </time>
                    )}
                  </td>
                  <td className="max-w-64 p-3.5 text-xs">
                    <span className={row.savedToDb ? 'text-threat-clean font-medium' : 'text-muted'}>
                      {row.savedToDb === false
                        ? 'Not saved'
                        : row.savedToDb
                        ? 'Saved'
                        : 'Read only'}
                    </span>
                    {row.error && (
                      <div className="mt-1 text-threat-suspicious">
                        {isPersistenceWarning(row) && 'Persistence warning: '}
                        {row.error}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {!results.length && (
        <div className="rounded-card border border-dashed border-rule-strong bg-paper-2 p-8 text-center text-sm text-muted">
          Submit indicators above to inspect local evidence or execute live reputation enrichment.
        </div>
      )}
    </section>
  );
}
