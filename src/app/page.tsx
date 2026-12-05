"use client";

import React, { useState, useEffect } from 'react';
import { AppHeader, type AppView } from '@/components/layout/AppHeader';
import { PdfUploadArea } from '@/components/PdfUploadArea';
import { ChatView } from '@/components/ChatView';
import { DocumentList, Document } from '@/components/DocumentList';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/components/auth/AuthProvider';
import { AuthDialog } from '@/components/auth/AuthDialog';
import { cn } from '@/lib/utils';

export default function Home() {
  const { isAuthenticated } = useAuth();
  const [currentDoc, setCurrentDoc] = useState<Document | null>(null);
  const [showUpload, setShowUpload] = useState(false);
  const [isClient, setIsClient] = useState(false);
  const [authDialogOpen, setAuthDialogOpen] = useState(false);
  const [authDialogTab, setAuthDialogTab] = useState<'login' | 'register'>('login');

  useEffect(() => {
    setIsClient(true);
  }, []);

  const handleDocumentSelect = (doc: Document) => {
    setCurrentDoc(doc);
    setShowUpload(false);
  };

  const handleUploadNew = () => {
    setCurrentDoc(null);
    setShowUpload(true);
  };

  const handleGoToDocuments = () => {
    setCurrentDoc(null);
    setShowUpload(false);
    setTimeout(() => {
      document.getElementById('your-documents')?.scrollIntoView({ behavior: 'smooth' });
    }, 10);
  };

  if (!isClient) {
    return null;
  }

  const view: AppView = currentDoc ? 'chat' : showUpload ? 'upload' : 'documents';
  const isChat = isAuthenticated && view === 'chat';

  return (
    <div className={cn('flex flex-col bg-background', isChat ? 'h-dvh overflow-hidden' : 'min-h-dvh')}>
      <AppHeader
        view={isAuthenticated ? view : undefined}
        onUploadNew={handleUploadNew}
        onGoToDocuments={handleGoToDocuments}
      />

      <main className={cn('flex flex-1 flex-col', isChat && 'min-h-0')}>
        {!isAuthenticated ? (
          <Landing
            onSignIn={() => { setAuthDialogTab('login'); setAuthDialogOpen(true); }}
            onRegister={() => { setAuthDialogTab('register'); setAuthDialogOpen(true); }}
          />
        ) : currentDoc ? (
          <ChatView document={currentDoc} onBack={handleGoToDocuments} />
        ) : showUpload ? (
          <PdfUploadArea onPdfReady={handleDocumentSelect} onCancel={() => setShowUpload(false)} />
        ) : (
          <DocumentList onSelectDocument={handleDocumentSelect} onUploadNew={handleUploadNew} />
        )}
      </main>

      {!isChat && (
        <footer className="border-t border-border">
          <div className="mx-auto w-full max-w-6xl px-4 py-6 text-sm text-muted-foreground sm:px-6">
            © {new Date().getFullYear()} DocAsk
          </div>
        </footer>
      )}

      {!isAuthenticated && (
        <AuthDialog open={authDialogOpen} onOpenChange={setAuthDialogOpen} defaultTab={authDialogTab} />
      )}
    </div>
  );
}

