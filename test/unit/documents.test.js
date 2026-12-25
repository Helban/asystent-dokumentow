import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DOCUMENTS } from '../../src/documents/index.js';

test('every document has a name of its own, a title, a version and paragraphs', () => {
  assert.equal(new Set(DOCUMENTS.map(({ id }) => id)).size, DOCUMENTS.length);
  assert.equal(new Set(DOCUMENTS.map(({ title }) => title)).size, DOCUMENTS.length);
  for (const { id, title, version, paragraphs } of DOCUMENTS) {
    assert.match(id, /^[a-z0-9-]+$/);
    assert.ok(title && version && paragraphs.length > 0 && paragraphs.every((text) => text.trim() === text && text !== ''), id);
  }
});

test('a longer rental is never cheaper than a shorter one', () => {
  const { paragraphs } = DOCUMENTS.find(({ id }) => id === 'cennik-2026');
  const prices = paragraphs.map((text) => text.match(/1 doba (\d+) zł, od (\d) dób (\d+) zł/)).filter(Boolean);
  assert.equal(prices.length, 21);
  for (const [text, day, from, lower] of prices) assert.ok((from - 1) * day <= from * lower, text);
});
