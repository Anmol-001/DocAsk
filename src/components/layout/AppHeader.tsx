"use client";

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { FileUp, Files, LogOut } from 'lucide-react';
import { useAuth } from '@/components/auth/AuthProvider';
import { AuthDialog } from '@/components/auth/AuthDialog';
import { ThemeToggle } from '@/components/theme/ThemeToggle';
import { BrandMark } from '@/components/layout/BrandMark';
import { cn } from '@/lib/utils';

export type AppView = 'documents' | 'upload' | 'chat';

interface AppHeaderProps {
  /** Which signed-in screen is showing; used for the active nav state. */
  view?: AppView;
  onUploadNew?: () => void;
  onGoToDocuments?: () => void;
}

export function AppHeader({ view, onUploadNew, onGoToDocuments }: AppHeaderProps) {
  const { isAuthenticated, logout } = useAuth();
  const [authDialogOpen, setAuthDialogOpen] = useState(false);

  const brand = (
    <>
      <BrandMark />
      <span className="font-condensed text-[1.1875rem] font-semibold tracking-[-0.01em]">DocAsk</span>
    </>
  );

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border bg-background/85 backdrop-blur supports-[backdrop-filter]:bg-background/70">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-2 px-4 sm:px-6">
        {isAuthenticated ? (
          <button
            type="button"
            onClick={onGoToDocuments}
            className="mr-2 flex items-center gap-2.5 rounded-md ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            aria-label="DocAsk, go to your documents"
          >
            {brand}
          </button>
        ) : (
          <a
            href="/"
            className="mr-2 flex items-center gap-2.5 rounded-md ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            {brand}
          </a>
        )}

        {isAuthenticated && (
          <nav aria-label="Main" className="flex items-center">
            <Button
              variant="ghost"
              onClick={onGoToDocuments}
              aria-current={view === 'documents' ? 'page' : undefined}
              className={cn(
                'px-3 text-muted-foreground hover:text-foreground',
                view === 'documents' && 'text-foreground'
              )}
            >
              <Files />
              <span className="sr-only sm:not-sr-only">Documents</span>
            </Button>
          </nav>
        )}

        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          {isAuthenticated && view === 'chat' && onUploadNew && (
            <Button variant="outline" onClick={onUploadNew} className="px-3">
              <FileUp />
              <span className="sr-only sm:not-sr-only">Upload PDF</span>
            </Button>
          )}

          <ThemeToggle />

          {isAuthenticated ? (
            <Button variant="ghost" onClick={logout} className="px-3 text-muted-foreground hover:text-foreground">
              <LogOut />
              <span className="sr-only sm:not-sr-only">Logout</span>
            </Button>
          ) : (
            <Button onClick={() => setAuthDialogOpen(true)}>Sign in</Button>
          )}
        </div>
      </div>
      <AuthDialog open={authDialogOpen} onOpenChange={setAuthDialogOpen} />
    </header>
  );
}
