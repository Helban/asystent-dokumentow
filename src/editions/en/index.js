import { createEdition } from '../edition.js';
import { SAMPLE_QUESTIONS } from './sample-questions.js';
import { SHELVES } from './shelves.js';
import { STORED_ANSWERS } from './stored-answers.generated.js';
import { termsOf } from './terms.js';
import { DIMENSIONS, VECTORS } from './vectors.generated.js';
import { WORDING } from './wording.js';

export const ENGLISH = createEdition({
  language: 'en',
  shelves: SHELVES,
  alwaysSent: 'emergencies',
  termsOf,
  vectors: { packed: VECTORS, dimensions: DIMENSIONS },
  wording: WORDING,
  sampleQuestions: SAMPLE_QUESTIONS,
  storedAnswers: STORED_ANSWERS,
});
