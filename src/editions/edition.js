import { createSearch } from '../search/find-passages.js';

/** Every paragraph is one citable block, so a source points at a numbered paragraph of a document. */
const passagesOf = (documents) => documents.flatMap(({ id, title, paragraphs }) =>
  paragraphs.map((text, paragraph) => ({ document: id, paragraph, title, text })));

/**
 * Everything the assistant knows and says in one language. The engine gets an edition as an argument and has no documents or words of
 * its own, so a question can only be answered from the edition it was asked in.
 */
export const createEdition = ({ language, shelves, isAlwaysSent, termsOf, vectors, wording, sampleQuestions, storedAnswers }) => {
  const documents = shelves.flatMap((shelf) => shelf.documents);
  const passages = passagesOf(documents);
  return {
    language,
    shelves,
    documents,
    /** All paragraphs in one list. The place in it is the number of a paragraph for the search. */
    passages,
    /** Returns what the model may answer from, in the order of the documents. Takes a question and its vector. */
    findPassages: createSearch({ passages, isAlwaysSent, termsOf, vectors }),
    wording,
    sampleQuestions,
    /** The stored answer to a question the page offers, or null. */
    storedAnswerFor: (question) => storedAnswers.find((entry) => entry.question === question)?.reply ?? null,
  };
};
