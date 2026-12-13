import './helpers/env';
import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import mongoose from 'mongoose';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { IngestionService } from '../services/ingestionService';
import { DocumentModel } from '../models/Document';
import { DocumentChunk } from '../models/DocumentChunk';

const documentId = new mongoose.Types.ObjectId();
const userId = new mongoose.Types.ObjectId();
let statuses: any[];
let inserted: any[];
let deleted: any[];
let bulkOps: any[];

async function writePdf(pagesOfText: string[]): Promise<string> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  for (const text of pagesOfText) {
    const page = pdf.addPage([612, 792]);
    // one line per 90 characters, so the text has real line breaks
    const lines = text.match(/.{1,90}(\s|$)/g) || [];
    lines.forEach((line, i) => page.drawText(line.trim(), { x: 40, y: 750 - i * 14, size: 10, font }));
  }
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'docask-')), 'upload.pdf');
  fs.writeFileSync(file, await pdf.save());
  return file;
}

const sentence = 'The Tenant must give the Landlord at least two months written notice before vacating the premises. ';

beforeEach(() => {
  statuses = []; inserted = []; deleted = []; bulkOps = [];
  mock.method(DocumentModel, 'findByIdAndUpdate', async (_id: any, update: any) => { statuses.push(update); return null; });
  mock.method(DocumentChunk, 'insertMany', async (docs: any[]) => {
    inserted = docs.map(d => ({ ...d, _id: new mongoose.Types.ObjectId() }));
    return inserted;
  });
  mock.method(DocumentChunk, 'bulkWrite', async (ops: any[]) => { bulkOps = ops; return {}; });
  mock.method(DocumentChunk, 'deleteMany', async (filter: any) => { deleted.push(filter); return {}; });
  mock.method(console, 'error', () => {});
  mock.method(console, 'log', () => {});
});
afterEach(() => mock.restoreAll());

const embedder = () => (IngestionService as any).embeddingService;
const finalStatus = () => statuses[statuses.length - 1];

describe('IngestionService.processPdf', () => {
  it('marks a text PDF READY after every chunk gets an embedding', async () => {
    mock.method(embedder(), 'generateEmbeddings', async (texts: string[]) => texts.map(() => [0.1, 0.2, 0.3]));
    const file = await writePdf([sentence.repeat(20), sentence.repeat(20)]);

    await IngestionService.processPdf(file, documentId, userId);

    assert.deepEqual(statuses.map(s => s.status), ['EXTRACTING', 'CHUNKING', 'EMBEDDING', 'READY']);
    assert.ok(inserted.length >= 2);
    assert.deepEqual(new Set(inserted.map(c => c.pageStart)), new Set([1, 2]));
    assert.equal(bulkOps.length, inserted.length);
    assert.ok(!fs.existsSync(file), 'the temporary upload is removed');
  });

  it('fails (instead of READY) when no embeddings come back, and cleans up its chunks', async () => {
    mock.method(embedder(), 'generateEmbeddings', async () => []);
    const file = await writePdf([sentence.repeat(10)]);

    await IngestionService.processPdf(file, documentId, userId);

    assert.equal(finalStatus().status, 'PROCESSING_FAILED');
    assert.match(finalStatus().errorMessage, /GEMINI_API_KEY/);
    assert.deepEqual(deleted, [{ documentId }]);
  });

  it('fails a PDF with no selectable text instead of marking it READY', async () => {
    const embed = mock.method(embedder(), 'generateEmbeddings', async () => []);
    const file = await writePdf(['']);

    await IngestionService.processPdf(file, documentId, userId);

    assert.equal(finalStatus().status, 'PROCESSING_FAILED');
    assert.match(finalStatus().errorMessage, /No selectable text/);
    assert.equal(inserted.length, 0);
    assert.equal(embed.mock.callCount(), 0);
    assert.ok(!fs.existsSync(file));
  });

  it('records a readable reason for a password-protected PDF', async () => {
    // processPdf deletes the upload when done, so work on a copy of the fixture.
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'docask-')), 'upload.pdf');
    fs.copyFileSync(path.join(__dirname, 'fixtures', 'password-protected.pdf'), file);

    await IngestionService.processPdf(file, documentId, userId);

    assert.equal(finalStatus().status, 'PROCESSING_FAILED');
    assert.equal(finalStatus().errorMessage, 'This PDF is password-protected. Remove the password and upload it again.');
    assert.equal(inserted.length, 0);
    assert.ok(!fs.existsSync(file));
  });

  it('does not reject (which would crash the server) when recording the failure also fails', async () => {
    mock.method(embedder(), 'generateEmbeddings', async () => { throw new Error('Gemini down'); });
    mock.method(DocumentModel, 'findByIdAndUpdate', async (_id: any, update: any) => {
      if (update.status === 'PROCESSING_FAILED') throw new Error('database unavailable');
      return null;
    });
    const file = await writePdf([sentence.repeat(5)]);
    await assert.doesNotReject(IngestionService.processPdf(file, documentId, userId));
  });
});

describe('IngestionService.failInterruptedDocuments', () => {
  it('fails only documents stuck in progress past the cutoff', async () => {
    let call: any;
    mock.method(DocumentModel, 'updateMany', async (filter: any, update: any) => { call = { filter, update }; return { modifiedCount: 2 }; });
    mock.method(console, 'warn', () => {});

    const n = await IngestionService.failInterruptedDocuments(15);

    assert.equal(n, 2);
    assert.deepEqual(call.filter.status.$in, ['UPLOADED', 'EXTRACTING', 'CHUNKING', 'EMBEDDING']);
    const ageMs = Date.now() - call.filter.uploadedAt.$lt.getTime();
    assert.ok(ageMs >= 15 * 60 * 1000 - 1000 && ageMs <= 15 * 60 * 1000 + 1000);
    assert.equal(call.update.$set.status, 'PROCESSING_FAILED');
  });
});
