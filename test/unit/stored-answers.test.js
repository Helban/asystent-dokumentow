import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { nameOf, passageCalled, requestDigest } from '../../scripts/digests.js';
import { parseQuestion } from '../../src/domain/question.js';
import { FIRST_TRY, LAST_TRY } from '../../src/assistant/request.js';
import { SAMPLE_QUESTIONS } from '../../src/domain/sample-questions.js';
import { STORED_ANSWERS } from '../../src/domain/stored-answers.generated.js';
import { storedAnswerFor } from '../../src/domain/stored-answers.js';

test('every offered question has a stored answer, and there are no others', () => {
  assert.deepEqual(STORED_ANSWERS.map(({ question }) => question), SAMPLE_QUESTIONS);
  assert.equal(storedAnswerFor('Inne pytanie?'), null);
});

test('the page offers exactly these questions', () => {
  const page = readFileSync(new URL('../../public/index.html', import.meta.url), 'utf8');
  assert.deepEqual([...page.matchAll(/<button type="button" data-question>(.+?)<\/button>/g)].map(([, question]) => question), SAMPLE_QUESTIONS);
});

test('an offered question comes through the check of questions unchanged', () => {
  for (const question of SAMPLE_QUESTIONS) assert.deepEqual(parseQuestion(question), { question });
});

test('a stored answer was given to the request that would be sent today', () => {
  for (const { question, passages, isLastTry, digest } of STORED_ANSWERS) {
    assert.equal(digest, requestDigest(question, passages.map(passageCalled), isLastTry ? LAST_TRY : FIRST_TRY), question);
  }
});

test('a stored answer cites only what it was asked with', () => {
  for (const { question, passages, reply } of STORED_ANSWERS) {
    assert.ok(reply.parts.flatMap(({ sources }) => sources).every((source) => passages.includes(nameOf(source))), question);
  }
});

test('the last two questions show what happens without an answer, one of them with what is near, the others have one', () => {
  assert.deepEqual(STORED_ANSWERS.map(({ reply }) => reply.outcome), ['answered', 'answered', 'answered', 'handedOver', 'handedOver']);
  assert.ok(STORED_ANSWERS.at(-1).reply.parts.some(({ sources }) => sources.length));
});
