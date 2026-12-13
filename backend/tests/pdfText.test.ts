import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { extractPdfPages } from '../services/pdfText';

const fixture = (name: string) => fs.readFileSync(path.join(__dirname, 'fixtures', name));

describe('extractPdfPages', () => {
  it('returns one entry per page, numbered from 1, with a line break per baseline', async () => {
    const pdf = await PDFDocument.create();
    const font = await pdf.embedFont(StandardFonts.Helvetica);
    pdf.addPage([612, 792]).drawText('First line of page one', { x: 40, y: 700, size: 12, font });
    const second = pdf.addPage([612, 792]);
    second.drawText('Page two, line one', { x: 40, y: 700, size: 12, font });
    second.drawText('Page two, line two', { x: 40, y: 680, size: 12, font });

    const pages = await extractPdfPages(await pdf.save());

    assert.deepEqual(pages, [
      { pageNumber: 1, content: 'First line of page one' },
      { pageNumber: 2, content: 'Page two, line one\nPage two, line two' },
    ]);
  });

  it('accepts a Node Buffer and leaves it unchanged', async () => {
    const pdf = await PDFDocument.create();
    const font = await pdf.embedFont(StandardFonts.Helvetica);
    pdf.addPage().drawText('Buffer input', { x: 40, y: 700, size: 12, font });
    const buffer = Buffer.from(await pdf.save());
    const before = Buffer.from(buffer);

    const pages = await extractPdfPages(buffer);

    assert.equal(pages[0].content, 'Buffer input');
    assert.ok(buffer.equals(before));
  });

  it('explains a password-protected PDF instead of failing with a pdf.js error', async () => {
    await assert.rejects(extractPdfPages(fixture('password-protected.pdf')), {
      message: 'This PDF is password-protected. Remove the password and upload it again.',
    });
  });

  it('explains a file that is not a PDF', async () => {
    await assert.rejects(extractPdfPages(Buffer.from('this is not a pdf')), {
      message: 'This file could not be read as a PDF. It may be damaged.',
    });
  });
});
