const TRY_SAMPLES = 'The questions below still work.';

export default {
  // For lists: "3, 4 and 10", where American English would put one more comma.
  locale: 'en-GB',
  ask: 'Ask',
  asking: 'Searching…',
  searching: 'Searching the documents.',
  marked: 'Everything marked in yellow is backed by the documents.',
  noSource: 'This answer does not come from the documents.',
  source: 'Source',
  sources: 'Sources',
  paragraph: 'paragraph',
  paragraphs: 'paragraphs',
  notFound: "I couldn't find this in the documents, and I won't guess.",
  nearest: 'What the documents do say:',
  restNotFound: "The rest isn't in the documents. You could ask the manager:",
  forManager: 'You could ask the manager:',
  library: 'The company documents',
  allDocuments: 'All documents',
  backToAnswer: 'Back to the answer',
  openBeside: '(shown on the right)',
  // On its shelf every card would begin with the same words.
  cardPrefix: 'Machine guide: ',
  // What a number is kept on one line with.
  units: ['m²', 'cm', 'mm', 'kg', 'kW', 'kVA', 'm', 'metres', 'V', 'amp', 'bar', 'litres?', 'miles?', 'hours?', 'days?'],
  /** What to tell the visitor about each code the server may answer with. */
  errors: {
    emptyQuestion: 'Type a question first.',
    questionTooLong: 'That question is too long. Keep it under 400 characters.',
    tooFast: 'Too many questions in one minute. Wait a moment and ask again.',
    dayUsedUp: `This demo has used up its live questions for today. ${TRY_SAMPLES}`,
    notVerified: `The page couldn't confirm that you're human. Reload it and try again. ${TRY_SAMPLES}`,
    offline: 'No connection. Check your internet and ask again.',
    unavailable: `The assistant isn't answering right now. Try again in a few minutes. ${TRY_SAMPLES}`,
  },
};
