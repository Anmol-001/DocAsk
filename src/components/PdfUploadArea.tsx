"use client";

import React, { useCallback, useState, useEffect } from 'react';
import { useDropzone } from 'react-dropzone';
import { Button } from '@/components/ui/button';
import { AlertCircle, ArrowLeft, Check, Loader2, UploadCloud } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { apiClient } from '@/lib/api';
import { Document } from '@/components/DocumentList';
import { cn } from '@/lib/utils';

interface PdfUploadAreaProps {
  onPdfReady: (doc: Document) => void;
  onCancel?: () => void;
}

/** The ingestion pipeline as the person sees it. Each backend status maps to one step. */
const STEPS = [
  { label: 'Uploading', detail: 'Sending the file to DocAsk.' },
  { label: 'Reading the text', detail: 'Extracting text from every page.' },
  { label: 'Splitting into passages', detail: 'Breaking the text into searchable passages.' },
  { label: 'Indexing passages', detail: 'Making each passage findable by meaning.' },
  { label: 'Ready', detail: 'Opening your document.' },
];

const STEP_INDEX: Record<string, number> = {
  UPLOADING: 0,
  UPLOADED: 1,
  EXTRACTING: 1,
  CHUNKING: 2,
  EMBEDDING: 3,
  READY: 4,
};

