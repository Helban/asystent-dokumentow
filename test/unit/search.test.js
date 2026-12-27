import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nameOf, textsDigest } from '../../scripts/digests.js';
import { EDITIONS } from '../../src/editions/index.js';
import { termsOf as englishTermsOf } from '../../src/editions/en/terms.js';
import * as englishVectors from '../../src/editions/en/vectors.generated.js';
import { termsOf } from '../../src/editions/pl/terms.js';
import * as polishVectors from '../../src/editions/pl/vectors.generated.js';
import { packVectors, scoreByMeaning } from '../../src/search/by-meaning.js';
import { scoreByWords } from '../../src/search/by-words.js';
import { searchedText, withNeighbours } from '../../src/search/find-passages.js';

const { pl: { passages: PASSAGES, findPassages } } = EDITIONS;
const { DIMENSIONS } = polishVectors;
const VECTORS_OF = { pl: polishVectors, en: englishVectors };

const placeOf = (name) => PASSAGES.findIndex((passage) => nameOf(passage) === name);
const bestOf = (scores) => scores.indexOf(Math.max(...scores));
const storedVector = (name) => {
  const bytes = new Int8Array(Uint8Array.fromBase64(polishVectors.VECTORS).buffer);
  return Array.from(bytes.slice(placeOf(name) * DIMENSIONS, (placeOf(name) + 1) * DIMENSIONS));
};

test('the vectors were made from the documents as they are now', () => {
  for (const [language, { DIMENSIONS: dimensions, TEXTS_DIGEST: digest, VECTORS: packed }] of Object.entries(VECTORS_OF)) {
    assert.equal(digest, textsDigest(EDITIONS[language]), language);
    assert.equal(Uint8Array.fromBase64(packed).length, EDITIONS[language].passages.length * dimensions, language);
  }
});

test('a word is found in another case and without accents', () => {
  assert.deepEqual(termsOf('Zagęszczarkę'), termsOf('zageszczarka'));
  assert.deepEqual(termsOf('do UDT i na 5 kW'), ['udt', '5']);
});

test('an English word is found in its other forms, and the words of every question do not count', () => {
  const FORMS = ['drill drills drilled drilling', 'delivery deliveries delivered', 'mix mixer mixing', 'hire hired hiring', 'sand sander sanding', 'pump pumps pumping', 'late later', 'cut cutter cutting', 'chip chipper', 'trim trimmer', 'run running', 'week weekly', 'customer customers customer\'s'];
  for (const forms of FORMS) assert.equal(new Set(englishTermsOf(forms)).size, 1, `${forms}: ${englishTermsOf(forms)}`);
  assert.deepEqual(englishTermsOf('How much is it, and don’t we have the bus?'), ['bus']);
  assert.deepEqual(englishTermsOf("What is the 'old list'?"), ['old', 'list']);
  assert.deepEqual(englishTermsOf('5kW for £60'), englishTermsOf('5 kW, 60'));
});

test('a rare word counts for more than a common one', () => {
  const score = scoreByWords(['klient oddaje sprzęt', 'klient oddaje szambo', 'klient płaci', 'klient czeka'], termsOf);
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
  const beside = (name) => withNeighbours(PASSAGES, placeOf(name)).map((place) => nameOf(PASSAGES[place]));
  assert.deepEqual(beside('myjka/1'), ['myjka/0', 'myjka/1', 'myjka/2']);
  assert.deepEqual(beside('myjka/0'), ['myjka/0', 'myjka/1']);
  assert.deepEqual(beside('myjka/3'), ['myjka/2', 'myjka/3']);
  assert.ok(findPassages('zzz', storedVector('myjka/1')).map(nameOf).includes('myjka/2'));
});

test('the passages come in the order of the documents, each once', () => {
  const places = findPassages('Ile kosztuje młot?', storedVector('mlot/0')).map((passage) => PASSAGES.indexOf(passage));
  assert.deepEqual(places, [...new Set(places)].toSorted((a, b) => a - b));
});

test('the rules for accidents come with every question, whatever it resembles', () => {
  const RULES_FOR_ACCIDENTS = { pl: 'plac', en: 'emergencies' };
  for (const [language, name] of Object.entries(RULES_FOR_ACCIDENTS)) {
    const { passages, findPassages } = EDITIONS[language];
    const rules = passages.filter(({ document }) => document === name);
    const found = findPassages('zzz', Array(VECTORS_OF[language].DIMENSIONS).fill(1));
    assert.ok(rules.length > 0);
    assert.deepEqual(found.filter(({ document }) => document === name), rules);
  }
  const anyEnglish = EDITIONS.en.findPassages('zzz', Array(englishVectors.DIMENSIONS).fill(-1));
  assert.ok(anyEnglish.some(({ text }) => text.startsWith('Price for several days:')));
});

test('what stands for a passage in the search says which document it is from', () => {
  assert.ok(Object.values(EDITIONS).flatMap(({ passages }) => passages).every((passage) => searchedText(passage).startsWith(passage.title)));
});
