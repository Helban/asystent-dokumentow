import { STORED_ANSWERS } from './stored-answers.generated.js';

/** The stored answer to a question the page offers, or null. */
export const storedAnswerFor = (question) => STORED_ANSWERS.find((entry) => entry.question === question)?.reply ?? null;
