import assert from 'node:assert/strict';
import { test } from 'node:test';
import { requestDigest } from '../../scripts/request-digest.js';
import { documentsFor } from '../../src/domain/documents.js';
import { parseQuestion } from '../../src/domain/question.js';
import { SAMPLE_QUESTIONS } from '../../src/domain/sample-questions.js';
import { STORED_ANSWERS } from '../../src/domain/stored-answers.generated.js';
import { storedAnswerFor } from '../../src/domain/stored-answers.js';

const offered = Object.entries(SAMPLE_QUESTIONS).flatMap(([role, questions]) => questions.map((question) => ({ role, question })));

test('every offered question has a stored answer, and there are no others', () => {
  assert.deepEqual(STORED_ANSWERS.map(({ role, question }) => ({ role, question })), offered);
});

test('an offered question comes through the check of questions unchanged', () => {
  for (const { question } of offered) assert.deepEqual(parseQuestion(question), { question });
});

test('a stored answer was given to the request that would be sent today', () => {
  for (const { role, question, digest } of STORED_ANSWERS) assert.equal(digest, requestDigest({ role, question }), question);
});

test('a stored answer is either answered from a source or handed over', () => {
  for (const { question, reply } of STORED_ANSWERS) assert.ok(['answered', 'handedOver'].includes(reply.outcome), question);
});

test('a stored answer cites only what its role can read', () => {
  for (const { role, reply } of STORED_ANSWERS) {
    for (const { document, paragraph } of reply.parts.flatMap(({ sources }) => sources)) {
      assert.ok(documentsFor(role).find(({ id }) => id === document)?.paragraphs[paragraph], `${role}: ${document}/${paragraph}`);
    }
  }
});

test('the question of one role gives nothing to another', () => {
  const [question] = SAMPLE_QUESTIONS.kierownik;
  assert.ok(storedAnswerFor('kierownik', question));
  assert.equal(storedAnswerFor('lada', question), null);
});
