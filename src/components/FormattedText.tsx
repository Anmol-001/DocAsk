import React from 'react';

/**
 * Renders the small subset of Markdown that model answers commonly use
 * (**bold**, *italic*, `code`, # headings, bulleted and numbered lists)
 * as React elements. No HTML is injected, so model output can't add markup.
 *
 * Every line becomes a block-level span, so it can live inside a single
 * whitespace-pre-wrap container (one container per chat message).
 */

const INLINE_TOKEN = /(\*\*(?!\s)[^*\n]*[^\s*]\*\*|\*(?![\s*])[^*\n]*[^\s*]\*|`[^`\n]+`)/g;

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  return text.split(INLINE_TOKEN).map((part, i) => {
    const key = `${keyPrefix}-${i}`;
    if (part.length > 4 && part.startsWith('**') && part.endsWith('**')) {
      return <strong key={key} className="font-semibold">{part.slice(2, -2)}</strong>;
    }
    if (part.length > 2 && part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={key} className="rounded bg-muted px-1 py-0.5 font-code text-[0.85em]">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.length > 2 && part.startsWith('*') && part.endsWith('*')) {
      return <em key={key}>{part.slice(1, -1)}</em>;
    }
    return part;
  });
}

export function FormattedText({ text }: { text: string }) {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];
  let lastWasGap = true; // swallow leading blank lines

  lines.forEach((rawLine, i) => {
    const line = rawLine.replace(/\s+$/, '');
    const key = `l${i}`;

    if (!line.trim()) {
      if (!lastWasGap) blocks.push(<span key={key} aria-hidden className="block h-3" />);
      lastWasGap = true;
      return;
    }
    lastWasGap = false;

    const heading = /^#{1,6}\s+(.*)$/.exec(line);
    if (heading) {
      blocks.push(<span key={key} className="block font-semibold">{renderInline(heading[1], key)}</span>);
      return;
    }

    const bullet = /^(\s*)[-*+•]\s+(.*)$/.exec(line);
    if (bullet) {
      const depth = Math.min(Math.floor(bullet[1].length / 2), 3);
      blocks.push(
        <span key={key} className="block" style={{ paddingLeft: `${1.1 + depth * 1.1}em`, textIndent: '-1.1em' }}>
          <span aria-hidden className="inline-block w-[1.1em] indent-0">•</span>
          {renderInline(bullet[2], key)}
        </span>
      );
      return;
    }

    const numbered = /^(\s*)(\d{1,3}[.)])\s+(.*)$/.exec(line);
    if (numbered) {
      const depth = Math.min(Math.floor(numbered[1].length / 2), 3);
      blocks.push(
        <span key={key} className="block" style={{ paddingLeft: `${1.6 + depth * 1.1}em`, textIndent: '-1.6em' }}>
          <span className="inline-block min-w-[1.6em] indent-0 tabular-nums">{numbered[2]}</span>
          {renderInline(numbered[3], key)}
        </span>
      );
      return;
    }

    blocks.push(<span key={key} className="block">{renderInline(line, key)}</span>);
  });

  // Drop a trailing paragraph gap.
  if (lastWasGap && blocks.length > 0) blocks.pop();

  return <>{blocks}</>;
}
