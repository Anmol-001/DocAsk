export interface PdfPage {
  content: string;
  pageNumber: number;
}

type PdfJs = typeof import('pdfjs-dist/legacy/build/pdf.mjs');

let pdfjs: Promise<PdfJs> | undefined;

// pdfjs-dist ships only as ES modules and the backend runs as CommonJS, so load it with a
// dynamic import, once. The legacy build is the one meant for Node.
function loadPdfJs(): Promise<PdfJs> {
  pdfjs ??= import('pdfjs-dist/legacy/build/pdf.mjs');
  return pdfjs;
}

/**
 * Extracts the text of every page, one entry per page. Within a page, items on the same
 * baseline are joined and a change of baseline starts a new line.
 *
 * Uses Mozilla's maintained pdf.js. The previous parser (pdf-parse 1.1.1, which bundles
 * pdf.js from 2017) rejected many valid PDFs, such as those written by reportlab and
 * matplotlib, with "bad XRef entry" or "Invalid PDF structure".
 */
export async function extractPdfPages(data: Uint8Array): Promise<PdfPage[]> {
  const { getDocument, VerbosityLevel } = await loadPdfJs();
  const task = getDocument({
    // pdf.js rejects Node Buffers, and copying keeps the caller's bytes untouched.
    data: new Uint8Array(data),
    isEvalSupported: false,
    disableFontFace: true,
    useSystemFonts: false,
    verbosity: VerbosityLevel.ERRORS,
  });

  try {
    const doc = await task.promise;
    const pages: PdfPage[] = [];
    for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber++) {
      const page = await doc.getPage(pageNumber);
      const textContent = await page.getTextContent();
      let lastY: number | undefined;
      let text = '';
      for (const item of textContent.items) {
        if (!('str' in item)) continue;
        if (lastY !== undefined && lastY !== item.transform[5]) text += '\n';
        text += item.str;
        lastY = item.transform[5];
      }
      pages.push({ content: text, pageNumber });
      page.cleanup();
    }
    return pages;
  } catch (error: any) {
    if (error?.name === 'PasswordException') {
      throw new Error('This PDF is password-protected. Remove the password and upload it again.');
    }
    if (error?.name === 'InvalidPDFException') {
      throw new Error('This file could not be read as a PDF. It may be damaged.');
    }
    throw error;
  } finally {
    await task.destroy();
  }
}
