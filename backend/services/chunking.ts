export interface PageText {
  content: string;
  pageNumber: number;
}

export interface TextChunk {
  text: string;
  pageStart: number;
  pageEnd: number;
  charCount: number;
}

export interface ChunkOptions {
  chunkSize?: number;
  chunkOverlap?: number;
}

/**
 * Split each page's text into overlapping chunks of about `chunkSize` characters,
 * preferring to break at a newline, then at a space.
 *
 * A break point is only accepted in the second half of the window. Without that floor,
 * a newline near the start of a long line made the loop advance one character at a
 * time, emitting a run of near-duplicate tiny chunks (each one also cost an embedding call).
 * Every step now moves forward by at least chunkSize / 2 - chunkOverlap characters.
 */
export function chunkPages(pages: PageText[], options: ChunkOptions = {}): TextChunk[] {
  const chunkSize = options.chunkSize ?? 1000;
  const chunkOverlap = Math.min(options.chunkOverlap ?? 200, Math.floor(chunkSize / 4));
  const minBreak = Math.floor(chunkSize / 2);
  const chunks: TextChunk[] = [];

  for (const page of pages) {
    const text = page.content;
    if (!text || !text.trim()) continue;

    let i = 0;
    while (i < text.length) {
      const end = i + chunkSize;
      let breakPoint: number;

      if (end >= text.length) {
        breakPoint = text.length;
      } else {
        breakPoint = text.lastIndexOf('\n', end);
        if (breakPoint < i + minBreak) breakPoint = text.lastIndexOf(' ', end);
        if (breakPoint < i + minBreak) breakPoint = end; // no good break: cut mid-word
      }

      const chunkText = text.slice(i, breakPoint).trim();
      if (chunkText) {
        chunks.push({
          text: chunkText,
          pageStart: page.pageNumber,
          pageEnd: page.pageNumber,
          charCount: chunkText.length,
        });
      }

      if (breakPoint >= text.length) break;

      // Start the next chunk inside the overlap, at a word boundary when one is close.
      let next = breakPoint - chunkOverlap;
      const space = text.indexOf(' ', next);
      if (space !== -1 && space < breakPoint) next = space + 1;
      i = next;
    }
  }

  return chunks;
}
