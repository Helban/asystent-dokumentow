import { documentsFor } from '../domain/documents.js';
import { HANDOVER_TOOL } from './request.js';

const FINISHED = ['end_turn', 'tool_use'];

/** The model gave nothing that can be shown: a refusal, an answer cut short, or a source that does not exist. */
export class UnusableReplyError extends Error {
  name = 'UnusableReplyError';
}

const sourcesOf = (citations, documents) => {
  const sources = new Map();
  for (const { document_index: index, start_block_index: start, end_block_index: end } of citations ?? []) {
    const document = documents[index];
    if (!document || !(start >= 0 && start < end && end <= document.paragraphs.length)) {
      throw new UnusableReplyError(`no paragraph ${start} to ${end} in document ${index}`);
    }
    for (let paragraph = start; paragraph < end; paragraph++) {
      sources.set(`${document.id}/${paragraph}`, { document: document.id, paragraph });
    }
  }
  return [...sources.values()];
};

const ENDS_WITH_LETTER = /\p{L}$/u;
const STARTS_WITH_LETTER = /^\p{L}/u;

/** The model sometimes leaves out the space where a quotation begins, and two words run together. */
const isMissingSpace = (before, after) => ENDS_WITH_LETTER.test(before) && STARTS_WITH_LETTER.test(after);

const partsOf = (content, documents) => content
  .filter(({ type, text }) => type === 'text' && text !== '')
  .map(({ text, citations }, index, blocks) => ({
    text: index > 0 && isMissingSpace(blocks[index - 1].text, text) ? ` ${text}` : text,
    sources: sourcesOf(citations, documents),
  }));

const handoverIn = (content) => {
  const call = content.find(({ type, name }) => type === 'tool_use' && name === HANDOVER_TOOL);
  if (!call) return null;
  const { pytanie: question } = call.input;
  if (typeof question !== 'string' || question.trim() === '') throw new UnusableReplyError('a handover without a question');
  return question.trim();
};

const outcomeOf = (parts, handover) => {
  if (handover) return 'handedOver';
  // Decided by the sources and not by the wording: whatever has none is never shown as an answer of the documents.
  return parts.some(({ sources }) => sources.length) ? 'answered' : 'noSource';
};

/**
 * What a page shows of a message from the API. `parts` is the text in pieces, each with the paragraphs it rests on,
 * `handover` the question for a person, or null.
 */
export const readReply = ({ content, stop_reason: stopReason }, role) => {
  if (!FINISHED.includes(stopReason)) throw new UnusableReplyError(`stop reason ${stopReason}`);
  const parts = partsOf(content, documentsFor(role));
  const handover = handoverIn(content);
  if (!parts.length && !handover) throw new UnusableReplyError('an empty reply');
  return { outcome: outcomeOf(parts, handover), parts, handover };
};
