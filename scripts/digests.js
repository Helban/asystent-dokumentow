import { createHash } from 'node:crypto';
import { requestFor } from '../src/assistant/request.js';
import { PASSAGES, searchedText } from '../src/documents/index.js';
import { EMBEDDING_MODEL } from '../src/search/model.js';

const digestOf = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');

/** Changes whenever the stored vectors would come out different. */
export const textsDigest = () => digestOf([EMBEDDING_MODEL, PASSAGES.map(searchedText)]);

/**
 * Changes whenever the same question would be asked in another way than when its answer was stored, and after any change of the
 * documents: a new one may hold the answer that was missing.
 */
export const requestDigest = (question, passages, attempt) => digestOf([textsDigest(), requestFor(question, passages, attempt)]);

export const nameOf = ({ document, paragraph }) => `${document}/${paragraph}`;

/** Returns undefined for a passage that is no longer in the documents. */
export const passageCalled = (name) => PASSAGES.find((passage) => nameOf(passage) === name);
