'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Database, KeyRound } from 'lucide-react';

export function SettingsNav() {
  const pathname = usePathname();

  const tabs = [
    {
      href: '/settings/enrichment',
      label: 'External Enrichment',
      description: 'AbuseIPDB API key and live reputation provider',
      icon: KeyRound,
    },
    {
      href: '/settings/database',
      label: 'Database Management',
      description: 'Maintenance plans, audits, and retention policies',
      icon: Database,
    },
  ];

  return (
    <div className="border-b border-rule">
      <nav className="flex gap-2 overflow-x-auto" aria-label="Settings Tabs">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = pathname === tab.href;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? 'page' : undefined}
              className={`group flex items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
                active
                  ? 'border-accent bg-mint-tint/45 text-accent font-semibold rounded-t-control'
                  : 'border-transparent text-ink-2 hover:border-rule-strong hover:bg-paper-3/60 hover:text-ink rounded-t-control'
              }`}
            >
              <Icon
                aria-hidden="true"
                className={`h-4 w-4 shrink-0 transition-colors ${
                  active ? 'text-accent' : 'text-muted group-hover:text-ink'
                }`}
              />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
