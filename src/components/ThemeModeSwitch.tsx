import React, { useEffect, useState } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';

export type ThemePreference = 'light' | 'dark' | 'system';

const STORAGE_KEY = 'hisobpro_theme';

export function applyThemePreference(pref: ThemePreference): void {
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  const shouldDark = pref === 'dark' || (pref === 'system' && prefersDark);

  const root = document.documentElement;
  if (shouldDark) {
    root.classList.add('dark');
    root.style.colorScheme = 'dark';
  } else {
    root.classList.remove('dark');
    root.style.colorScheme = 'light';
  }

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', shouldDark ? '#0B111A' : '#0D6E52');
  }
}

export function getSavedThemePreference(): ThemePreference {
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    if (val === 'light' || val === 'dark' || val === 'system') return val;
  } catch {
    // ignore
  }
  return 'light';
}

export function ThemeModeSwitch({ compact = false }: { compact?: boolean }) {
  const [pref, setPref] = useState<ThemePreference>(() => getSavedThemePreference());

  useEffect(() => {
    applyThemePreference(pref);
    try {
      localStorage.setItem(STORAGE_KEY, pref);
    } catch {
      // ignore
    }
  }, [pref]);

  useEffect(() => {
    if (pref !== 'system' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => applyThemePreference('system');
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [pref]);

  if (compact) {
    const nextPref: ThemePreference = pref === 'light' ? 'dark' : 'light';
    return (
      <button
        type="button"
        onClick={() => setPref(nextPref)}
        title={pref === 'dark' ? 'Yorug‘ rejim' : 'Qorong‘u rejim'}
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
      >
        {pref === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </button>
    );
  }

  const options: Array<{ id: ThemePreference; label: string; icon: React.ReactNode }> = [
    { id: 'light', label: 'Yorug‘', icon: <Sun className="h-3.5 w-3.5" /> },
    { id: 'dark', label: 'Qorong‘u', icon: <Moon className="h-3.5 w-3.5" /> },
    { id: 'system', label: 'Tizim', icon: <Monitor className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900 p-1">
      {options.map((opt) => {
        const active = pref === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => setPref(opt.id)}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              active
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {opt.icon}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
