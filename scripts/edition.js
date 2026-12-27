import { EDITIONS } from '../src/editions/index.js';

/** The edition a script was asked for on the command line. */
export const editionCalled = (language) => {
  if (!Object.hasOwn(EDITIONS, language ?? '')) throw new Error(`the language comes first: ${Object.keys(EDITIONS).join(' or ')}, not ${language}`);
  return EDITIONS[language];
};
