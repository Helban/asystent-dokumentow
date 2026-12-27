import assert from 'node:assert/strict';
import { test } from 'node:test';
import { QUESTIONS } from '../../evaluation/questions.js';
import { FIRST_TRY, LAST_TRY, requestFor } from '../../src/assistant/request.js';
import * as englishVectors from '../../src/editions/en/vectors.generated.js';
import { EDITIONS } from '../../src/editions/index.js';
import * as polishVectors from '../../src/editions/pl/vectors.generated.js';

const VECTORS_OF = { pl: polishVectors, en: englishVectors };
const OTHER = { pl: 'en', en: 'pl' };
const POLISH_LETTERS = /[ąćęłńóśźż]/i;

/** Vectors of real paragraphs of the other language, the closest thing to a question that would lead there. */
const vectorsOf = (language) => {
  const { VECTORS, DIMENSIONS } = VECTORS_OF[language];
  const bytes = new Int8Array(Uint8Array.fromBase64(VECTORS).buffer);
  return EDITIONS[language].passages.map((_, place) => Array.from(bytes.subarray(place * DIMENSIONS, (place + 1) * DIMENSIONS)));
};

test('a question finds only the documents of its own language, whatever it asks and whatever it means', () => {
  for (const [language, edition] of Object.entries(EDITIONS)) {
    const vectors = vectorsOf(OTHER[language]);
    const asked = QUESTIONS[OTHER[language]].map(({ ask }, index) => edition.findPassages(ask, vectors[index]));
    assert.ok(asked.length > 50 && asked.every((found) => found.length > 0));
    for (const passage of asked.flat()) assert.ok(edition.passages.includes(passage), `${language}: ${passage.title}`);
  }
});

test('nothing Polish goes to the model with an English question, and nothing English with a Polish one', () => {
  const sentIn = (language, attempt) => JSON.stringify(requestFor(EDITIONS[language], 'x', EDITIONS[language].passages, attempt));
  for (const attempt of [FIRST_TRY, LAST_TRY]) {
    assert.doesNotMatch(sentIn('en', attempt), POLISH_LETTERS);
    assert.doesNotMatch(sentIn('pl', attempt), /\b(?:the|hire|customer|documents)\b/i);
  }
});

test('a stored answer is given in its own language only', () => {
  for (const [language, { sampleQuestions }] of Object.entries(EDITIONS)) {
    for (const question of sampleQuestions) assert.equal(EDITIONS[OTHER[language]].storedAnswerFor(question), null);
  }
});
