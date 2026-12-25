import { PASSAGES, searchedText } from '../documents/index.js';
import { scoreByMeaning } from './by-meaning.js';
import { scoreByWords } from './by-words.js';
import { DIMENSIONS, VECTORS } from './vectors.generated.js';

const BEST_BY_MEANING = 8;
// Names, symbols and sizes are what the search by meaning confuses most often.
const BEST_BY_WORDS = 4;

// In an accident people write what they see ("a splinter hit him in the face"), which resembles no rule. A miss would cost more
// than these few lines in every request.
const ALWAYS_SENT = 'plac';
const alwaysSent = PASSAGES.flatMap(({ document }, index) => (document === ALWAYS_SENT ? [index] : []));

const byWords = scoreByWords(PASSAGES.map(searchedText));
const byMeaning = scoreByMeaning(Uint8Array.fromBase64(VECTORS), DIMENSIONS);

const bestOf = (scores, limit) => scores
  .map((score, index) => ({ score, index }))
  .filter(({ score }) => score > 0)
  .toSorted((a, b) => b.score - a.score)
  .slice(0, limit)
  .map(({ index }) => index);

/** A rule and its exception often stand next to each other, and only one of them resembles the question. */
export const withNeighbours = (index) => [index - 1, index, index + 1]
  .filter((place) => PASSAGES[place]?.document === PASSAGES[index].document);

/** Returns what the model may answer from, in the order of the documents. `vector` is the meaning of the question. */
export const findPassages = (question, vector) => {
  const found = [...bestOf(byMeaning(vector), BEST_BY_MEANING), ...bestOf(byWords(question), BEST_BY_WORDS)];
  return [...new Set([...alwaysSent, ...found.flatMap(withNeighbours)])].toSorted((a, b) => a - b).map((index) => PASSAGES[index]);
};
