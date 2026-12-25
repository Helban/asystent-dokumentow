const PREFIX = 5;
// The usual settings of BM25: how fast repeated words stop counting, and how much a long passage is held back.
const SATURATION = 1.2;
const LENGTH_WEIGHT = 0.75;

const withoutAccents = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').replaceAll('ł', 'l');

/**
 * Words cut to their first letters. Polish endings change with every case ("zagęszczarka", "zagęszczarkę"), and people type without
 * accents. The cut also joins a few words that have nothing in common, which the search by meaning makes up for.
 */
export const termsOf = (text) => (withoutAccents(text.toLowerCase()).match(/[\p{L}\p{N}]+/gu) ?? [])
  .filter((word) => word.length > 2 || /\d/.test(word))
  .map((word) => word.slice(0, PREFIX));

const countTerms = (terms) => {
  const counts = new Map();
  for (const term of terms) counts.set(term, (counts.get(term) ?? 0) + 1);
  return counts;
};

/** Returns a function that gives every text a score for a question; zero means no word in common. */
export const scoreByWords = (texts) => {
  const passages = texts.map((text) => countTerms(termsOf(text)));
  const lengths = passages.map((counts) => counts.values().reduce((sum, count) => sum + count, 0));
  const averageLength = lengths.reduce((sum, length) => sum + length, 0) / lengths.length;
  const passagesWith = countTerms(passages.flatMap((counts) => [...counts.keys()]));
  const rarity = (term) => Math.log(1 + (texts.length - passagesWith.get(term) + 0.5) / (passagesWith.get(term) + 0.5));

  return (question) => {
    const asked = [...new Set(termsOf(question))].filter((term) => passagesWith.has(term));
    return passages.map((counts, index) => asked.reduce((score, term) => {
      const count = counts.get(term) ?? 0;
      const held = SATURATION * (1 - LENGTH_WEIGHT + LENGTH_WEIGHT * (lengths[index] / averageLength));
      return score + rarity(term) * ((count * (SATURATION + 1)) / (count + held));
    }, 0));
  };
};
