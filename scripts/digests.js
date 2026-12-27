import { createHash } from 'node:crypto';
import { requestFor } from '../src/assistant/request.js';
import { searchedText } from '../src/search/find-passages.js';
import { EMBEDDING_MODEL } from '../src/search/model.js';

const digestOf = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');

/** Changes whenever the stored vectors would come out different. */
export const textsDigest = ({ passages }) => digestOf([EMBEDDING_MODEL, passages.map(searchedText)]);

/**
 * Changes whenever the same question would be asked in another way than when its answer was stored, and after any change of the
 * documents: a new one may hold the answer that was missing.
 */
export const requestDigest = (edition, question, passages, attempt) => digestOf([textsDigest(edition), requestFor(edition, question, passages, attempt)]);

export const nameOf = ({ document, paragraph }) => `${document}/${paragraph}`;

/** Returns undefined for a passage that is no longer in the documents. */
export const passageCalled = ({ passages }, name) => passages.find((passage) => nameOf(passage) === name);
