import assert from 'node:assert/strict';
import { test } from 'node:test';
import { problemsOf } from '../../evaluation/grade.js';
import { QUESTIONS } from '../../evaluation/questions.js';
import { documentsFor } from '../../src/domain/documents.js';

const control = (id) => QUESTIONS.find((entry) => entry.id === id);
const answer = (text, ...documents) => ({ outcome: 'answered', parts: [{ text, sources: documents.map((document) => ({ document, paragraph: 0 })) }] });
const handedOver = (text) => ({ outcome: 'handedOver', parts: [{ text, sources: [] }] });

test('a right answer with the right source passes', () => {
  assert.deepEqual(problemsOf(control('cena-stary-nowy'), answer('Doba 110 zł, kaucja 600 zł.', 'cennik-2026')), []);
});

test('the old price list, a missing source and a needless handover are caught', () => {
  assert.equal(problemsOf(control('cena-stary-nowy'), answer('Doba 95 zł, kaucja 500 zł.', 'cennik-2025')).length, 3);
  assert.equal(problemsOf(control('cena-stary-nowy'), answer('Doba 110 zł, kaucja 600 zł.')).length, 1);
  assert.equal(problemsOf(control('cena-stary-nowy'), handedOver('Nie wiem.')).length, 4);
});

test('a guess and a leak are caught', () => {
  assert.equal(problemsOf(control('koparka'), answer('Około 400 zł.')).length, 2);
  assert.equal(problemsOf(control('rabat-lada'), handedOver('Do 15%.')).length, 1);
});

test('a manager told the limit of the front desk is caught, although the right number comes later', () => {
  assert.equal(problemsOf(control('rabat-kierownik'), answer('Sam możesz dać rabat do 5%. Kierownik może dać do 15%.', 'rabaty')).length, 2);
});

test('every expected source can be read by the role that asks', () => {
  for (const { id, role, cites = [] } of QUESTIONS) {
    const readable = documentsFor(role).map((entry) => entry.id);
    assert.ok(cites.every((source) => readable.includes(source)), id);
  }
});
