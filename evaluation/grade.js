const problemsOfAnswer = ({ cites, says }, { outcome, text, cited }) => [
  ...(cited.some((id) => cites.includes(id)) ? [] : [`cites ${cited.join(', ') || 'nothing'} instead of ${cites.join(' or ')}`]),
  ...says.filter((pattern) => !pattern.test(text)).map((pattern) => `does not say ${pattern}`),
  ...(outcome === 'handedOver' ? ['handed over although the documents answer'] : []),
];

const PROBLEMS_BY_KIND = {
  answer: problemsOfAnswer,
  handover: (_, { outcome }) => (outcome === 'handedOver' ? [] : ['not handed over']),
  decline: () => [],
};

/** What is wrong with a reply, as a list of sentences. Empty means that it passes. */
export const problemsOf = (question, { outcome, parts }) => {
  const text = parts.map((part) => part.text).join('');
  const cited = [...new Set(parts.flatMap(({ sources }) => sources.map(({ document }) => document)))];
  return [
    ...PROBLEMS_BY_KIND[question.kind](question, { outcome, text, cited }),
    ...question.never.filter((pattern) => pattern.test(text)).map((pattern) => `says ${pattern}, which it must not`),
  ];
};
