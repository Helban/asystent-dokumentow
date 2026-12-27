import { language } from './language.js';
import en from './texts/en.js';
import pl from './texts/pl.js';

/** Every word the scripts of the page say, in the language of the page. */
export const TEXTS = { pl, en }[language];
