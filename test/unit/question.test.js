import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAX_QUESTION_CHARACTERS, parseQuestion } from '../../src/domain/question.js';
import { parseRole } from '../../src/domain/roles.js';

test('spare spaces and new lines go away', () => {
  assert.deepEqual(parseQuestion('  Ile\n\n kosztuje  młot? '), { question: 'Ile kosztuje młot?' });
});

test('what is not a question has a reason', () => {
  assert.deepEqual(parseQuestion(' \n '), { problem: 'emptyQuestion' });
  assert.deepEqual(parseQuestion(undefined), { problem: 'badRequest' });
  assert.deepEqual(parseQuestion('x'.repeat(MAX_QUESTION_CHARACTERS + 1)), { problem: 'questionTooLong' });
  assert.equal(parseQuestion('x'.repeat(MAX_QUESTION_CHARACTERS)).problem, undefined);
});

test('only the three roles are roles', () => {
  assert.equal(parseRole('lada'), 'lada');
  for (const other of ['właściciel', 'toString', '__proto__', '', null, ['lada']]) assert.equal(parseRole(other), null);
});
