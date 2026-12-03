'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { CheckCircle2, Shield } from 'lucide-react';

export default function SetupPage() {
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [complete, setComplete] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    if (form.get('password') !== form.get('confirmation')) {
      setError('Passwords do not match');
      return;
    }
    setPending(true);
    try {
      const response = await fetch('/api/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: form.get('token'),
          username: form.get('username'),
          password: form.get('password'),
        }),
      });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error ?? 'Setup failed');
      }
      formElement.reset();
      setComplete(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Setup failed');
    } finally {
      setPending(false);
    }
  }

  if (complete) {
    return (
      <div className="mx-auto flex min-h-[calc(100dvh-4rem)] max-w-md flex-col justify-center px-4 py-12 font-sans">
        <div className="rounded-card border border-rule bg-paper-2 p-8 shadow-card space-y-5 text-center">
          <div className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-control bg-threat-clean-bg text-threat-clean border border-threat-clean-border">
            <CheckCircle2 aria-hidden="true" className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold text-ink">Administrator created</h1>
          <Link
            href="/login"
            className="inline-flex h-10 w-full items-center justify-center rounded-control bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover transition-colors"
          >
            Sign in
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-4rem)] max-w-md flex-col justify-center px-4 py-12 font-sans">
      <div className="rounded-card border border-rule bg-paper-2 p-8 shadow-card space-y-6">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-mint-tint text-accent">
            <Shield aria-hidden="true" className="h-5 w-5" />
          </span>
          <div>
            <span className="block text-sm font-bold text-ink">
              Neuropetra <span className="font-medium text-muted">IP</span>
            </span>
            <span className="block text-xs text-muted">Initial Installation</span>
          </div>
        </div>

        <div className="space-y-1.5 border-t border-rule pt-5">
          <h1 className="text-2xl font-bold tracking-tight text-ink">Set up administrator</h1>
          <p className="text-sm text-muted">
            First run only. Ask the local operator for a short-lived bootstrap token. Setup stays
            closed after installation.
          </p>
        </div>

        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="token" className="block text-xs font-medium text-ink-2">
              Bootstrap token
            </label>
            <input
              id="token"
              name="token"
              type="password"
              autoComplete="off"
              required
              minLength={43}
              maxLength={43}
              className="h-10 w-full rounded-control border border-field-border bg-paper px-3.5 font-mono text-sm text-ink transition-colors focus:border-accent"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="username" className="block text-xs font-medium text-ink-2">
              Username
            </label>
            <input
              id="username"
              name="username"
              autoComplete="username"
              required
              minLength={3}
              maxLength={64}
              pattern="[a-zA-Z0-9][a-zA-Z0-9_.-]{2,63}"
              className="h-10 w-full rounded-control border border-field-border bg-paper px-3.5 text-sm text-ink transition-colors focus:border-accent"
            />
          </div>

          <p id="password-policy" className="text-xs text-muted">
            Use 15 to 128 characters. Spaces and Unicode are welcome.
          </p>

          <div className="space-y-1.5">
            <label htmlFor="password" className="block text-xs font-medium text-ink-2">
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="new-password"
              aria-describedby="password-policy"
              required
              minLength={15}
              maxLength={128}
              className="h-10 w-full rounded-control border border-field-border bg-paper px-3.5 text-sm text-ink transition-colors focus:border-accent"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="confirmation" className="block text-xs font-medium text-ink-2">
              Confirm password
            </label>
            <input
              id="confirmation"
              name="confirmation"
              type="password"
              autoComplete="new-password"
              required
              minLength={15}
              maxLength={128}
              className="h-10 w-full rounded-control border border-field-border bg-paper px-3.5 text-sm text-ink transition-colors focus:border-accent"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-control border border-threat-critical-border bg-threat-critical-bg p-3 text-xs font-medium text-threat-critical"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={pending}
            className="h-10 w-full rounded-control bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-55 disabled:cursor-not-allowed whitespace-nowrap transition-colors"
          >
            {pending ? 'Creating account…' : 'Create administrator'}
          </button>
        </form>

        <div className="border-t border-rule pt-4">
          <Link
            href="/login"
            className="text-xs font-medium text-accent underline hover:text-accent-hover"
          >
            Back to sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
