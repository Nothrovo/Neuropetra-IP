'use client';

import React, { useEffect, useRef, useState } from 'react';
import { parseIndicatorInput } from '../../lib/investigation-input';
import IndicatorInput from './IndicatorInput';
import InvestigationResults from './InvestigationResults';
import {
  externalDisabledReason,
  initialInvestigationState,
  runInvestigation,
  switchInvestigationMode,
  updateInvestigationInput,
  type InvestigationMode,
  type InvestigationProgress,
  type InvestigationSession,
  type InvestigationSubmission,
} from './investigation-state';

export default function InvestigationWorkbench({
  initialInput = '',
  initialMode = 'local',
  session: suppliedSession,
}: {
  initialInput?: string;
  initialMode?: InvestigationMode;
  session?: InvestigationSession | null;
}) {
  const [state, setState] = useState(() =>
    initialInvestigationState(initialInput, initialMode)
  );
  const [session, setSession] = useState<InvestigationSession | null>(suppliedSession ?? null);
  const [sessionAttempt, setSessionAttempt] = useState(0);
  const [cachePolicy, setCachePolicy] =
    useState<InvestigationSubmission['cachePolicy']>('fresh-first');
  const [progress, setProgress] = useState<InvestigationProgress | null>(null);
  const [snapshot, setSnapshot] = useState<{
    input: string;
    submission: InvestigationSubmission;
  } | null>(null);
  const [error, setError] = useState('');
  const controller = useRef<AbortController | null>(null);
  const job = useRef(0);

  useEffect(() => {
    if (suppliedSession !== undefined) return;
    const abort = new AbortController();
    fetch('/api/auth/session', { cache: 'no-store', signal: abort.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error('Session unavailable');
        const result = await response.json();
        if (!abort.signal.aborted)
          setSession(result.user && Array.isArray(result.permissions) ? result : null);
      })
      .catch(() => {
        if (!abort.signal.aborted) setSession(null);
      });
    return () => abort.abort();
  }, [suppliedSession, sessionAttempt]);

  useEffect(
    () => () => {
      job.current++;
      controller.current?.abort();
    },
    []
  );

  const parsed = parseIndicatorInput(state.input);
  const running = progress?.status === 'running';
  const stale = snapshot !== null && snapshot.input !== state.input;
  const externalReason = externalDisabledReason(session);
  const disabled =
    running ||
    !parsed.valid.length ||
    parsed.valid.length > 200 ||
    (state.mode === 'external' && !!externalReason);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (disabled) return;
    const submission: InvestigationSubmission = {
      ips: parsed.valid,
      mode: state.mode,
      cachePolicy: state.mode === 'local' ? 'fresh-first' : cachePolicy,
      chunkSize: state.mode === 'external' ? 10 : 200,
    };
    const id = ++job.current;
    controller.current?.abort();
    const abort = new AbortController();
    controller.current = abort;
    setSnapshot({ input: state.input, submission });
    setError('');
    try {
      await runInvestigation(submission, abort.signal, (next) => {
        if (id === job.current) setProgress(next);
      });
    } catch {
      if (id === job.current) {
        setError('Unable to submit investigation. Check input and retry.');
        setProgress(null);
      }
    }
  }

  const pct = progress
    ? Math.min(100, Math.round(((progress.completed || 0) / (progress.total || 1)) * 100))
    : 0;

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink">Investigate</h1>
        <p className="mt-1.5 text-sm text-muted">
          One IP or a batch. Inspect local telemetry first; external enrichment is always explicit.
        </p>
      </div>

      <form
        onSubmit={submit}
        className="space-y-5 rounded-card border border-rule bg-paper-2 p-6 shadow-card"
      >
        <fieldset disabled={running} className="space-y-2">
          <legend className="text-xs font-medium text-muted">Data mode</legend>
          <div className="inline-flex flex-wrap rounded-control border border-rule bg-paper-3 p-1 gap-1">
            {(['local', 'external'] as const).map((mode) => {
              const selected = state.mode === mode;
              return (
                <label
                  key={mode}
                  className={`flex cursor-pointer items-center gap-2 rounded-control px-3.5 py-1.5 text-sm font-medium whitespace-nowrap transition-colors ${
                    selected
                      ? 'bg-paper-2 text-ink font-semibold'
                      : 'text-ink-2 hover:text-ink'
                  }`}
                >
                  <input
                    type="radio"
                    name="investigation-mode"
                    value={mode}
                    checked={selected}
                    onChange={() => setState((previous) => switchInvestigationMode(previous, mode))}
                    className="accent-accent"
                  />
                  <span>{mode === 'local' ? 'Local Lookup' : 'External Enrichment'}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        {state.mode === 'local' ? (
          <p className="rounded-control border border-threat-clean-border bg-threat-clean-bg p-3.5 text-sm text-threat-clean">
            Local telemetry and cached reputation only: zero provider requests, no reputation writes.
            Local misses never trigger external enrichment.
          </p>
        ) : (
          <div className="space-y-3 rounded-control border border-threat-suspicious-border bg-threat-suspicious-bg p-4 text-sm">
            <p className="font-medium text-threat-suspicious">
              Selected public indicators may leave this installation for the configured AbuseIPDB
              provider, consume quota and update the configured reputation store.
            </p>
            <label className="flex items-center gap-2 text-ink">
              <input
                type="checkbox"
                checked={cachePolicy === 'fresh-first'}
                disabled={running}
                onChange={(e) =>
                  setCachePolicy(e.target.checked ? 'fresh-first' : 'force-refresh')
                }
                className="h-4 w-4 rounded accent-accent"
              />
              <span>Reuse fresh cache (default)</span>
            </label>
            <p className="text-xs text-ink-2">
              Fresh-first reuses eligible fresh results; stale or missing reputation may be
              requested externally.
            </p>
            <label className="flex items-center gap-2 text-ink">
              <input
                type="checkbox"
                checked={cachePolicy === 'force-refresh'}
                disabled={running}
                onChange={(e) =>
                  setCachePolicy(e.target.checked ? 'force-refresh' : 'fresh-first')
                }
                className="h-4 w-4 rounded accent-accent"
              />
              <span>
                Force refresh: bypass cache; sends selected indicators externally and consumes quota
                again.
              </span>
            </label>
            {externalReason && (
              <p role="status" className="text-xs font-semibold text-threat-suspicious">
                {externalReason}
              </p>
            )}
          </div>
        )}

        <IndicatorInput
          value={state.input}
          onChange={(input) => setState((previous) => updateInvestigationInput(previous, input))}
          disabled={running}
        />

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="submit"
            disabled={disabled}
            className="h-10 rounded-control bg-accent px-5 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap transition-colors"
          >{state.mode === 'local' ? 'Search Local' : 'Enrich All'}</button>
          {running && (
            <button
              type="button"
              onClick={() => controller.current?.abort()}
              className="h-10 rounded-control border border-rule bg-paper-3 px-4 text-sm font-medium text-ink hover:bg-paper-hover whitespace-nowrap transition-colors"
            >
              Cancel remaining work
            </button>
          )}
          {!session && (
            <button
              type="button"
              className="text-xs font-medium text-accent underline hover:text-accent-hover whitespace-nowrap"
              onClick={() => setSessionAttempt((value) => value + 1)}
            >
              Retry permissions
            </button>
          )}
        </div>

        {error && (
          <p role="alert" className="text-sm text-threat-critical font-medium">
            {error}
          </p>
        )}
      </form>

      {snapshot && (
        <section
          className="space-y-3 rounded-card border border-rule bg-paper-2 p-4 text-xs shadow-card"
          aria-label="Submitted snapshot"
        >
          <div className="flex flex-wrap items-center gap-2 font-medium text-ink">
            <span>
              Submitted snapshot:{' '}
              {snapshot.submission.mode === 'local' ? 'Local Lookup' : 'External Enrichment'}
            </span>
            <span className="rounded-pill bg-paper-3 px-2 py-0.5 text-ink-2 border border-rule">
              <span className="font-mono font-tabular">{snapshot.submission.ips.length}</span> IPs
            </span>
            <span className="rounded-pill bg-paper-3 px-2 py-0.5 text-ink-2 border border-rule">
              {snapshot.submission.cachePolicy}
            </span>
          </div>
          <details className="text-ink-2">
            <summary className="cursor-pointer font-medium hover:text-ink">
              Submitted indicators
            </summary>
            <pre className="mt-2 max-h-32 overflow-auto whitespace-pre-wrap rounded-control border border-rule bg-paper p-2.5 font-mono text-[11px] text-ink">
              {snapshot.submission.ips.join('\n')}
            </pre>
          </details>
          {stale && (
            <p role="status" className="text-threat-suspicious font-medium">
              Input changed. Results below belong to the submitted snapshot, not current input.
              Selection cleared; submit again to refresh.
            </p>
          )}
          {snapshot.submission.mode !== state.mode && (
            <p className="text-threat-suspicious font-medium">
              Results are from{' '}
              {snapshot.submission.mode === 'local' ? 'Local Lookup' : 'External Enrichment'};
              switching modes does not send requests.
            </p>
          )}
          {progress && (
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between text-xs text-ink-2">
                <span className="font-medium">
                  <span className="capitalize text-ink">{progress.status}</span>:{' '}
                  <span className="font-mono font-tabular">
                    {progress.completed} / {progress.total}
                  </span>{' '}
                  indicators processed
                  {progress.status === 'partial'
                    ? ', some results failed or remain unprocessed.'
                    : ''}
                </span>
                <span className="font-mono font-semibold text-ink font-tabular">{pct}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-pill bg-paper-3 border border-rule">
                <div
                  className="h-full w-full origin-left bg-accent transition-transform duration-300"
                  style={{ transform: `scaleX(${pct / 100})` }}
                />
              </div>
              <progress
                className="sr-only"
                max={progress.total || 1}
                value={progress.completed}
                aria-label="Investigation progress"
              />
            </div>
          )}
          {progress?.status === 'cancelled' && (
            <p className="text-threat-suspicious">
              Cancelled remaining work. Completed results are retained. In-flight external work may
              already have consumed quota or saved reputation; cancellation does not roll it back.
            </p>
          )}
        </section>
      )}

      <InvestigationResults
        results={progress?.results ?? []}
        selected={state.selected}
        onSelectionChange={(selected) => setState((previous) => ({ ...previous, selected }))}
        disabled={running || stale}
        canExport={!!session?.permissions?.includes('export')}
      />
    </div>
  );
}
