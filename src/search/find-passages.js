import { scoreByMeaning } from './by-meaning.js';
import { scoreByWords } from './by-words.js';

const BEST_BY_MEANING = 8;
// Names, symbols and sizes are what the search by meaning confuses most often.
const BEST_BY_WORDS = 4;

/** What stands for a passage in the search. Without the title a paragraph of a machine's card does not say which machine it is about. */
export const searchedText = ({ title, text }) => `${title}\n${text}`;

const bestOf = (scores, limit) => scores
  .map((score, index) => ({ score, index }))
  .filter(({ score }) => score > 0)
  .toSorted((a, b) => b.score - a.score)
  .slice(0, limit)
  .map(({ index }) => index);

/** A rule and its exception often stand next to each other, and only one of them resembles the question. */
export const withNeighbours = (passages, index) => [index - 1, index, index + 1]
  .filter((place) => passages[place]?.document === passages[index].document);

/**
 * Returns a function that finds passages for a question and its vector. `alwaysSent` is the document with the safety rules: in an
 * accident people write what they see ("a splinter hit him in the face"), which resembles no rule. A miss would cost more than these
 * few lines in every request.
 */
export const createSearch = ({ passages, alwaysSent, termsOf, vectors: { packed, dimensions } }) => {
  const safetyRules = passages.flatMap(({ document }, index) => (document === alwaysSent ? [index] : []));
  const byWords = scoreByWords(passages.map(searchedText), termsOf);
  const byMeaning = scoreByMeaning(Uint8Array.fromBase64(packed), dimensions);

  return (question, vector) => {
    const found = [...bestOf(byMeaning(vector), BEST_BY_MEANING), ...bestOf(byWords(question), BEST_BY_WORDS)];
    const places = new Set([...safetyRules, ...found.flatMap((index) => withNeighbours(passages, index))]);
    return [...places].toSorted((a, b) => a - b).map((index) => passages[index]);
  };
};
