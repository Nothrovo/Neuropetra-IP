'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { SettingsNav } from '@/components/settings/SettingsNav';
import type {
  DatabaseStatus,
  OwnedRecord,
  MaintenancePlan,
  MaintenanceJob,
} from '../../../lib/database-management';
import { Database, Search, ShieldCheck, AlertTriangle } from 'lucide-react';

async function api<T>(url: string, body?: unknown): Promise<T> {
  const response = await fetch(url, {
    method: body === undefined ? 'GET' : 'POST',
    cache: 'no-store',
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const result = await response.json();
  if (!response.ok)
    throw new Error(
      typeof result.error === 'string' ? result.error : `Request failed (${response.status})`
    );
  return result as T;
}

const base = '/api/admin/database';

export default function DatabasePage() {
  const [status, setStatus] = useState<DatabaseStatus | null>(null);
  const [records, setRecords] = useState<OwnedRecord[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [ip, setIp] = useState('');
  const [cutoff, setCutoff] = useState('');
  const [operation, setOperation] = useState<'invalidate' | 'delete'>('invalidate');
  const [retention, setRetention] = useState(false);
  const [plan, setPlan] = useState<MaintenancePlan | null>(null);
  const [confirmation, setConfirmation] = useState('');
  const [password, setPassword] = useState('');
  const [key, setKey] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => setStatus(await api<DatabaseStatus>(base + '/status')), []);

  useEffect(() => {
    let active = true;
    api<DatabaseStatus>(base + '/status')
      .then((value) => {
        if (active) setStatus(value);
      })
      .catch(() => {
        if (active)
          setError(
            'Database status unavailable or access denied. Sign in as an administrator and retry.'
          );
      });
    return () => {
      active = false;
    };
  }, []);

  function resetPlan() {
    setPlan(null);
    setConfirmation('');
    setPassword('');
    setMessage('');
  }

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    } finally {
      setBusy(false);
    }
  }

  async function browse(cursor?: string) {
    const params = new URLSearchParams({ limit: '50' });
    if (ip) params.set('ip', ip);
    if (cutoff) params.set('olderThan', cutoff);
    if (cursor) params.set('cursor', cursor);
    const page = await api<{ items: OwnedRecord[]; nextCursor: string | null }>(
      base + '/records?' + params
    );
    setRecords(page.items);
    setNext(page.nextCursor);
    setSelected([]);
    resetPlan();
  }

  async function preview() {
    const value = await api<MaintenancePlan>(base + '/maintenance/preview', {
      operation,
      ...(selected.length ? { ips: selected } : {}),
      ...(cutoff ? { olderThan: cutoff } : {}),
      retention,
    });
    setPlan(value);
    setConfirmation('');
    setKey(crypto.randomUUID());
    setMessage('Preview saved. No reputation data was changed.');
  }

  async function execute() {
    if (!plan) return;
    try {
      await api('/api/auth/reauth', { password });
      setPassword('');
      const job = await api<MaintenanceJob>(base + '/maintenance/execute', {
        planId: plan.id,
        confirmation,
        idempotencyKey: key,
      });
      setMessage(
        `${job.status}: ${job.affectedCount} of ${job.matchedCount} reputation entries changed. Job ${job.id}`
      );
      setPlan(null);
      setSelected([]);
      await refresh();
    } finally {
      setPassword('');
    }
  }

  async function cancel(jobId: string) {
    try {
      await api('/api/auth/reauth', { password });
      setPassword('');
      await api(base + '/maintenance/cancel', { jobId });
      await refresh();
      setMessage('Queued job cancelled. No batch committed.');
    } finally {
      setPassword('');
    }
  }

  const inputClass =
    'mt-1.5 h-9 w-full rounded-control border border-field-border bg-paper px-3 font-mono text-xs text-ink placeholder:font-sans placeholder:text-muted focus:border-accent disabled:opacity-45 disabled:cursor-not-allowed';
  const secondaryBtnClass =
    'inline-flex h-9 items-center gap-1.5 rounded-control border border-rule bg-paper-3 px-3.5 text-xs font-medium text-ink-2 hover:bg-paper-hover hover:text-ink disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap transition-colors';

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8 text-ink font-sans">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-ink">Database Management</h1>
        <p className="mt-1.5 text-sm text-muted">
          No shared telemetry, indicator identity, accounts or audit records can be deleted here.
          Only Neuropetra IP-owned reputation metadata is writable.
        </p>
      </header>

      <SettingsNav />

      {error && (
        <div
          role="alert"
          className="rounded-card border border-threat-critical-border bg-threat-critical-bg p-4 text-xs font-medium text-threat-critical"
        >
          {error} Retry the connection check; for a changed or expired preview, preview the
          selection again.
        </div>
      )}

      {message && (
        <p
          role="status"
          className="rounded-card border border-threat-clean-border bg-threat-clean-bg p-4 text-xs font-medium text-threat-clean"
        >
          {message}
        </p>
      )}

      {/* Connection & Resources */}
      <section
        aria-label="Database connection"
        className="space-y-4 rounded-card border border-rule bg-paper-2 p-6 shadow-card"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-3">
          <div className="flex items-center gap-2">
            <Database aria-hidden="true" className="h-4 w-4 text-accent shrink-0" />
            <h2 className="text-base font-semibold text-ink">Connection &amp; Owned Storage</h2>
          </div>
          <button
            type="button"
            className={`${secondaryBtnClass} whitespace-nowrap`}
            disabled={busy}
            onClick={() => run(refresh)}
          >
            Test connection
          </button>
        </div>

        {status && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-rule rounded-control bg-paper-3 text-xs">
              <div className="p-3.5 space-y-1">
                <span className="text-muted block">Identity</span>
                <span className="font-mono font-semibold text-ink">
                  {status.identity.databaseAlias} / {status.identity.schemaAlias}
                </span>
                <span className="block text-threat-clean font-medium">
                  Connected (Migration {status.schemaVersion})
                </span>
              </div>
              <div className="p-3.5 space-y-1">
                <span className="text-muted block">Capabilities</span>
                <span className="font-medium text-ink">
                  {status.capabilities.reason ?? 'Scoped maintenance available'}
                </span>
              </div>
              <div className="p-3.5 space-y-1">
                <span className="text-muted block">Recovery checkpoint</span>
                <span className="font-medium text-ink">
                  {status.recovery.available
                    ? 'operator verified'
                    : 'not configured, bulk deletion disabled'}
                </span>
                <span className="block text-muted">{status.recovery.instructions}</span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-rule text-muted font-medium">
                    <th scope="col" className="py-2 pr-3">
                      Resource
                    </th>
                    <th scope="col" className="py-2 px-3">
                      Ownership
                    </th>
                    <th scope="col" className="py-2 px-3">
                      Records
                    </th>
                    <th scope="col" className="py-2 px-3">
                      Technical storage estimate
                    </th>
                    <th scope="col" className="py-2 pl-3">
                      Latest freshness
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rule">
                  {status.resources.map((r) => (
                    <tr key={r.name} className="hover:bg-paper-3/60 transition-colors">
                      <td className="py-2.5 pr-3 font-mono font-semibold text-ink">{r.name}</td>
                      <td className="py-2.5 px-3 text-ink-2">{r.ownership}</td>
                      <td className="py-2.5 px-3 font-mono font-tabular text-ink">{r.count}</td>
                      <td className="py-2.5 px-3 text-ink-2">
                        <span className="font-mono font-tabular">{r.bytes}</span> bytes
                      </td>
                      <td className="py-2.5 pl-3 font-mono text-muted">
                        {r.freshness ?? 'unknown'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Browse Owned Reputation */}
      <section className="space-y-4 rounded-card border border-rule bg-paper-2 p-6 shadow-card">
        <div className="border-b border-rule pb-3">
          <h2 className="text-base font-semibold text-ink flex items-center gap-2">
            <Search aria-hidden="true" className="h-4 w-4 text-accent shrink-0" />
            <span>Browse owned reputation</span>
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
          <label className="block text-xs font-medium text-ink-2">
            Exact IP
            <input
              className={inputClass}
              value={ip}
              onChange={(e) => {
                setIp(e.target.value);
                setSelected([]);
                setRecords([]);
                resetPlan();
              }}
              placeholder="192.0.2.1"
            />
          </label>
          <label className="block text-xs font-medium text-ink-2">
            UTC cutoff (ISO 8601, exclusive)
            <input
              className={inputClass}
              value={cutoff}
              onChange={(e) => {
                setCutoff(e.target.value);
                setSelected([]);
                setRecords([]);
                resetPlan();
              }}
              placeholder="2026-01-01T00:00:00Z"
            />
          </label>
          <div>
            <button
              type="button"
              className="h-9 rounded-control bg-accent px-4 text-xs font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap transition-colors"
              disabled={busy || !status?.capabilities.browse}
              onClick={() => run(() => browse())}
            >
              Search records
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-rule text-muted font-medium">
                {['Select', 'IP', 'Score', 'Country', 'ISP', 'Reputation checked', 'Version'].map(
                  (v) => (
                    <th scope="col" className="py-2.5 px-2.5" key={v}>
                      {v}
                    </th>
                  )
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-rule">
              {records.map((r) => (
                <tr key={r.ip} className="hover:bg-paper-3/60 transition-colors">
                  <td className="py-2.5 px-2.5">
                    <input
                      type="checkbox"
                      aria-label={'Select ' + r.ip}
                      checked={selected.includes(r.ip)}
                      onChange={(e) => {
                        setSelected(
                          e.target.checked
                            ? [...selected, r.ip]
                            : selected.filter((v) => v !== r.ip)
                        );
                        resetPlan();
                      }}
                      className="h-4 w-4 rounded accent-accent"
                    />
                  </td>
                  <td className="py-2.5 px-2.5 font-mono font-semibold text-ink">{r.ip}</td>
                  <td className="py-2.5 px-2.5 font-mono font-tabular text-ink">
                    {r.abuse_score ?? 'unknown'}
                  </td>
                  <td className="py-2.5 px-2.5 font-mono text-ink-2">
                    {r.country_code ?? 'none'}
                  </td>
                  <td className="py-2.5 px-2.5 text-ink-2">{r.isp ?? 'none'}</td>
                  <td className="py-2.5 px-2.5 font-mono text-muted">
                    {r.reputation_checked_at ?? 'stale / unknown'}
                  </td>
                  <td className="py-2.5 px-2.5 font-mono font-tabular text-muted">
                    {r.revision}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-3 text-xs text-muted">
          <p>
            <span className="font-mono font-tabular text-ink">{selected.length}</span> selected on
            this page. No raw provider payload or telemetry is shown.
          </p>
          <button
            type="button"
            className={secondaryBtnClass}
            disabled={busy || !next}
            onClick={() => run(() => browse(next!))}
          >
            Next page
          </button>
        </div>
      </section>

      {/* Scoped Maintenance */}
      <section className="space-y-4 rounded-card border border-rule bg-paper-2 p-6 shadow-card">
        <div className="border-b border-rule pb-3">
          <h2 className="text-base font-semibold text-ink flex items-center gap-2">
            <ShieldCheck aria-hidden="true" className="h-4 w-4 text-accent shrink-0" />
            <span>Scoped maintenance</span>
          </h2>
          <p className="text-xs text-muted mt-0.5">
            Typed confirmation and recent administrator reauthentication are required after preview.
          </p>
        </div>

        <div className="space-y-4 text-xs">
          <div className="max-w-md">
            <label className="block font-medium text-ink-2">
              Operation
              <select
                className="mt-1.5 h-9 w-full rounded-control border border-field-border bg-paper px-3 text-xs text-ink"
                value={operation}
                onChange={(e) => {
                  setOperation(e.target.value as 'invalidate' | 'delete');
                  resetPlan();
                }}
              >
                <option value="invalidate">Invalidate reputation (mark stale)</option>
                <option value="delete">Delete reputation metadata only</option>
              </select>
            </label>
          </div>

          <p className="text-ink-2 leading-relaxed">
            Selected IPs take precedence; a UTC cutoff further narrows them. Without a selection
            the cutoff is required. At most 200 targets per atomic transaction. Nothing new
            matching later can be added.
          </p>

          <label className="flex items-center gap-2 text-ink font-medium">
            <input
              type="checkbox"
              checked={retention}
              onChange={(e) => {
                setRetention(e.target.checked);
                resetPlan();
              }}
              className="h-4 w-4 rounded accent-accent"
            />
            <span>Queue approved one-run retention policy (cutoff required)</span>
          </label>

          <p className="text-muted leading-relaxed">
            Retention defaults disabled. This release supports explicitly approved one-run cutoff
            jobs, not recurring automatic deletion. The operator runs the worker before the
            ten-minute preview expires; scope changes fail closed.
          </p>

          <div>
            <button
              type="button"
              className={secondaryBtnClass}
              disabled={
                busy ||
                !status?.capabilities.maintenance ||
                (!selected.length && !cutoff) ||
                (retention && !cutoff)
              }
              onClick={() => run(preview)}
            >
              Preview exact scope
            </button>
          </div>

          {plan && (
            <div className="space-y-3 rounded-control border border-threat-suspicious-border bg-threat-suspicious-bg p-4 text-xs">
              <div className="flex items-center gap-2 font-semibold text-threat-suspicious">
                <AlertTriangle aria-hidden="true" className="h-4 w-4 shrink-0" />
                <span>
                  {plan.operation}: {plan.matchedCount} owned reputation entries (dependencies:{' '}
                  {plan.dependencyCount}, cutoff: {plan.olderThan ?? 'selected IPs only'}, expires{' '}
                  {plan.expiresAt})
                </span>
              </div>
              <p className="text-ink-2">
                Scope SHA-256: <code className="break-all font-mono text-ink">{plan.fingerprint}</code>
              </p>
              <p className="font-medium text-ink">
                {plan.recoveryRequired && !plan.recoveryAvailable
                  ? 'Blocked: verified operator recovery checkpoint required.'
                  : 'No telemetry or identities will change.'}
              </p>
              <p className="text-ink">
                Type exactly: <strong className="font-mono">{plan.confirmation}</strong>
              </p>
              <label className="block font-medium text-ink-2 max-w-md">
                Typed confirmation
                <input
                  className={inputClass}
                  autoComplete="off"
                  value={confirmation}
                  onChange={(e) => setConfirmation(e.target.value)}
                />
              </label>
            </div>
          )}

          <div className="max-w-md">
            <label className="block font-medium text-ink-2">
              Administrator password (reauthentication)
              <input
                className={inputClass}
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
          </div>

          <div>
            <button
              type="button"
              className="h-9 rounded-control bg-accent px-4 text-xs font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap transition-colors"
              disabled={
                busy ||
                !plan ||
                !password ||
                confirmation !== plan.confirmation ||
                (plan.recoveryRequired && !plan.recoveryAvailable)
              }
              onClick={() => run(execute)}
            >
              Reauthenticate &amp; {retention ? 'queue approved job' : 'execute once'}
            </button>
          </div>
        </div>
      </section>

      {status && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Maintenance Jobs & Retention */}
          <section className="space-y-3 rounded-card border border-rule bg-paper-2 p-6 shadow-card">
            <div className="border-b border-rule pb-3">
              <h2 className="text-base font-semibold text-ink">
                Maintenance jobs &amp; retention
              </h2>
              <p className="text-xs text-muted mt-0.5">
                Refresh connection status for current state. Cancellation stops queued jobs; a
                completed atomic transaction cannot be undone.
              </p>
            </div>

            {status.jobs.length === 0 ? (
              <p className="text-xs text-muted">No maintenance jobs.</p>
            ) : (
              <div className="divide-y divide-rule text-xs">
                {status.jobs.map((job) => (
                  <div
                    key={job.id}
                    className="py-2.5 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="space-y-0.5">
                      <code className="font-mono font-semibold text-ink">{job.id}</code>
                      <div className="text-ink-2">
                        {job.status}:{' '}
                        <span className="font-mono font-tabular">
                          {job.affectedCount}/{job.matchedCount}
                        </span>{' '}
                        committed {job.errorCode && `(${job.errorCode})`}
                      </div>
                    </div>
                    {job.status === 'queued' && (
                      <button
                        type="button"
                        className={secondaryBtnClass}
                        disabled={busy || !password}
                        onClick={() => run(() => cancel(job.id))}
                      >
                        Cancel queued job
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            {status.policies.length > 0 && (
              <div className="divide-y divide-rule border-t border-rule pt-3 text-xs">
                {status.policies.map((policy) => (
                  <div key={policy.id} className="py-2 space-y-0.5">
                    <div className="font-medium text-ink">
                      One-run policy <span className="font-mono">{policy.id}</span> (
                      {policy.enabled ? 'pending' : 'disabled / finished'})
                    </div>
                    <div className="text-muted">
                      Scope: {policy.scope}, cutoff{' '}
                      <span className="font-mono">
                        {policy.cutoff} {policy.timezone}
                      </span>
                      , next {policy.nextRunAt ?? 'none'}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Protected Audit */}
          <section className="space-y-3 rounded-card border border-rule bg-paper-2 p-6 shadow-card">
            <div className="border-b border-rule pb-3">
              <h2 className="text-base font-semibold text-ink">Protected audit (latest 30)</h2>
            </div>

            {status.audit.length === 0 ? (
              <p className="text-xs text-muted">No maintenance audit entries.</p>
            ) : (
              <div className="divide-y divide-rule text-xs">
                {status.audit.map((a) => (
                  <div key={a.id} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-ink">
                        {a.action} ({a.outcome})
                      </span>
                      <span className="font-mono text-muted">{a.createdAt}</span>
                    </div>
                    <div className="text-ink-2">
                      Actor <span className="font-mono">{a.actorId}</span>,{' '}
                      <span className="font-mono font-tabular">
                        {a.affectedCount}/{a.matchedCount}
                      </span>{' '}
                      affected
                    </div>
                    <code className="block break-all font-mono text-[11px] text-muted">
                      {a.fingerprint}
                    </code>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
