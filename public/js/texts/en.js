const TRY_SAMPLES = 'The questions below still work.';

export default {
  // For lists: "3, 4 and 10", where American English would put one more comma.
  locale: 'en-GB',
  ask: 'Ask',
  asking: 'Searching…',
  searching: 'Searching the documents.',
  marked: 'Text marked in yellow comes from the documents.',
  noSource: 'This answer does not come from the documents.',
  source: 'Source',
  sources: 'Sources',
  paragraph: 'paragraph',
  paragraphs: 'paragraphs',
  notFound: 'I could not find this in the documents, so I will not guess.',
  nearest: 'The closest thing they say:',
  restNotFound: 'I could not find the rest in the documents. You could send the manager this question:',
  forManager: 'You could send the manager this question:',
  library: 'The company documents',
  allDocuments: 'All documents',
  backToAnswer: 'Back to the answer',
  openBeside: '(open alongside)',
  // On its shelf every card would begin with the same words.
  cardPrefix: 'Machine card: ',
  // What a number is kept on one line with.
  units: ['m²', 'cm', 'mm', 'kg', 'kW', 'kVA', 'm', 'metres', 'V', 'amp', 'bar', 'litres?', 'miles?'],
  /** What to tell the visitor about each code the server may answer with. */
  errors: {
    emptyQuestion: 'Type a question first.',
    questionTooLong: 'That question is too long. Keep it under 400 characters.',
    tooFast: 'Too many questions in one minute. Wait a moment and ask again.',
    dayUsedUp: `This demo has used up its live questions for today. ${TRY_SAMPLES}`,
    notVerified: `The check that you are a person did not go through. Reload the page and try again. ${TRY_SAMPLES}`,
    offline: 'No connection. Check your internet and ask again.',
    unavailable: `The assistant is not answering right now. Try again in a few minutes. ${TRY_SAMPLES}`,
  },
};
