'use client';

import React from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme } from './ThemeProvider';

export function ThemeToggle({ showLabel = false }: { showLabel?: boolean }) {
  const { theme, cycleTheme } = useTheme();

  const label =
    theme === 'light' ? 'Light theme' : theme === 'dark' ? 'Dark theme' : 'System theme';
  const shortLabel = theme === 'light' ? 'Light' : theme === 'dark' ? 'Dark' : 'Auto';

  return (
    <button
      type="button"
      onClick={cycleTheme}
      title={`${label} — click to switch`}
      aria-label={`Switch display theme (current: ${label})`}
      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-line bg-white px-2.5 py-2 text-xs font-semibold text-forest hover:border-forest/40 hover:bg-sage"
    >
      {theme === 'light' && <Sun className="h-4 w-4 text-amber" />}
      {theme === 'dark' && <Moon className="h-4 w-4 text-amber" />}
      {theme === 'system' && <Monitor className="h-4 w-4 text-forest" />}
      {showLabel && <span>{shortLabel}</span>}
    </button>
  );
}
