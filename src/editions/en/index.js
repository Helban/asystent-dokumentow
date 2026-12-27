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
  // In an accident people write what they see ("a splinter hit him in the face"), which resembles no rule. And a price for several days
  // cannot be worked out from the line of a machine alone.
  isAlwaysSent: ({ document, paragraph }) => document === 'emergencies' || (document === 'prices-2026' && paragraph === 1),
  termsOf,
  vectors: { packed: VECTORS, dimensions: DIMENSIONS },
  wording: WORDING,
  sampleQuestions: SAMPLE_QUESTIONS,
  storedAnswers: STORED_ANSWERS,
});
