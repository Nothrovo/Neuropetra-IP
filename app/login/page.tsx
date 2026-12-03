'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Shield } from 'lucide-react';
import ThemeToggle from '@/components/ThemeToggle';

export default function LoginPage() {
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setPending(true);
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: form.get('username'),
          password: form.get('password'),
        }),
      });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error ?? 'Sign in failed');
      }
      const from = new URLSearchParams(window.location.search).get('from');
      let target = '/';
      if (
        from?.startsWith('/') &&
        !from.startsWith('//') &&
        !/[\\\s\u0000-\u001f]/.test(from) &&
        !/%(?:2f|5c|0[ad])/i.test(from)
      ) {
        const url = new URL(from, window.location.origin);
        if (
          url.origin === window.location.origin &&
          !['/login', '/setup'].includes(url.pathname)
        ) {
          target = url.pathname + url.search + url.hash;
        }
      }
      window.location.assign(target);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Sign in failed');
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-4rem)] max-w-md flex-col justify-center px-4 py-12 font-sans">
      <div className="rounded-card border border-rule bg-paper-2 p-8 shadow-card space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-mint-tint text-accent">
              <Shield aria-hidden="true" className="h-5 w-5" />
            </span>
            <div>
              <span className="block text-sm font-bold text-ink">
                Neuropetra <span className="font-medium text-muted">IP</span>
              </span>
              <span className="block text-xs text-muted">SOC Threat Intelligence</span>
            </div>
          </div>
          <ThemeToggle />
        </div>

        <div className="space-y-1.5 border-t border-rule pt-5">
          <h1 className="text-2xl font-bold tracking-tight text-ink">Sign in</h1>
          <p className="text-sm text-muted">
            Use your installation account. Access is restricted to authorized users.
          </p>
        </div>

        <form onSubmit={submit} className="space-y-4">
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
              className="h-10 w-full rounded-control border border-field-border bg-paper px-3.5 text-sm text-ink transition-colors focus:border-accent"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="password" className="block text-xs font-medium text-ink-2">
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              maxLength={256}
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
            {pending ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <p className="border-t border-rule pt-4 text-xs text-muted">
          New installation?{' '}
          <Link href="/setup" className="font-medium text-accent underline hover:text-accent-hover">
            Set up administrator
          </Link>
          . A local operator token is required.
        </p>
      </div>
    </div>
  );
}
