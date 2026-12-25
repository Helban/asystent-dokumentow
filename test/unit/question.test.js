import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAX_QUESTION_CHARACTERS, parseQuestion } from '../../src/domain/question.js';

test('spare spaces and new lines go away', () => {
  assert.deepEqual(parseQuestion('  Ile\n\n kosztuje  młot? '), { question: 'Ile kosztuje młot?' });
});

test('what is not a question has a reason', () => {
  assert.deepEqual(parseQuestion(' \n '), { problem: 'emptyQuestion' });
  assert.deepEqual(parseQuestion(undefined), { problem: 'badRequest' });
  assert.deepEqual(parseQuestion('x'.repeat(MAX_QUESTION_CHARACTERS + 1)), { problem: 'questionTooLong' });
  assert.equal(parseQuestion('x'.repeat(MAX_QUESTION_CHARACTERS)).problem, undefined);
});
