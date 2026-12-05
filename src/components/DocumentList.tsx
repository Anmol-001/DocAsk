"use client";

import React, { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { FileText, FileUp, Loader2, Trash2 } from 'lucide-react';
import { apiClient } from '@/lib/api';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/components/auth/AuthProvider';
import { cn } from '@/lib/utils';

export interface Document {
  _id: string;
  fileName: string;
  status: 'UPLOADED' | 'EXTRACTING' | 'CHUNKING' | 'EMBEDDING' | 'READY' | 'PROCESSING_FAILED';
  createdAt: string;
}

interface DocumentListProps {
  onSelectDocument: (doc: Document) => void;
  onUploadNew: () => void;
}

type StatusTone = 'ready' | 'progress' | 'failed';

const STATUS: Record<Document['status'], { label: string; tone: StatusTone }> = {
  READY: { label: 'Ready', tone: 'ready' },
  UPLOADED: { label: 'Queued', tone: 'progress' },
  EXTRACTING: { label: 'Reading text', tone: 'progress' },
  CHUNKING: { label: 'Splitting text', tone: 'progress' },
  EMBEDDING: { label: 'Indexing', tone: 'progress' },
  PROCESSING_FAILED: { label: 'Failed', tone: 'failed' },
};

export function DocumentStatus({ status, className }: { status: Document['status']; className?: string }) {
  const { label, tone } = STATUS[status] ?? { label: status, tone: 'progress' as StatusTone };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap text-sm',
        tone === 'failed' ? 'text-destructive' : 'text-muted-foreground',
        className
      )}
    >
      <span
        aria-hidden
        className={cn(
          'h-2 w-2 rounded-full',
          tone === 'ready' && 'bg-success',
          tone === 'failed' && 'bg-destructive',
          tone === 'progress' && 'animate-pulse bg-muted-foreground'
        )}
      />
      {label}
    </span>
  );
}

/** Icon, name, then (from md up) date and status columns. Shared by the column header and rows. */
const ROW_GRID = 'grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 md:grid-cols-[auto_minmax(0,1fr)_9rem_8.5rem]';

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

