'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Activity,
  Building2,
  FileDown,
  LogOut,
  ScanSearch,
  Search,
  Settings,
  Shield,
} from 'lucide-react';
import { validateIpOrCidr } from '../lib/ip-validator';
import type { InvestigationSession } from './investigation/investigation-state';
import ThemeToggle from './ThemeToggle';

export function NavbarView({
  pathname,
  session,
  searchQuery,
  onSearchChange,
  onSearch,
  onLogout,
  searchInputRef,
}: {
  pathname: string;
  session: InvestigationSession | null;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onSearch: (event: React.FormEvent) => void;
  onLogout: () => void;
  searchInputRef?: React.RefObject<HTMLInputElement | null>;
}) {
  if (pathname === '/login' || pathname === '/setup') return null;

  const links = [
    { href: '/investigate', label: 'Investigate', icon: ScanSearch },
    { href: '/providers', label: 'Providers / ASN', icon: Building2 },
    { href: '/dashboard', label: 'Analytics', icon: Activity },
    { href: '/blocklist', label: 'Blocklist Feeds', icon: FileDown },
  ];

  if (
    session?.user.role === 'admin' &&
    (session.permissions.includes('database:read') ||
      session.permissions.includes('database:manage'))
  ) {
    links.push({ href: '/settings/database', label: 'Settings', icon: Settings });
  }

  const renderLinks = () =>
    links.map((link) => {
      const Icon = link.icon;
      const active =
        pathname === link.href ||
        (link.href === '/settings/database'
          ? pathname.startsWith('/settings')
          : pathname.startsWith(`${link.href}/`));
      return (
        <Link
          key={link.href}
          href={link.href}
          aria-current={active ? 'page' : undefined}
          className={`flex shrink-0 items-center gap-1.5 rounded-control px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
            active
              ? 'bg-mint-tint text-accent font-semibold'
              : 'text-ink-2 hover:bg-paper-3 hover:text-ink'
          }`}
        >
          <Icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
          <span>{link.label}</span>
        </Link>
      );
    });

  return (
    <header className="sticky top-0 z-[var(--z-sticky-nav)] border-b border-rule bg-paper-2/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2.5 sm:px-6 lg:px-8">
        {/* Brand & Desktop Navigation */}
        <div className="flex items-center gap-5 min-w-0">
          <Link
            href="/"
            aria-label="Neuropetra IP home"
            aria-current={pathname === '/' ? 'page' : undefined}
            className="flex shrink-0 items-center gap-2 rounded-control px-1 py-0.5 text-sm font-bold text-ink whitespace-nowrap transition-colors hover:text-accent"
          >
            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-control bg-mint-tint text-accent">
              <Shield aria-hidden="true" className="h-4 w-4" />
            </span>
            <span>
              Neuropetra <span className="font-medium text-muted">IP</span>
            </span>
          </Link>
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-1 lg:flex"
          >
            {renderLinks()}
          </nav>
        </div>

        {/* Global Search, Theme Toggle & User Profile Toolbar */}
        <div className="flex shrink-0 items-center gap-2.5">
          <form onSubmit={onSearch} role="search" className="relative w-36 sm:w-48 lg:w-56">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted"
            />
            <input
              ref={searchInputRef}
              aria-label="Search IP or ASN"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search IP or ASN…"
              className="h-8 w-full rounded-control border border-field-border bg-paper pl-8 pr-7 font-mono text-xs text-ink placeholder:font-sans placeholder:text-muted transition-colors focus:border-accent"
            />
            <kbd
              aria-hidden="true"
              className="pointer-events-none absolute right-2 top-1.5 hidden sm:inline-flex h-5 items-center rounded border border-rule bg-paper-3 px-1.5 font-mono text-[11px] text-muted"
            >
              /
            </kbd>
          </form>

          {/* User Profile Badge */}
          <div
            className="hidden items-center border-l border-rule pl-3 sm:flex"
            title={
              session
                ? `Role: ${session.user.role} | Permissions: ${session.permissions.join(', ')}`
                : undefined
            }
          >
            <div className="flex flex-col text-right leading-tight">
              <span className="text-xs font-semibold text-ink">
                {session?.user.username ?? 'Session unavailable'}
              </span>
              <span className="text-[11px] text-muted capitalize">
                {session?.user.role ?? 'analyst'}
              </span>
              <span className="sr-only">
                {session
                  ? `${session.user.role} (${session.permissions.join(', ')})`
                  : 'Permissions unavailable'}
              </span>
            </div>
          </div>

          <ThemeToggle />

          {/* Logout Button */}
          <button
            type="button"
            aria-label="Log out"
            title="Sign out"
            onClick={onLogout}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-control border border-rule bg-paper-3 text-ink-2 transition-colors hover:bg-paper-hover hover:text-ink"
          >
            <LogOut aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Mobile Navigation Row */}
      <nav
        aria-label="Mobile navigation"
        className="flex gap-1 overflow-x-auto border-t border-rule px-4 py-2 lg:hidden"
      >
        {renderLinks()}
      </nav>
    </header>
  );
}

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [session, setSession] = useState<InvestigationSession | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (pathname === '/login' || pathname === '/setup') return;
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
  }, [pathname]);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target?.isContentEditable ||
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName ?? '')
      )
        return;
      if (event.key === '/' || (event.key === 'k' && (event.metaKey || event.ctrlKey))) {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  return (
    <NavbarView
      pathname={pathname}
      session={pathname === '/login' || pathname === '/setup' ? null : session}
      searchQuery={query}
      onSearchChange={setQuery}
      searchInputRef={searchInputRef}
      onSearch={(event) => {
        event.preventDefault();
        const value = query.trim();
        if (!value) return;
        const validated = validateIpOrCidr(value);
        router.push(
          validated.valid && validated.type !== 'cidr'
            ? `/ip/${encodeURIComponent(validated.cleanValue)}`
            : `/providers?q=${encodeURIComponent(value)}`
        );
        setQuery('');
      }}
      onLogout={async () => {
        try {
          const response = await fetch('/api/auth/logout', { method: 'POST' });
          if (!response.ok) return;
          setSession(null);
          router.push('/login');
          router.refresh();
        } catch {
          /* Keep the current session visible if logout did not succeed. */
        }
      }}
    />
  );
}
