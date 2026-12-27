const PREFIX = 5;

const withoutAccents = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').replaceAll('ł', 'l');

/**
 * Words cut to their first letters. Polish endings change with every case ("zagęszczarka", "zagęszczarkę"), and people type without
 * accents. The cut also joins a few words that have nothing in common, which the search by meaning makes up for.
 */
export const termsOf = (text) => (withoutAccents(text.toLowerCase()).match(/[\p{L}\p{N}]+/gu) ?? [])
  .filter((word) => word.length > 2 || /\d/.test(word))
  .map((word) => word.slice(0, PREFIX));
