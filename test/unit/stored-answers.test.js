import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { nameOf, passageCalled, requestDigest } from '../../scripts/digests.js';
import { parseQuestion } from '../../src/domain/question.js';
import { FIRST_TRY, LAST_TRY } from '../../src/assistant/request.js';
import { STORED_ANSWERS as ENGLISH_ANSWERS } from '../../src/editions/en/stored-answers.generated.js';
import { EDITIONS } from '../../src/editions/index.js';
import { STORED_ANSWERS as POLISH_ANSWERS } from '../../src/editions/pl/stored-answers.generated.js';

const STORED = [
  { edition: EDITIONS.pl, answers: POLISH_ANSWERS, page: 'index.html' },
  { edition: EDITIONS.en, answers: ENGLISH_ANSWERS, page: 'en/index.html' },
];

test('every offered question has a stored answer, and there are no others', () => {
  for (const { edition, answers } of STORED) {
    assert.deepEqual(answers.map(({ question }) => question), edition.sampleQuestions);
    assert.equal(edition.storedAnswerFor('Inne pytanie?'), null);
  }
});

test('a page offers exactly the questions of its language', () => {
  for (const { edition, page } of STORED) {
    const html = readFileSync(new URL(`../../public/${page}`, import.meta.url), 'utf8');
    assert.deepEqual([...html.matchAll(/<button type="button" data-question>(.+?)<\/button>/g)].map(([, question]) => question), edition.sampleQuestions);
  }
});

test('an offered question comes through the check of questions unchanged', () => {
  for (const question of STORED.flatMap(({ edition }) => edition.sampleQuestions)) assert.deepEqual(parseQuestion(question), { question });
});

test('a stored answer was given to the request that would be sent today', () => {
  for (const { edition, answers } of STORED) {
    for (const { question, passages, isLastTry, digest } of answers) {
      const sent = passages.map((name) => passageCalled(edition, name));
      assert.equal(digest, requestDigest(edition, question, sent, isLastTry ? LAST_TRY : FIRST_TRY), question);
    }
  }
});

test('a stored answer cites only what it was asked with', () => {
  for (const { question, passages, reply } of STORED.flatMap(({ answers }) => answers)) {
    assert.ok(reply.parts.flatMap(({ sources }) => sources).every((source) => passages.includes(nameOf(source))), question);
  }
});

test('the last two questions show what happens without an answer, one of them with what is near, the others have one', () => {
  for (const { answers } of STORED) {
    assert.deepEqual(answers.map(({ reply }) => reply.outcome), ['answered', 'answered', 'answered', 'handedOver', 'handedOver']);
    assert.ok(answers.at(-1).reply.parts.some(({ sources }) => sources.length));
  }
});
