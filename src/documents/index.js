import { MACHINES } from './machines.js';
import { PRICES } from './prices.js';
import { PROCEDURES } from './procedures.js';
import { RULES } from './rules.js';

export const SHELVES = [
  { name: 'Zasady', documents: RULES },
  { name: 'Cenniki', documents: PRICES },
  { name: 'Praca przy ladzie', documents: PROCEDURES },
  { name: 'Sprzęt', documents: MACHINES },
];

/** Every paragraph is one citable block, so a source points at a numbered paragraph of a document. */
export const DOCUMENTS = SHELVES.flatMap(({ documents }) => documents);

/** All paragraphs in one list. The place in it is the number of a paragraph for the search. */
export const PASSAGES = DOCUMENTS.flatMap(({ id, title, paragraphs }) =>
  paragraphs.map((text, paragraph) => ({ document: id, paragraph, title, text })));

/** What stands for a passage in the search. Without the title a paragraph of a machine's card does not say which machine it is about. */
export const searchedText = ({ title, text }) => `${title}\n${text}`;
