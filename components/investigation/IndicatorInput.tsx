'use client';

import React, { useRef, useState } from 'react';
import { parseIndicatorInput } from '../../lib/investigation-input';

export default function IndicatorInput({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
}) {
  const parsed = parseIndicatorInput(value);
  const [error, setError] = useState('');
  const revision = useRef(0);

  return (
    <section className="space-y-3">
      <label htmlFor="indicator-input" className="block text-sm font-medium text-ink">
        IP indicators
      </label>
      <textarea
        id="indicator-input"
        value={value}
        disabled={disabled}
        onChange={(e) => {
          revision.current++;
          onChange(e.target.value);
        }}
        rows={6}
        placeholder="One IP or a batch of IPv4 / IPv6 addresses"
        className="w-full rounded-control border border-field-border bg-paper p-3 font-mono text-sm text-ink placeholder:font-sans placeholder:text-muted focus:border-accent disabled:opacity-55 disabled:cursor-not-allowed"
        aria-describedby="input-accounting input-help"
      />
      <p id="input-help" className="text-xs text-muted">
        Paste addresses separated by whitespace, commas or semicolons, or upload CSV/TXT. CSV: IP
        cells and an optional ip header; other cells are reported as invalid. Exact IPs only, no
        CIDR.
      </p>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <label className="inline-flex items-center gap-3 text-xs font-medium text-ink-2">
          <span>Upload CSV or TXT</span>
          <input
            aria-label="Upload CSV or TXT"
            className="max-w-full text-xs text-muted file:mr-3 file:rounded-control file:border file:border-rule file:bg-paper-3 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-ink hover:file:bg-paper-hover"
            type="file"
            accept=".csv,.txt,text/csv,text/plain"
            disabled={disabled}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              const version = ++revision.current;
              if (!/\.(csv|txt)$/i.test(file.name)) {
                setError('Choose a CSV or TXT file.');
                return;
              }
              if (file.size > 1024 * 1024) {
                setError('File exceeds 1 MiB. Split the file; no input was imported.');
                return;
              }
              try {
                const text = await file.text();
                if (version === revision.current) {
                  onChange(text);
                  setError('');
                }
              } catch {
                setError('Unable to read this file. No input was imported.');
              }
            }}
          />
        </label>

        <div
          id="input-accounting"
          role="status"
          className="flex flex-wrap items-center gap-2 text-xs font-medium"
        >
          <span className="rounded-pill bg-mint-tint px-2.5 py-0.5 text-accent tabular-nums">
            {parsed.valid.length} valid
          </span>
          <span className="rounded-pill bg-paper-3 px-2.5 py-0.5 text-ink-2 border border-rule tabular-nums">
            {parsed.invalid.length} invalid
          </span>
          <span className="rounded-pill bg-paper-3 px-2.5 py-0.5 text-muted border border-rule tabular-nums">
            {parsed.duplicateCount} duplicate{parsed.duplicateCount === 1 ? '' : 's'} removed
          </span>
        </div>
      </div>

      {parsed.invalid.length > 0 && (
        <details className="rounded-control border border-threat-suspicious-border bg-threat-suspicious-bg p-3 text-xs text-threat-suspicious">
          <summary className="cursor-pointer font-medium">
            Invalid values will not be submitted
          </summary>
          <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap font-mono text-[11px] text-ink">
            {parsed.invalid.join('\n')}
          </pre>
        </details>
      )}
      {parsed.valid.length > 200 && (
        <p role="alert" className="text-sm font-medium text-threat-suspicious">
          Limit: 200 unique IPs. All {parsed.valid.length} are retained; split this input before
          submitting.
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm font-medium text-threat-critical">
          {error}
        </p>
      )}
    </section>
  );
}
