import React from 'react';
import { cn } from '@/lib/utils';

/** DocAsk's mark: a page with a folded corner and one highlighted line. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 28" aria-hidden className={cn('h-7 w-7 text-foreground', className)}>
      {/* page */}
      <path
        d="M7 2h10.6a2 2 0 0 1 1.42.59l4.4 4.4A2 2 0 0 1 24 8.4V24a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Z"
        fill="currentColor"
      />
      {/* folded corner */}
      <path d="M18 2.4V7a1.6 1.6 0 0 0 1.6 1.6h4.1" fill="none" stroke="hsl(var(--background))" strokeOpacity="0.55" strokeWidth="1.2" />
      {/* text lines, the middle one highlighted */}
      <rect x="8.5" y="11" width="8" height="1.8" rx="0.9" fill="hsl(var(--background))" fillOpacity="0.55" />
      <rect x="7.2" y="14.6" width="13.6" height="4" rx="1" fill="hsl(var(--highlight))" />
      <rect x="8.5" y="15.75" width="10.5" height="1.7" rx="0.85" fill="hsl(var(--highlight-foreground))" fillOpacity="0.85" />
      <rect x="8.5" y="21" width="6.5" height="1.8" rx="0.9" fill="hsl(var(--background))" fillOpacity="0.55" />
    </svg>
  );
}
