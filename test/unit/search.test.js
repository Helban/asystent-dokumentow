import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nameOf, textsDigest } from '../../scripts/digests.js';
import { PASSAGES, searchedText } from '../../src/documents/index.js';
import { packVectors, scoreByMeaning } from '../../src/search/by-meaning.js';
import { scoreByWords, termsOf } from '../../src/search/by-words.js';
import { findPassages, withNeighbours } from '../../src/search/find-passages.js';
import { DIMENSIONS, TEXTS_DIGEST, VECTORS } from '../../src/search/vectors.generated.js';

const placeOf = (name) => PASSAGES.findIndex((passage) => nameOf(passage) === name);
const bestOf = (scores) => scores.indexOf(Math.max(...scores));
const storedVector = (name) => {
  const bytes = new Int8Array(Uint8Array.fromBase64(VECTORS).buffer);
  return Array.from(bytes.slice(placeOf(name) * DIMENSIONS, (placeOf(name) + 1) * DIMENSIONS));
};

test('the vectors were made from the documents as they are now', () => {
  assert.equal(TEXTS_DIGEST, textsDigest());
  assert.equal(Uint8Array.fromBase64(VECTORS).length, PASSAGES.length * DIMENSIONS);
});

test('a word is found in another case and without accents', () => {
  assert.deepEqual(termsOf('Zagęszczarkę'), termsOf('zageszczarka'));
  assert.deepEqual(termsOf('do UDT i na 5 kW'), ['udt', '5']);
});

test('a rare word counts for more than a common one', () => {
  const score = scoreByWords(['klient oddaje sprzęt', 'klient oddaje szambo', 'klient płaci', 'klient czeka']);
  assert.equal(bestOf(score('klient i szambo')), 1);
  assert.deepEqual(score('nic wspólnego'), [0, 0, 0, 0]);
});

test('the closest vector wins, whatever its length', () => {
  const score = scoreByMeaning(packVectors([[1, 0], [0, 5], [-3, 0]]), 2);
  const [first, second, third] = score([2, 0.1]);
  assert.ok(first > second && second > third);
  assert.throws(() => score([1, 2, 3]));
});

test('a found paragraph comes with the ones beside it, but never with another document', () => {
  const beside = (name) => withNeighbours(placeOf(name)).map((place) => nameOf(PASSAGES[place]));
  assert.deepEqual(beside('myjka/1'), ['myjka/0', 'myjka/1', 'myjka/2']);
  assert.deepEqual(beside('myjka/0'), ['myjka/0', 'myjka/1']);
  assert.deepEqual(beside('myjka/3'), ['myjka/2', 'myjka/3']);
  assert.ok(findPassages('zzz', storedVector('myjka/1')).map(nameOf).includes('myjka/2'));
});

test('the passages come in the order of the documents, each once', () => {
  const places = findPassages('Ile kosztuje młot?', storedVector('mlot/0')).map((passage) => PASSAGES.indexOf(passage));
  assert.deepEqual(places, [...new Set(places)].toSorted((a, b) => a - b));
});

test('the safety rules come with every question, whatever it resembles', () => {
  const safetyRules = PASSAGES.filter(({ document }) => document === 'plac');
  const found = findPassages('Ile kosztuje młot?', storedVector('mlot/0'));
  assert.deepEqual(found.filter(({ document }) => document === 'plac'), safetyRules);
});

test('what stands for a passage in the search says which document it is from', () => {
  assert.ok(PASSAGES.every((passage) => searchedText(passage).startsWith(passage.title)));
});
