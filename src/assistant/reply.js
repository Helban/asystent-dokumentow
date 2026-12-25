import { groupByDocument, HANDOVER_TOOL, SEARCH_TOOL } from './request.js';

const FINISHED = ['end_turn', 'tool_use'];

/** The model gave nothing that can be shown: a refusal, an answer cut short, or a source that does not exist. */
export class UnusableReplyError extends Error {
  name = 'UnusableReplyError';
}

const sourcesOf = (citations, groups) => {
  const sources = new Map();
  for (const { document_index: index, start_block_index: start, end_block_index: end } of citations ?? []) {
    const passages = groups[index]?.passages;
    if (!passages || !(start >= 0 && start < end && end <= passages.length)) {
      throw new UnusableReplyError(`no passage ${start} to ${end} in document ${index}`);
    }
    for (const { document, paragraph } of passages.slice(start, end)) sources.set(`${document}/${paragraph}`, { document, paragraph });
  }
  return [...sources.values()];
};

const ENDS_WITH_WORD = /\p{L}[.,;:!?]?$/u;
const STARTS_WITH_LETTER = /^\p{L}/u;

/** The model sometimes leaves out the space where a quotation begins, and two words run together. */
const isMissingSpace = (before, after) => ENDS_WITH_WORD.test(before) && STARTS_WITH_LETTER.test(after);

const partsOf = (content, groups) => content
  .filter(({ type, text }) => type === 'text' && text !== '')
  // Asked for plain sentences, the model still puts an asterisked word in now and then.
  .map(({ text, citations }) => ({ text: text.replaceAll('**', ''), citations }))
  .map(({ text, citations }, index, blocks) => ({
    text: index > 0 && isMissingSpace(blocks[index - 1].text, text) ? ` ${text}` : text,
    sources: sourcesOf(citations, groups),
  }));

/** Returns what the model wrote for a tool, or null when it did not use it. */
const writtenFor = (content, tool, field) => {
  const call = content.find(({ type, name }) => type === 'tool_use' && name === tool);
  if (!call) return null;
  const text = call.input[field];
  if (typeof text !== 'string' || text.trim() === '') throw new UnusableReplyError(`${tool} without a word`);
  return text.trim();
};

/** What to look for once more, or null when the model has answered. */
export const readSearch = ({ content, stop_reason: stopReason }) => (stopReason === 'tool_use' ? writtenFor(content, SEARCH_TOOL, 'czego') : null);

const outcomeOf = (parts, handover) => {
  if (handover) return 'handedOver';
  // Decided by the sources and not by the wording: whatever has none is never shown as an answer of the documents.
  return parts.some(({ sources }) => sources.length) ? 'answered' : 'noSource';
};

/**
 * What a page shows of a message from the API. `passages` are the ones the question was asked with. `parts` is the text in
 * pieces, each with the paragraphs it rests on, `handover` the question for the manager, or null.
 */
export const readReply = ({ content, stop_reason: stopReason }, passages) => {
  if (!FINISHED.includes(stopReason)) throw new UnusableReplyError(`stop reason ${stopReason}`);
  const parts = partsOf(content, groupByDocument(passages));
  const handover = writtenFor(content, HANDOVER_TOOL, 'pytanie');
  if (!parts.length && !handover) throw new UnusableReplyError('an empty reply');
  return { outcome: outcomeOf(parts, handover), parts, handover };
};
