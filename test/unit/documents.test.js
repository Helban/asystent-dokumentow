import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EDITIONS } from '../../src/editions/index.js';

const { pl: POLISH, en: ENGLISH } = EDITIONS;
const paragraphsOf = ({ documents }, name) => documents.find(({ id }) => id === name).paragraphs;

test('every document has a name of its own, a title, a version and paragraphs', () => {
  for (const { documents } of Object.values(EDITIONS)) {
    assert.equal(new Set(documents.map(({ id }) => id)).size, documents.length);
    assert.equal(new Set(documents.map(({ title }) => title)).size, documents.length);
    for (const { id, title, version, paragraphs } of documents) {
      assert.match(id, /^[a-z0-9-]+$/);
      assert.ok(title && version && paragraphs.length > 0 && paragraphs.every((text) => text.trim() === text && text !== ''), id);
    }
  }
});

test('no document has the same name in both languages, so a source never points at the wrong one', () => {
  const polishNames = POLISH.documents.map(({ id }) => id);
  assert.deepEqual(ENGLISH.documents.map(({ id }) => id).filter((id) => polishNames.includes(id)), []);
});

test('a longer Polish rental is never cheaper than a shorter one', () => {
  const prices = paragraphsOf(POLISH, 'cennik-2026').map((text) => text.match(/1 doba (\d+) zł, od (\d) dób (\d+) zł/)).filter(Boolean);
  assert.equal(prices.length, 21);
  for (const [text, day, from, lower] of prices) assert.ok((from - 1) * day <= from * lower, text);
});

test('English weekend and week rates follow the way days are counted', () => {
  const prices = paragraphsOf(ENGLISH, 'prices-2026').map((text) => text.match(/£(\d+) a day, £(\d+) a weekend, £(\d+) a week/)).filter(Boolean);
  assert.equal(prices.length, 21);
  for (const [text, day, weekend, week] of prices) assert.deepEqual([Number(weekend), Number(week)], [day * 1.5, day * 2.5], text);
});

test('every machine has a card and a price', () => {
  const PRICED = { pl: 'cennik-2026', en: 'prices-2026' };
  for (const { language, shelves } of [POLISH, ENGLISH]) assert.equal(shelves.at(-1).documents.length, paragraphsOf(EDITIONS[language], PRICED[language]).filter((text) => /(?:kaucja|deposit £)/.test(text)).length);
});