function Landing({ onSignIn, onRegister }: { onSignIn: () => void; onRegister: () => void }) {
  return (
    <>
      <section className="mx-auto grid w-full max-w-6xl items-center gap-14 px-4 pb-16 pt-10 sm:px-6 md:pt-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.02fr)] lg:gap-16 lg:pb-24 lg:pt-20">
        <div>
          <h1 className="max-w-[16ch] text-balance font-condensed text-[2.625rem] font-semibold leading-[1.03] tracking-[-0.025em] sm:text-[3.25rem] lg:text-[3.75rem]">
            Ask your PDF a question. Get the answer and the page it came from.
          </h1>
          <p className="mt-6 max-w-[36rem] text-lg leading-relaxed text-muted-foreground">
            DocAsk answers only from the document you upload and cites the pages it used, so you can
            check every answer yourself.
          </p>

          <div className="mt-9 max-w-md rounded-xl border border-border bg-card p-5 sm:p-6">
            <h2 className="text-lg font-semibold tracking-[-0.01em]">Welcome to DocAsk</h2>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              Sign in to see your documents, or create an account to upload your first PDF.
            </p>
            <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
              <Button className="sm:flex-1" onClick={onSignIn}>Sign in</Button>
              <Button variant="outline" className="sm:flex-1" onClick={onRegister}>Create an account</Button>
            </div>
          </div>
        </div>

        <HeroExample />
      </section>

      <section aria-labelledby="how-it-works" className="border-t border-border">
        <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 lg:py-16">
          <h2 id="how-it-works" className="font-condensed text-2xl font-semibold tracking-[-0.02em]">
            How it works
          </h2>
          <ol className="mt-8 grid gap-x-10 gap-y-8 md:grid-cols-3">
            {[
              {
                title: 'Upload a PDF',
                body: 'Files up to 10 MB. DocAsk reads the text and indexes it so it can find the right passages.',
              },
              {
                title: 'Ask in plain language',
                body: 'Ask follow-up questions too. DocAsk keeps track of the conversation for each document.',
              },
              {
                title: 'Check the source',
                body: "Each answer lists the pages it drew from. If the PDF doesn't cover your question, DocAsk says so instead of guessing.",
              },
            ].map((step, i) => (
              <li key={step.title} className="max-w-sm">
                <div className="flex items-center gap-3">
                  <span
                    aria-hidden
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-input text-[13px] font-semibold tabular-nums"
                  >
                    {i + 1}
                  </span>
                  <h3 className="font-semibold">{step.title}</h3>
                </div>
                <p className="mt-2.5 text-[15px] leading-relaxed text-muted-foreground">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  );
}

/** The landing page's one illustration: a page with the cited passage, and the answer that cites it. */
function HeroExample() {
  return (
    <figure className="relative mx-auto w-full max-w-[34rem] lg:max-w-none">
      <figcaption className="sr-only">
        Example: asked how much notice a tenant must give, DocAsk answers from a rental agreement and
        cites page 4, where the clause is highlighted.
      </figcaption>

      <div aria-hidden className="relative">
        <div className="relative ml-auto w-[90%] rotate-[1.25deg] rounded-[3px] bg-card px-7 pb-6 pt-6 font-serif text-[13px] leading-[1.7] text-card-foreground shadow-[0_1px_2px_hsl(220_30%_10%/0.06),0_18px_40px_-12px_hsl(220_30%_10%/0.22)] ring-1 ring-border dark:shadow-[0_1px_2px_hsl(0_0%_0%/0.4),0_18px_40px_-12px_hsl(0_0%_0%/0.7)] sm:px-9 sm:text-[14px]">
          <div className="flex items-baseline justify-between font-sans text-[11px] text-muted-foreground">
            <span>Rental agreement</span>
            <span className="tabular-nums">4</span>
          </div>
          <p className="mt-5 text-[15px] font-semibold">7. Ending the tenancy</p>
          <p className="mt-2">
            7.1 Either party may end this agreement once the lock-in period of six months has passed.
          </p>
          <p className="mt-2">
            7.2{' '}
            <mark className="highlight-mark animate-highlight-sweep bg-transparent">
              The Tenant must give the Landlord at least two months’ written notice before vacating the
              premises.
            </mark>
          </p>
          <p className="mt-2">
            7.3 The security deposit will be refunded within 30 days of the keys being returned, less the
            cost of repairing any damage beyond normal wear and tear.
          </p>
          <p className="mt-2 pb-14 sm:pb-16">
            7.4 Notice may be delivered by hand or by email to the addresses listed in clause 12.
          </p>
        </div>

        <div className="relative -mt-14 w-[86%] rounded-xl border border-border bg-background/95 p-4 shadow-[0_10px_30px_-14px_hsl(220_30%_10%/0.28)] backdrop-blur sm:-mt-16 sm:p-5 dark:shadow-[0_10px_30px_-14px_hsl(0_0%_0%/0.8)]">
          <p className="ml-auto w-fit max-w-[88%] rounded-2xl rounded-br-md bg-secondary px-3.5 py-2 text-sm leading-snug">
            How much notice do I have to give before moving out?
          </p>
          <p className="mt-3.5 font-serif text-[15.5px] leading-relaxed">
            You need to give your landlord at least two months’ written notice before you move out.
          </p>
          <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
            <span>Sources</span>
            <span className="rounded-[4px] bg-highlight px-1.5 py-0.5 text-[12px] font-medium text-highlight-foreground">
              p. 4
            </span>
          </div>
        </div>
      </div>
    </figure>
  );
}
