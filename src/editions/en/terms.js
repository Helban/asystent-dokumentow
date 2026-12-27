// Words that every question is made of. Few paragraphs hold "much" or "should", so without this list they would pass for rare and
// telling ones.
const EVERYDAY_WORDS = new Set(('a about all also am an and any are as at be been but by can could did do does doing done for from get gets give go goes got had has have '
  + 'having he her him his how i if in into is it its just let like many me might much must my need needed needs no not now of off ok on or our out '
  + 'over own she should so some somebody someone than that the their them then there these they thing this those to too up us use want wanted wants was '
  + 'we were what when where which who whom whose why will with would yes you your').split(' '));

/** "5kW" and "5 kW", "£60" and "60 pounds" are typed both ways, so a number stands apart from what is written next to it. */
const WORDS = /\p{L}+|\p{N}+/gu;

const ENDING = /(?<=\p{L}{3})(?:ies|ing|ers?|ed|ly|es|e|s|y)$/u;
const DOUBLED = /([b-df-hj-np-tv-z])\1$/u;

/**
 * One form for all the forms of a word: "drilling" and "drills", "delivery" and "delivered", "mixer" and "mix". Endings go one after
 * another as long as three letters are left, so "king" and "bus" stay whole. What comes out need not be a word: it is only compared.
 */
const stemOf = (word) => {
  const shorter = word.replace(ENDING, '').replace(DOUBLED, '$1');
  return shorter === word ? word : stemOf(shorter);
};

/** The words of an English text the way the search compares them. */
export const termsOf = (text) => (text.toLowerCase().replace(/(?:\p{L}+n[’']t|[’'](?:s|d|ll|re|ve|m)(?!\p{L}))/gu, '').match(WORDS) ?? [])
  .filter((word) => /\p{N}/u.test(word) || (word.length > 1 && !EVERYDAY_WORDS.has(word)))
  .map(stemOf);