export function DocumentList({ onSelectDocument, onUploadNew }: DocumentListProps) {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Document | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();

  const fetchDocuments = useCallback(async () => {
    try {
      setLoadFailed(false);
      const data = await apiClient.get<Document[]>('/documents');
      setDocuments(data);
    } catch (error) {
      console.error('Error fetching documents:', error);
      setLoadFailed(true);
      toast({
        title: "Couldn't load your documents",
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    if (!isAuthenticated) return;
    fetchDocuments();
  }, [isAuthenticated, fetchDocuments]);

  const handleDelete = (doc: Document) => {
    setDeletingId(doc._id);
    apiClient.delete(`/documents/${doc._id}`).then(() => {
      setDocuments(prev => prev.filter(d => d._id !== doc._id));
      toast({ title: 'Document deleted' });
    }).catch((err: any) => {
      console.error(err);
      toast({ title: "Couldn't delete the document", description: 'Try again in a moment.', variant: 'destructive' });
    }).finally(() => {
      setDeletingId(null);
    });
  };

  if (!isAuthenticated) return null;

  const count = documents.length;

  return (
    <section id="your-documents" className="mx-auto w-full max-w-6xl scroll-mt-20 px-4 py-10 sm:px-6 lg:py-14">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          <h1 className="font-condensed text-[2.25rem] font-semibold leading-tight tracking-[-0.025em]">
            Your documents
          </h1>
          <p className="mt-1 text-muted-foreground" aria-live="polite">
            {isLoading
              ? 'Loading…'
              : count === 0
                ? 'Upload a PDF to ask questions about it.'
                : `${count} ${count === 1 ? 'PDF' : 'PDFs'}. Open one to ask questions about it.`}
          </p>
        </div>
        {!isLoading && count > 0 && (
          <Button onClick={onUploadNew}>
            <FileUp />
            Upload PDF
          </Button>
        )}
      </div>

      {isLoading ? (
        <ul aria-busy="true" aria-label="Loading documents" className="mt-8 divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {[0, 1, 2].map(i => (
            <li key={i} className="flex items-center gap-4 px-4 py-4">
              <span className="h-10 w-10 shrink-0 animate-pulse rounded-lg bg-muted" />
              <span className="flex-1 space-y-2">
                <span className="block h-3.5 w-1/2 animate-pulse rounded bg-muted" />
                <span className="block h-3 w-1/4 animate-pulse rounded bg-muted" />
              </span>
            </li>
          ))}
        </ul>
      ) : loadFailed && count === 0 ? (
        <div className="mt-8 rounded-xl border border-border bg-card px-6 py-12 text-center">
          <h2 className="text-lg font-semibold">Your documents didn't load</h2>
          <p className="mx-auto mt-1.5 max-w-sm text-muted-foreground">
            DocAsk couldn't reach the server. Check your connection, then try again.
          </p>
          <Button variant="outline" className="mt-6" onClick={() => { setIsLoading(true); fetchDocuments(); }}>
            Try again
          </Button>
        </div>
      ) : count === 0 ? (
        <div className="mt-8 rounded-xl border border-dashed border-input bg-card px-6 py-14 text-center">
          <EmptyPage />
          <h2 className="mt-6 text-lg font-semibold">No documents yet</h2>
          <p className="mx-auto mt-1.5 max-w-sm text-muted-foreground">
            Upload a PDF and DocAsk will index it, so you can ask questions and see the pages each answer comes from.
          </p>
          <Button className="mt-6" onClick={onUploadNew}>
            <FileUp />
            Upload PDF
          </Button>
        </div>
      ) : (
        <div className="mt-8 overflow-hidden rounded-xl border border-border bg-card">
          <div aria-hidden className="hidden items-center gap-2 border-b border-border bg-muted/50 pl-3 pr-3 text-xs font-medium text-muted-foreground md:flex">
            <div className={cn(ROW_GRID, 'flex-1 px-2 py-2.5')}>
              <span className="w-10" />
              <span>Name</span>
              <span>Uploaded</span>
              <span>Status</span>
            </div>
            <span className="w-10 shrink-0" />
          </div>
          <ul className="divide-y divide-border">
          {documents.map(doc => {
            const isDeleting = deletingId === doc._id;
            return (
              <li
                key={doc._id}
                className={cn(
                  'flex items-center gap-2 pl-2 pr-2 transition-colors hover:bg-accent/50 sm:pl-3 sm:pr-3',
                  isDeleting && 'pointer-events-none opacity-60'
                )}
              >
                <button
                  type="button"
                  onClick={() => onSelectDocument(doc)}
                  className={cn(
                    ROW_GRID,
                    'min-w-0 flex-1 rounded-lg px-2 py-3.5 text-left ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
                  )}
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
                    <FileText className="h-[1.125rem] w-[1.125rem]" aria-hidden />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-medium" title={doc.fileName}>{doc.fileName}</span>
                    <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm text-muted-foreground md:hidden">
                      <span>Uploaded {formatDate(doc.createdAt)}</span>
                      <DocumentStatus status={doc.status} />
                    </span>
                  </span>
                  <span className="hidden text-sm text-muted-foreground md:block">
                    <span className="sr-only">Uploaded </span>
                    {formatDate(doc.createdAt)}
                  </span>
                  <DocumentStatus status={doc.status} className="hidden md:inline-flex" />
                </button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Delete ${doc.fileName}`}
                  title="Delete"
                  className="shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  onClick={() => setPendingDelete(doc)}
                  disabled={isDeleting}
                >
                  {isDeleting ? <Loader2 className="animate-spin" /> : <Trash2 />}
                </Button>
              </li>
            );
          })}
          </ul>
        </div>
      )}

      <AlertDialog open={!!pendingDelete} onOpenChange={(open) => { if (!open) setPendingDelete(null); }}>
        <AlertDialogContent className="bg-card sm:rounded-xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="break-words">Delete {pendingDelete?.fileName}?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes the PDF and every conversation about it. You can't undo this.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => { if (pendingDelete) handleDelete(pendingDelete); }}
            >
              Delete document
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

/** A blank page with an empty highlight: there's nothing to read yet. */
function EmptyPage() {
  return (
    <svg viewBox="0 0 64 76" aria-hidden className="mx-auto h-[76px] w-16 text-muted-foreground">
      <path
        d="M10 2.5h31.5L61.5 22.5V69a4.5 4.5 0 0 1-4.5 4.5H10A4.5 4.5 0 0 1 5.5 69V7A4.5 4.5 0 0 1 10 2.5Z"
        className="fill-card"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M41.5 2.5V18a4.5 4.5 0 0 0 4.5 4.5h15.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <rect x="14" y="31" width="30" height="3" rx="1.5" fill="currentColor" opacity="0.35" />
      <rect x="12" y="39.5" width="40" height="8" rx="2" className="fill-highlight" opacity="0.85" />
      <rect x="14" y="53" width="36" height="3" rx="1.5" fill="currentColor" opacity="0.35" />
      <rect x="14" y="61" width="22" height="3" rx="1.5" fill="currentColor" opacity="0.35" />
    </svg>
  );
}
