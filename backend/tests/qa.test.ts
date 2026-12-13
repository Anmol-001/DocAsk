import './helpers/env';
import { describe, it, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { loadRecentHistory } from '../services/qaService';
import { buildVectorSearchPipeline } from '../services/retrievalService';
import { Message } from '../models/Message';

afterEach(() => mock.restoreAll());

describe('loadRecentHistory', () => {
  it('returns the most recent messages, oldest first', async () => {
    // 14 messages; the query layer returns them newest first, as sorted.
    const all = Array.from({ length: 14 }, (_, i) => ({ content: `m${i}` }));
    let sortArg: any; let limitArg: any;
    mock.method(Message, 'find', () => ({
      sort(arg: any) { sortArg = arg; return this; },
      limit: async (n: number) => { limitArg = n; return all.slice().reverse().slice(0, n); },
    }));

    const history = await loadRecentHistory('64b7f0c2a1b2c3d4e5f60718', 10);

    assert.deepEqual(sortArg, { createdAt: -1, _id: -1 });
    assert.equal(limitArg, 10);
    assert.deepEqual(history.map((m: any) => m.content), ['m4', 'm5', 'm6', 'm7', 'm8', 'm9', 'm10', 'm11', 'm12', 'm13']);
  });
});

describe('buildVectorSearchPipeline', () => {
  const userId = '64b7f0c2a1b2c3d4e5f60718';
  const documentId = '64b7f0c2a1b2c3d4e5f60719';

  it('pre-filters by document only, then enforces the owner', () => {
    const [search, match] = buildVectorSearchPipeline([0.1], userId, 5, documentId);
    assert.deepEqual(Object.keys(search.$vectorSearch.filter), ['documentId']);
    assert.ok(search.$vectorSearch.filter.documentId.equals(new mongoose.Types.ObjectId(documentId)));
    assert.ok(match.$match.userId.equals(new mongoose.Types.ObjectId(userId)));
    assert.equal(search.$vectorSearch.limit, 5);
    assert.equal(search.$vectorSearch.numCandidates, 100);
  });

  it('pre-filters by user when searching all documents', () => {
    const [search] = buildVectorSearchPipeline([0.1], userId, 20);
    assert.deepEqual(Object.keys(search.$vectorSearch.filter), ['userId']);
    assert.equal(search.$vectorSearch.numCandidates, 200);
  });
});
