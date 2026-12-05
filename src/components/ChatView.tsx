"use client";

import React, { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { AlertCircle, ArrowLeft, ArrowUp, Check, Copy, FileText, Info, SearchX } from 'lucide-react';
import { apiClient } from '@/lib/api';
import { Document } from '@/components/DocumentList';
import { FormattedText } from '@/components/FormattedText';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

interface ChatMessage {
  role: 'user' | 'model';
  text: string;
  citations?: Citation[];
  /** false when the backend found no passage that answers the question. */
  isAnswerable?: boolean;
  /** The request failed; `text` holds the error. */
  isError?: boolean;
  /** The local greeting shown before the first question. */
  isWelcome?: boolean;
}

interface Citation {
  text?: string;
  pageStart: number;
  pageEnd: number;
}

interface ChatViewProps {
  document: Document;
  /** Return to the document list. */
  onBack?: () => void;
}

/** One chip per distinct page range, in page order. */
function distinctPages(citations: Citation[]): Citation[] {
  const byRange = new Map<string, Citation>();
  for (const cite of citations) {
    if (typeof cite?.pageStart !== 'number') continue;
    const end = typeof cite.pageEnd === 'number' ? cite.pageEnd : cite.pageStart;
    const key = `${cite.pageStart}-${end}`;
    if (!byRange.has(key)) byRange.set(key, { ...cite, pageEnd: end });
  }
  return Array.from(byRange.values()).sort((a, b) => a.pageStart - b.pageStart || a.pageEnd - b.pageEnd);
}

function pageLabel(cite: Citation, long = false) {
  const single = cite.pageStart === cite.pageEnd;
  if (long) return single ? `page ${cite.pageStart}` : `pages ${cite.pageStart} to ${cite.pageEnd}`;
  return single ? `p. ${cite.pageStart}` : `pp. ${cite.pageStart}–${cite.pageEnd}`;
}

function prefersFinePointer() {
  return typeof window !== 'undefined' && window.matchMedia('(pointer: fine)').matches;
}

export function ChatView({ document, onBack }: ChatViewProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [conversationId, setConversationId] = useState<string | undefined>();
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        setIsLoading(true);
        const convs = await apiClient.get<any[]>(`/qa/conversations/${document._id}`);
        if (convs && convs.length > 0) {
          const mostRecentConv = convs[0];
          setConversationId(mostRecentConv._id);

          const msgs = await apiClient.get<any[]>(`/qa/conversations/${mostRecentConv._id}/messages`);

          const formattedMsgs: ChatMessage[] = msgs.map(m => ({
            role: m.role === 'user' ? 'user' : 'model',
            text: m.content,
            citations: m.citations,
            isAnswerable: m.isAnswerable,
          }));

          setMessages(formattedMsgs);
        } else {
          // Initial welcome message if no history
          setMessages([
            {
              role: 'model',
              text: `Hi! I've read "${document.fileName}". What would you like to know about it?`,
              isWelcome: true,
            }
          ]);
        }
      } catch (err) {
        console.error("Failed to load conversation history", err);
        setMessages([
          {
            role: 'model',
            text: `Hi! I've read "${document.fileName}". What would you like to know about it?`,
            isWelcome: true,
          }
        ]);
      } finally {
        setIsLoading(false);
      }
    };

    fetchHistory();
  }, [document._id, document.fileName]);

  // Keep the newest message in view. The scroll container is a plain overflow element.
  useEffect(() => {
    const el = scrollAreaRef.current;
    if (!el) return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollTo({ top: el.scrollHeight, behavior: reduceMotion || messages.length <= 1 ? 'auto' : 'smooth' });
  }, [messages, isLoading]);

  // Put the cursor back in the question box whenever DocAsk is ready for the next question.
  useEffect(() => {
    if (!isLoading && prefersFinePointer()) inputRef.current?.focus();
  }, [isLoading]);

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!input.trim() || isLoading) return;

    const userQuery = input.trim();
    setInput('');
    setMessages(prev => [...prev, { role: 'user', text: userQuery }]);
    setIsLoading(true);

    try {
      const response = await apiClient.post<{
        content: string,
        citations?: Citation[],
        isAnswerable?: boolean,
        conversationId: string
      }>('/qa/ask', {
        documentId: document._id,
        question: userQuery,
        conversationId
      });

      if (response.conversationId) {
        setConversationId(response.conversationId);
      }

      setMessages(prev => [...prev, {
        role: 'model',
        text: response.content,
        citations: response.citations,
        isAnswerable: response.isAnswerable,
      }]);

    } catch (error: any) {
      console.error('Chat error:', error);
      setMessages(prev => [...prev, {
        role: 'model',
        text: `Error: ${error.message || 'Could not get an answer. Please try again.'}`,
        isError: true,
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const isLoadingHistory = isLoading && messages.length === 0;
  const notReady = document.status !== 'READY';
  const failed = document.status === 'PROCESSING_FAILED';

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="border-b border-border bg-background">
        <div className="mx-auto flex h-14 w-full max-w-3xl items-center gap-2 px-4 sm:gap-3 sm:px-6">
          {onBack && (
            <Button variant="ghost" size="icon" onClick={onBack} aria-label="Back to documents" className="-ml-2 shrink-0">
              <ArrowLeft />
            </Button>
          )}
          <FileText className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          <h1 className="min-w-0 flex-1 truncate font-medium" title={document.fileName}>
            {document.fileName}
          </h1>
        </div>
      </div>

      {notReady && (
        <div className={cn('border-b', failed ? 'border-destructive/30 bg-destructive/5' : 'border-border bg-muted/60')}>
          <p className="mx-auto flex w-full max-w-3xl gap-2 px-4 py-2.5 text-sm sm:px-6">
            {failed
              ? <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden />
              : <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />}
            {failed
              ? 'Processing failed for this PDF, so DocAsk has nothing to search. Delete it from your documents and upload it again.'
              : "DocAsk is still processing this PDF. Answers may be incomplete until it's ready."}
          </p>
        </div>
      )}

      <div ref={scrollAreaRef} className="min-h-0 flex-1 overflow-y-auto">
        <div
          role="log"
          aria-live="polite"
          aria-label={`Conversation about ${document.fileName}`}
          className="mx-auto w-full max-w-3xl space-y-8 px-4 py-8 sm:px-6 sm:py-10"
        >
          <TooltipProvider delayDuration={200}>
            {messages.map((msg, index) =>
              msg.role === 'user' ? (
                <div key={index} className="flex justify-end">
                  <div className="max-w-[85%] rounded-2xl rounded-br-md bg-secondary px-4 py-2.5 text-[15px] leading-relaxed text-secondary-foreground">
                    <span className="sr-only">You asked: </span>
                    <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                  </div>
                </div>
              ) : (
                <AnswerBlock key={index} message={msg} fileName={document.fileName} />
              )
            )}
          </TooltipProvider>

          {isLoadingHistory && (
            <div role="status" className="space-y-3" aria-label="Loading conversation">
              <span className="block h-4 w-3/4 animate-pulse rounded bg-muted" />
              <span className="block h-4 w-2/3 animate-pulse rounded bg-muted" />
              <span className="block h-4 w-1/3 animate-pulse rounded bg-muted" />
            </div>
          )}

          {isLoading && !isLoadingHistory && (
            <div role="status" className="flex items-center gap-3 text-muted-foreground">
              <span aria-hidden className="flex gap-1">
                {[0, 0.15, 0.3].map(delay => (
                  <span
                    key={delay}
                    className="h-1.5 w-1.5 animate-dot-pulse rounded-full bg-current"
                    style={{ animationDelay: `${delay}s` }}
                  />
                ))}
              </span>
              <span className="font-serif text-[16px] italic">Searching the document…</span>
            </div>
          )}
        </div>
      </div>

      <div className="border-t border-border bg-background">
        <form onSubmit={handleSend} className="mx-auto w-full max-w-3xl px-4 pb-4 pt-3 sm:px-6 sm:pb-5">
          <div className="flex items-center gap-2 rounded-xl border border-input bg-card p-1.5 pl-4 transition-colors focus-within:border-foreground focus-within:ring-1 focus-within:ring-foreground">
            <label htmlFor="chat-question" className="sr-only">Your question</label>
            <input
              id="chat-question"
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask a question about this document..."
              autoComplete="off"
              maxLength={2000}
              className="h-10 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-60 sm:text-[15px]"
              disabled={isLoading}
            />
            <Button type="submit" disabled={isLoading || !input.trim()} className="h-10 w-10 shrink-0 rounded-lg px-0 sm:w-auto sm:px-4">
              <ArrowUp />
              <span className="sr-only sm:not-sr-only">Send</span>
            </Button>
          </div>
          <p className="mt-2 px-1 text-xs text-muted-foreground">
            Answers come only from this PDF and list the pages they used.
          </p>
        </form>
      </div>
    </div>
  );
}

function AnswerBlock({ message, fileName }: { message: ChatMessage; fileName: string }) {
  const [copied, setCopied] = useState(false);
  const notFound = message.isAnswerable === false;
  const pages = distinctPages(message.citations ?? []);
  const canCopy = !message.isWelcome && !message.isError && !notFound;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message.text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard access can be blocked; nothing else to do.
    }
  };

  return (
    <div className="max-w-[37rem]">
      <span className="sr-only">DocAsk answered: </span>

      {notFound && (
        <p className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <SearchX className="h-3.5 w-3.5" aria-hidden />
          Not found in this PDF
        </p>
      )}

      {message.isError ? (
        <div className="flex gap-2 text-destructive">
          <AlertCircle className="mt-1 h-4 w-4 shrink-0" aria-hidden />
          <div className="whitespace-pre-wrap break-words text-[15px] leading-relaxed">{message.text}</div>
        </div>
      ) : (
        <div
          className={cn(
            'whitespace-pre-wrap break-words font-serif text-[17px] leading-[1.65]',
            notFound && 'text-muted-foreground'
          )}
        >
          <FormattedText text={message.text} />
        </div>
      )}

      {(pages.length > 0 || canCopy) && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {pages.length > 0 && (
            <>
              <span className="mr-1 text-xs text-muted-foreground">Sources</span>
              {pages.map(cite => (
                <Tooltip key={`${cite.pageStart}-${cite.pageEnd}`}>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      aria-label={`Source: ${pageLabel(cite, true)}`}
                      className="cursor-help rounded-[4px] bg-highlight px-1.5 py-0.5 text-xs font-medium tabular-nums text-highlight-foreground ring-offset-background transition-[filter] hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    >
                      {pageLabel(cite)}
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="top" align="start" className="max-w-xs">
                    {cite.text ? (
                      <>
                        <p className="mb-1 text-xs text-muted-foreground">From {pageLabel(cite, true)}</p>
                        <p className="max-h-48 overflow-y-auto font-serif text-sm">&ldquo;{cite.text}&rdquo;</p>
                      </>
                    ) : (
                      <p className="text-xs">
                        From {pageLabel(cite, true)} of <span className="font-medium">{fileName}</span>
                      </p>
                    )}
                  </TooltipContent>
                </Tooltip>
              ))}
            </>
          )}
          {canCopy && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={copy}
              className={cn(
                'h-7 gap-1.5 px-2 text-xs text-muted-foreground hover:text-foreground',
                pages.length > 0 && 'ml-auto'
              )}
            >
              {copied ? <Check className="!size-3.5" /> : <Copy className="!size-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