export function PdfUploadArea({ onPdfReady, onCancel }: PdfUploadAreaProps) {
  const { toast } = useToast();
  const [isUploading, setIsUploading] = useState(false);
  const [pollingDocId, setPollingDocId] = useState<string | null>(null);
  const [pollingStatus, setPollingStatus] = useState<string>('');
  const [fileName, setFileName] = useState('');
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    let intervalId: NodeJS.Timeout;

    if (pollingDocId) {
      intervalId = setInterval(async () => {
        try {
          const doc = await apiClient.get<Document>(`/documents/${pollingDocId}`);
          setPollingStatus(doc.status);

          if (doc.status === 'READY') {
            clearInterval(intervalId);
            setPollingDocId(null);
            toast({ title: 'Document ready', description: 'Ask your first question.' });
            onPdfReady(doc);
          } else if (doc.status === 'PROCESSING_FAILED') {
            clearInterval(intervalId);
            setPollingDocId(null);
            toast({ title: 'Processing failed', description: "DocAsk couldn't read this PDF.", variant: 'destructive' });
            setFailure("DocAsk couldn't process that PDF. Scanned PDFs often have no selectable text to read. If yours has text, try uploading it again.");
            setIsUploading(false);
          }
        } catch (error) {
          console.error("Polling error", error);
        }
      }, 2000);
    }

    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, [pollingDocId, onPdfReady, toast]);

  const handleFile = useCallback(
    async (file: File | null) => {
      if (!file) return;
      if (file.type !== 'application/pdf') {
        toast({
          title: "That file isn't a PDF",
          description: "Choose a file that ends in .pdf.",
          variant: "destructive",
        });
        return;
      }

      setFailure(null);
      setFileName(file.name);
      setIsUploading(true);
      setPollingStatus('UPLOADING');

      try {
        const formData = new FormData();
        formData.append('file', file);
        const response = await apiClient.post<{ documentId: string, status: string }>('/documents/upload', formData);

        toast({
          title: "PDF uploaded",
          description: "DocAsk is processing it now.",
        });

        setPollingDocId(response.documentId);
        setPollingStatus(response.status);
      } catch (error: any) {
        console.error('Upload Error:', error);
        toast({
          title: "Upload failed",
          description: error.message || "Failed to upload document.",
          variant: "destructive",
        });
        setFailure(error.message ? `The upload didn't go through: ${error.message}` : "The upload didn't go through. Try again.");
        setIsUploading(false);
      }
    },
    [toast]
  );

  const onDrop = useCallback(
    (acceptedFiles: File[]) => {
      if (acceptedFiles && acceptedFiles.length > 0) {
        handleFile(acceptedFiles[0]);
      }
    },
    [handleFile]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'application/pdf': ['.pdf'] },
    multiple: false,
    disabled: isUploading || !!pollingDocId
  });

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files.length > 0) {
      handleFile(event.target.files[0]);
    }
  };

  const isBusy = isUploading || !!pollingDocId;
  const currentStep = STEP_INDEX[pollingStatus] ?? 0;

  return (
    <section className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6 lg:py-14">
      {onCancel && !isBusy && (
        <Button variant="ghost" onClick={onCancel} className="-ml-3 mb-4 px-3 text-muted-foreground hover:text-foreground">
          <ArrowLeft />
          Back to documents
        </Button>
      )}

      <h1 className="font-condensed text-[2.25rem] font-semibold leading-tight tracking-[-0.025em]">
        {isBusy ? 'Processing your PDF' : 'Upload a PDF'}
      </h1>
      <p className="mt-1 text-muted-foreground">
        {isBusy
          ? 'When processing finishes, the document opens here so you can ask questions.'
          : 'DocAsk reads the text and indexes it, then opens the document so you can ask questions.'}
      </p>

      {isBusy ? (
        <div className="mt-8 rounded-xl border border-border bg-card p-5 sm:p-6">
          <p className="truncate font-medium" title={fileName}>{fileName}</p>
          <ol className="mt-5 space-y-0" aria-label="Processing steps">
            {STEPS.map((step, i) => {
              const state = i < currentStep ? 'done' : i === currentStep ? 'active' : 'pending';
              return (
                <li key={step.label} className="relative flex gap-3.5 pb-5 last:pb-0" aria-current={state === 'active' ? 'step' : undefined}>
                  {i < STEPS.length - 1 && (
                    <span
                      aria-hidden
                      className={cn(
                        'absolute left-[11px] top-7 h-[calc(100%-1.75rem)] w-px',
                        state === 'done' ? 'bg-foreground' : 'bg-border'
                      )}
                    />
                  )}
                  <span
                    aria-hidden
                    className={cn(
                      'relative flex h-6 w-6 shrink-0 items-center justify-center rounded-full border',
                      state === 'done' && 'border-foreground bg-foreground text-background',
                      state === 'active' && 'border-foreground bg-card text-foreground',
                      state === 'pending' && 'border-input bg-card'
                    )}
                  >
                    {state === 'done' && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                    {state === 'active' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  </span>
                  <div className="-mt-0.5">
                    <p className={cn('font-medium', state === 'pending' && 'text-muted-foreground')}>
                      {step.label}
                      <span className="sr-only">
                        {state === 'done' ? ' (done)' : state === 'active' ? ' (in progress)' : ''}
                      </span>
                    </p>
                    {state === 'active' && <p className="text-sm text-muted-foreground">{step.detail}</p>}
                  </div>
                </li>
              );
            })}
          </ol>
          <p className="sr-only" aria-live="polite">Status: {STEPS[currentStep]?.label}</p>
        </div>
      ) : (
        <>
          {failure && (
            <div role="alert" className="mt-8 flex gap-3 rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden />
              <p>{failure}</p>
            </div>
          )}
          <div
            {...getRootProps()}
            className={cn(
              'mt-8 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-14 text-center transition-colors sm:py-16',
              'ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
              isDragActive ? 'border-foreground bg-accent' : 'border-input bg-card hover:border-foreground/60',
              failure && 'mt-4'
            )}
          >
            <input {...getInputProps()} id="file-upload" className="hidden" onChange={handleFileChange} />
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
              <UploadCloud className="h-6 w-6" aria-hidden />
            </span>
            <p className="mt-5 text-lg font-semibold">
              {isDragActive ? 'Drop to upload' : 'Drop a PDF here'}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">or choose one from your computer</p>
            <Button
              type="button"
              variant="outline"
              className="mt-5"
              onClick={(e) => {
                e.stopPropagation(); // the drop area handles clicks too; don't open the picker twice
                document.getElementById('file-upload')?.click();
              }}
            >
              Choose PDF
            </Button>
            <p className="mt-5 text-xs text-muted-foreground">PDF only, up to 10 MB</p>
          </div>
        </>
      )}
    </section>
  );
}
