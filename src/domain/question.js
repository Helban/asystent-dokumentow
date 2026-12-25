export const MAX_QUESTION_CHARACTERS = 400;

/** Returns the question without spare spaces, or `problem`: the code of what is wrong with it. */
export const parseQuestion = (text) => {
  if (typeof text !== 'string') return { problem: 'badRequest' };
  const question = text.replace(/\s+/g, ' ').trim();
  if (question === '') return { problem: 'emptyQuestion' };
  if (question.length > MAX_QUESTION_CHARACTERS) return { problem: 'questionTooLong' };
  return { question };
};
