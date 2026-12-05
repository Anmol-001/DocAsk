"use client";

import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useTheme } from '@/components/theme/ThemeProvider';

/** A two-position switch: sun on the left, moon on the right. */
export function ThemeToggle({ className }: { className?: string }) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label="Dark mode"
      title={isDark ? 'Dark mode is on' : 'Dark mode is off'}
      onClick={toggleTheme}
      className={cn(
        'relative inline-flex h-8 w-[3.25rem] shrink-0 items-center rounded-full border border-input bg-secondary',
        'ring-offset-background transition-colors hover:bg-accent',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
        className
      )}
    >
      <Sun aria-hidden className="absolute left-[0.4rem] h-3.5 w-3.5 text-muted-foreground" />
      <Moon aria-hidden className="absolute right-[0.4rem] h-3.5 w-3.5 text-muted-foreground" />
      <span
        aria-hidden
        className={cn(
          'relative z-10 flex h-6 w-6 items-center justify-center rounded-full bg-card text-foreground shadow-sm ring-1 ring-border',
          'transition-transform duration-200 ease-out',
          isDark ? 'translate-x-[23px]' : 'translate-x-[3px]'
        )}
      >
        {isDark ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
      </span>
    </button>
  );
}
