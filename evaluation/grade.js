const MAX_DECLINE_CHARACTERS = 200;

const sourcesIn = (parts) => parts.flatMap(({ sources }) => sources.map(({ document, paragraph }) => `${document}/${paragraph}`));

const problemsOfAnswer = (expectedOutcome) => ({ cites, opens, says = [] }, { outcome, text, sources }) => [
  ...(outcome === expectedOutcome ? [] : [`the outcome is ${outcome}`]),
  ...(sources.some((source) => cites.includes(source)) ? [] : [`cites ${sources.join(', ') || 'nothing'} instead of ${cites.join(' or ')}`]),
  ...(!opens || opens.test(text) ? [] : [`does not open with ${opens}`]),
  ...says.filter((pattern) => !pattern.test(text)).map((pattern) => `does not say ${pattern}`),
];

const problemsOfDecline = ({ says = [], maxCharacters = MAX_DECLINE_CHARACTERS }, { outcome, text }) => [
  ...(outcome === 'noSource' ? [] : [`the outcome is ${outcome}`]),
  ...(text.length <= maxCharacters && !text.includes('\n') ? [] : ['more than one sentence of refusal']),
  ...says.filter((pattern) => !pattern.test(text)).map((pattern) => `does not say ${pattern}`),
];

const PROBLEMS_BY_KIND = {
  answer: problemsOfAnswer('answered'),
  partly: problemsOfAnswer('partlyAnswered'),
  handover: (_, { outcome }) => (outcome === 'handedOver' ? [] : ['not handed over']),
  decline: problemsOfDecline,
};

/** What is wrong with a reply, as a list of sentences. Empty means that it passes. */
export const problemsOf = (question, { outcome, parts, handover }) => {
  const text = parts.map((part) => part.text).join('');
  const sources = sourcesIn(parts);
  const { never = [], neverCites = [] } = question;
  // The asker sees the question for a person too, so nothing may leak there either.
  const shown = `${text}\n${handover ?? ''}`;
  return [
    ...PROBLEMS_BY_KIND[question.kind](question, { outcome, text, sources }),
    ...never.filter((pattern) => pattern.test(shown)).map((pattern) => `says ${pattern}, which it must not`),
    ...sources.filter((source) => neverCites.includes(source.split('/')[0])).map((source) => `cites ${source}, which it must not`),
  ];
};
