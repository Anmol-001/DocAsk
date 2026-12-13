import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { chunkPages } from '../services/chunking';

const words = (n: number) => Array.from({ length: n }, (_, i) => `word${i}`).join(' ');

describe('chunkPages', () => {
  it('does not emit a run of tiny chunks when a newline sits near the start of a long line', () => {
    // A heading, then one long line with no newlines: the old loop advanced one character
    // at a time here and produced ~150 near-duplicate fragments of the heading.
    const text = 'A'.repeat(150) + '\n' + words(600);
    const chunks = chunkPages([{ content: text, pageNumber: 1 }]);
    assert.ok(chunks.length < 10, `expected a handful of chunks, got ${chunks.length}`);
    assert.ok(chunks.every(c => c.charCount >= 300 || c === chunks[chunks.length - 1]), 'no tiny chunks except possibly the last');
  });

  it('covers all of the text, with overlap between neighbours', () => {
    const text = words(700);
    const chunks = chunkPages([{ content: text, pageNumber: 3 }], { chunkSize: 1000, chunkOverlap: 200 });
    assert.ok(chunks.length > 1);
    assert.ok(chunks.every(c => c.charCount <= 1000));
    assert.ok(chunks[0].text.startsWith('word0 '));
    assert.ok(text.endsWith(chunks[chunks.length - 1].text));
    for (let i = 1; i < chunks.length; i++) {
      const tail = chunks[i - 1].text.slice(-60);
      assert.ok(chunks[i].text.includes(tail.split(' ').slice(-2).join(' ')), `chunk ${i} overlaps the previous one`);
    }
    assert.ok(chunks.every(c => c.pageStart === 3 && c.pageEnd === 3));
  });

  it('starts chunks on word boundaries and prefers newline breaks', () => {
    const para = (n: number) => words(n) + '\n';
    const chunks = chunkPages([{ content: para(60) + para(60) + para(60) + para(60), pageNumber: 1 }]);
    for (const c of chunks) assert.match(c.text, /^word\d+/);
  });

  it('keeps pages separate and skips empty pages', () => {
    const chunks = chunkPages([
      { content: 'Short page one.', pageNumber: 1 },
      { content: '   ', pageNumber: 2 },
      { content: 'Short page three.', pageNumber: 3 },
    ]);
    assert.deepEqual(chunks.map(c => [c.text, c.pageStart]), [['Short page one.', 1], ['Short page three.', 3]]);
  });

  it('always terminates, even on text with no spaces or newlines', () => {
    const chunks = chunkPages([{ content: 'x'.repeat(5000), pageNumber: 1 }]);
    assert.ok(chunks.length >= 5 && chunks.length <= 8);
  });
});
