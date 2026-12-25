import { STORED_ANSWERS } from './stored-answers.generated.js';

/** The stored answer to a question the page offers, or null. The same words asked by another role are another question. */
export const storedAnswerFor = (role, question) => {
  const stored = STORED_ANSWERS.find((entry) => entry.role === role && entry.question === question);
  return stored ? stored.reply : null;
};
