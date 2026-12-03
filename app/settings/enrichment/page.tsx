'use client';

import React, { useEffect, useState } from 'react';
import { SettingsNav } from '@/components/settings/SettingsNav';
import { ShieldAlert, CheckCircle2, AlertCircle, Eye, EyeOff, Zap } from 'lucide-react';

interface EnrichmentStatus {
  success: boolean;
  enabled: boolean;
  hasKey: boolean;
  maskedKey: string | null;
  source: 'database' | 'environment' | 'none';
}

export default function EnrichmentSettingsPage() {
  const [status, setStatus] = useState<EnrichmentStatus | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [isEditingKey, setIsEditingKey] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [message, setMessage] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/admin/settings/enrichment', { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) throw new Error('Failed to load settings');
        const data: EnrichmentStatus = await res.json();
        if (active) {
          setStatus(data);
          setEnabled(data.enabled);
          if (!data.hasKey) setIsEditingKey(true);
        }
      })
      .catch(() => {
        if (active) {
          setMessage({
            type: 'error',
            text: 'Failed to load enrichment settings. Make sure you are signed in as an administrator.',
          });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);

    try {
      const payload: { action: 'save'; enabled: boolean; apiKey?: string } = {
        action: 'save',
        enabled,
      };

      if (isEditingKey && apiKey.trim()) {
        payload.apiKey = apiKey.trim();
      }

      const res = await fetch('/api/admin/settings/enrichment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const result = await res.json();
      if (!res.ok) throw new Error(result.error || 'Failed to save configuration');

      setMessage({
        type: 'success',
        text: result.message || 'Configuration updated successfully.',
      });
      setIsEditingKey(false);
      setApiKey('');
      setStatus(result);
      setEnabled(result.enabled);
    } catch (err: unknown) {
      setMessage({ type: 'error', text: err instanceof Error ? err.message : 'Save failed' });
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setMessage(null);

    try {
      const keyToTest = isEditingKey && apiKey.trim() ? apiKey.trim() : undefined;
      const res = await fetch('/api/admin/settings/enrichment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'test', apiKey: keyToTest }),
      });

      const result = await res.json();
      if (result.success) {
        setMessage({ type: 'success', text: result.message });
      } else {
        setMessage({ type: 'error', text: result.message || 'Connection test failed' });
      }
    } catch (err: unknown) {
      setMessage({ type: 'error', text: err instanceof Error ? err.message : 'Test failed' });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8 text-ink font-sans">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink">
          External Enrichment &amp; Threat Intelligence
        </h1>
        <p className="mt-1.5 text-sm text-muted">
          Manage AbuseIPDB API key and server-side reputation lookups. Lookups are securely executed
          by the backend and cached locally for 7 days.
        </p>
      </div>

      {/* Tabs */}
      <SettingsNav />

      {/* Alerts */}
      {message && (
        <div
          role="status"
          className={`flex items-start gap-3 rounded-card border p-4 text-xs font-medium ${
            message.type === 'success'
              ? 'border-threat-clean-border bg-threat-clean-bg text-threat-clean'
              : 'border-threat-critical-border bg-threat-critical-bg text-threat-critical'
          }`}
        >
          {message.type === 'success' ? (
            <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle aria-hidden="true" className="h-4 w-4 shrink-0" />
          )}
          <span>{message.text}</span>
        </div>
      )}

      {/* Main Configuration Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left 2 Cols: Form */}
        <div className="space-y-6 lg:col-span-2">
          <form
            onSubmit={handleSave}
            className="space-y-6 rounded-card border border-rule bg-paper-2 p-6 shadow-card"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-4">
              <div>
                <h2 className="text-base font-semibold text-ink">AbuseIPDB Integration</h2>
                <p className="text-xs text-muted mt-0.5">
                  Query global unicast IP reputation scores and malicious report telemetry.
                </p>
              </div>
              <span
                className={`inline-flex items-center rounded-pill px-2.5 py-0.5 text-xs font-medium border ${
                  status?.enabled && status?.hasKey
                    ? 'bg-threat-clean-bg text-threat-clean border-threat-clean-border'
                    : 'bg-paper-3 text-muted border-rule'
                }`}
              >
                {status?.enabled && status?.hasKey ? 'Active' : 'Disabled'}
              </span>
            </div>

            {/* Toggle Enable */}
            <div className="flex items-start justify-between gap-4">
              <div>
                <label htmlFor="enrichment-toggle" className="text-sm font-medium text-ink">
                  Enable External Enrichment
                </label>
                <p className="text-xs text-muted mt-0.5">
                  Allow SOC analysts to query AbuseIPDB for live reputation scoring.
                </p>
              </div>
              <input
                id="enrichment-toggle"
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="mt-1 h-4 w-4 rounded accent-accent"
              />
            </div>

            {/* API Key Input */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label htmlFor="abuseipdb-key" className="text-sm font-medium text-ink">
                  AbuseIPDB API Key
                </label>
                {status?.hasKey && !isEditingKey && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditingKey(true);
                      setApiKey('');
                    }}
                    className="text-xs font-medium text-accent hover:text-accent-hover underline"
                  >
                    Change Key
                  </button>
                )}
              </div>

              {status?.hasKey && !isEditingKey ? (
                <div className="flex items-center justify-between rounded-control border border-rule bg-paper-3 px-3.5 py-2.5 text-xs text-ink">
                  <span className="font-mono">{status.maskedKey}</span>
                  <span className="text-xs text-muted">Source: {status.source}</span>
                </div>
              ) : (
                <div className="relative">
                  <input
                    id="abuseipdb-key"
                    type={showKey ? 'text' : 'password'}
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder="Enter AbuseIPDB API key (e.g. 80-character hex token)…"
                    className="h-10 w-full rounded-control border border-field-border bg-paper px-3.5 pr-10 font-mono text-xs text-ink placeholder:font-sans placeholder:text-muted focus:border-accent"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey(!showKey)}
                    className="absolute right-3 top-3 text-muted hover:text-ink transition-colors"
                    aria-label={showKey ? 'Hide key' : 'Show key'}
                  >
                    {showKey ? (
                      <EyeOff aria-hidden="true" className="h-4 w-4" />
                    ) : (
                      <Eye aria-hidden="true" className="h-4 w-4" />
                    )}
                  </button>
                </div>
              )}
              <p className="text-xs text-muted">
                Register a free account at{' '}
                <a
                  href="https://www.abuseipdb.com/account/api"
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-accent underline hover:text-accent-hover"
                >
                  abuseipdb.com
                </a>{' '}
                to generate your API key (1,000 queries/day on free tier).
              </p>
            </div>

            {/* Actions */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="submit"
                disabled={saving || loading}
                className="h-9 rounded-control bg-accent px-4 text-xs font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap transition-colors"
              >
                {saving ? 'Saving…' : 'Save Configuration'}
              </button>

              <button
                type="button"
                onClick={handleTest}
                disabled={testing || (!status?.hasKey && !apiKey.trim())}
                className="inline-flex h-9 items-center gap-1.5 rounded-control border border-rule bg-paper-3 px-3.5 text-xs font-medium text-ink-2 hover:bg-paper-hover hover:text-ink disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap transition-colors"
              >
                <Zap
                  aria-hidden="true"
                  className={`h-3.5 w-3.5 shrink-0 ${
                    testing ? 'animate-pulse text-threat-suspicious' : 'text-accent'
                  }`}
                />
                <span>{testing ? 'Testing connection…' : 'Test API Key'}</span>
              </button>
            </div>
          </form>
        </div>

        {/* Right 1 Col: OPSEC & Architecture Notice */}
        <div className="space-y-4">
          <div className="rounded-card border border-rule bg-paper-2 p-5 space-y-3 shadow-card">
            <div className="flex items-center gap-2 text-sm font-semibold text-ink border-b border-rule pb-2.5">
              <ShieldAlert aria-hidden="true" className="h-4 w-4 text-accent shrink-0" />
              <span>OPSEC &amp; Privacy Rules</span>
            </div>
            <ul className="space-y-2.5 text-xs text-ink-2 leading-relaxed">
              <li>
                <strong className="text-ink">No Egress for Private IPs:</strong> RFC 1918, CGNAT,
                loopback, and LAN addresses are automatically rejected from external lookup.
              </li>
              <li>
                <strong className="text-ink">7-Day Local Cache:</strong> Queried indicators are
                persisted in PostgreSQL to conserve API quota and avoid duplicate external traffic.
              </li>
              <li>
                <strong className="text-ink">Zero Backend Restarts:</strong> Keys configured here
                are saved directly to PostgreSQL and take effect immediately across all analyst
                sessions.
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
