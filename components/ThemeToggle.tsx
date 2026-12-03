'use client';

import React, { useSyncExternalStore } from 'react';
import { Moon, Sun } from 'lucide-react';

const THEME_EVENT = 'neuropetra-theme-change';

function subscribe(callback: () => void) {
  window.addEventListener(THEME_EVENT, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(THEME_EVENT, callback);
    window.removeEventListener('storage', callback);
  };
}

function getSnapshot() {
  return document.documentElement.dataset.mode === 'dark';
}

function getServerSnapshot() {
  return false;
}

export default function ThemeToggle() {
  const isDark = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  function toggleTheme() {
    const nextDark = !isDark;
    const mode = nextDark ? 'dark' : 'light';
    if (nextDark) {
      document.documentElement.dataset.mode = 'dark';
    } else {
      delete document.documentElement.dataset.mode;
    }
    try {
      window.localStorage.setItem('neuropetra-theme', mode);
    } catch {
      /* Ignore storage failures in restricted browser contexts. */
    }
    window.dispatchEvent(new Event(THEME_EVENT));
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      aria-pressed={isDark}
      title={isDark ? 'Switch to Mint Breeze light mode' : 'Switch to Dark Pine SOC mode'}
      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-control border border-rule bg-paper-3 text-ink-2 transition-colors hover:bg-paper-hover hover:text-ink whitespace-nowrap"
    >
      {isDark ? (
        <Sun aria-hidden="true" className="h-4 w-4 text-accent" />
      ) : (
        <Moon aria-hidden="true" className="h-4 w-4 text-ink-2" />
      )}
    </button>
  );
}
