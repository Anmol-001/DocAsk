import './helpers/env';
import { describe, it, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp, trustProxySetting } from '../app';
import { getJwtSecret, resetAuthConfigForTests } from '../config/auth';
import { DocumentModel } from '../models/Document';

const app = createApp();
const userId = '64b7f0c2a1b2c3d4e5f60718';
const token = jwt.sign({ sub: userId }, 'test-secret', { expiresIn: '1h', algorithm: 'HS256' });
const auth = { Authorization: `Bearer ${token}` };

afterEach(() => mock.restoreAll());

describe('HTTP basics', () => {
  it('reports health', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'ok');
  });

  it('answers unknown API routes with JSON 404', async () => {
    const res = await request(app).get('/api/does-not-exist');
    assert.equal(res.status, 404);
    assert.match(res.headers['content-type'], /json/);
    assert.equal(res.body.error, 'Not found');
  });

  it('answers malformed JSON with a JSON 400', async () => {
    const res = await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{"email":');
    assert.equal(res.status, 400);
    assert.match(res.headers['content-type'], /json/);
    assert.match(res.body.error, /not valid JSON/);
  });
});

describe('uploads', () => {
  it('requires sign-in', async () => {
    const res = await request(app).post('/api/documents/upload').attach('file', Buffer.from('%PDF-1.4'), { filename: 'a.pdf', contentType: 'application/pdf' });
    assert.equal(res.status, 401);
  });

  it('rejects a non-PDF with a JSON 400 (was an HTML 500)', async () => {
    const res = await request(app).post('/api/documents/upload').set(auth)
      .attach('file', Buffer.from('hello'), { filename: 'notes.txt', contentType: 'text/plain' });
    assert.equal(res.status, 400);
    assert.match(res.headers['content-type'], /json/);
    assert.equal(res.body.error, 'Only PDF files are allowed.');
  });

  it('rejects a file over 10 MB with a JSON 413 (was an HTML 500)', async () => {
    const big = Buffer.alloc(10 * 1024 * 1024 + 1024, 0x20);
    const res = await request(app).post('/api/documents/upload').set(auth)
      .attach('file', big, { filename: 'big.pdf', contentType: 'application/pdf' });
    assert.equal(res.status, 413);
    assert.match(res.body.error, /maximum size is 10 MB/);
  });
});

describe('auth secret', () => {
  it('rejects tokens signed with the old public fallback secret', async () => {
    const forged = jwt.sign({ sub: userId }, 'fallback_secret', { expiresIn: '1h', algorithm: 'HS256' });
    const res = await request(app).get('/api/documents').set({ Authorization: `Bearer ${forged}` });
    assert.equal(res.status, 401);
  });

  it('never falls back to a known secret when JWT_SECRET is missing', () => {
    const saved = process.env.JWT_SECRET;
    const warn = mock.method(console, 'warn', () => {});
    try {
      delete process.env.JWT_SECRET;
      resetAuthConfigForTests();
      const secret = getJwtSecret();
      assert.notEqual(secret, 'fallback_secret');
      assert.ok(secret.length >= 64);
      assert.equal(getJwtSecret(), secret, 'stable for the life of the process');
      assert.equal(warn.mock.callCount(), 1);
    } finally {
      process.env.JWT_SECRET = saved;
      resetAuthConfigForTests();
    }
  });
});

describe('proxy handling (rate limiting keys on req.ip)', () => {
  it('uses the client address from X-Forwarded-For behind one proxy', async () => {
    const res = await request(app).get('/api/ip').set('X-Forwarded-For', '203.0.113.7');
    assert.equal(res.body.ip, '203.0.113.7');
  });

  it('parses TRUST_PROXY', () => {
    assert.equal(trustProxySetting(undefined), 1);
    assert.equal(trustProxySetting(''), 1);
    assert.equal(trustProxySetting('2'), 2);
    assert.equal(trustProxySetting('false'), false);
    assert.equal(trustProxySetting('loopback'), 'loopback');
  });
});

describe('documents API', () => {
  it('returns upload dates as createdAt and sorts newest first', async () => {
    const rows = [
      { _id: 'b', fileName: 'new.pdf', status: 'READY', uploadedAt: new Date('2026-12-10T10:00:00Z') },
      { _id: 'a', fileName: 'old.pdf', status: 'READY', uploadedAt: new Date('2026-08-01T10:00:00Z'), createdAt: new Date('2026-08-01T09:59:00Z') },
    ];
    let sortArg: any;
    mock.method(DocumentModel, 'find', () => ({
      select() { return this; },
      sort(arg: any) { sortArg = arg; return this; },
      lean: async () => rows,
    }));

    const res = await request(app).get('/api/documents').set(auth);
    assert.equal(res.status, 200);
    assert.deepEqual(sortArg, { uploadedAt: -1 });
    assert.equal(res.body[0].createdAt, '2026-12-10T10:00:00.000Z', 'uploadedAt is exposed as createdAt');
    assert.equal(res.body[1].createdAt, '2026-08-01T09:59:00.000Z', 'an existing createdAt is kept');
    assert.ok(res.body.every((d: any) => !('uploadedAt' in d)));
  });

  it('validates documentId on retrieval search', async () => {
    const res = await request(app).post('/api/retrieval/search').set(auth).send({ query: 'rent', documentId: 'not-an-id' });
    assert.equal(res.status, 400);
    assert.equal(res.body.error, 'Invalid documentId');
  });
});
