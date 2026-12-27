import { groupByDocument } from './request.js';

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

const ENDS_WITH_WORD = /[\p{L}.,;:!?]$/u;
const STARTS_WITH_WORD = /^["“„]?\p{L}/u;

/** The model sometimes leaves out the space where a quotation begins, and two words run together. */
const isMissingSpace = (before, after) => ENDS_WITH_WORD.test(before) && STARTS_WITH_WORD.test(after);

const partsOf = (content, groups) => content
  .filter(({ type, text }) => type === 'text' && text !== '')
  // Asked for plain sentences, the model still puts an asterisked word in now and then.
  .map(({ text, citations }) => ({ text: text.replaceAll('**', ''), citations }))
  .map(({ text, citations }, index, blocks) => ({
    text: index > 0 && isMissingSpace(blocks[index - 1].text, text) ? ` ${text}` : text,
    sources: sourcesOf(citations, groups),
  }));

/** Returns the text the model gave to a tool under a name. Throws when there is none. */
const textFor = ({ name, input }, field) => {
  const text = input[field];
  if (typeof text !== 'string' || text.trim() === '') throw new UnusableReplyError(`${name} without a word`);
  return text.trim();
};

const callOf = (content, tool) => content.find(({ type, name }) => type === 'tool_use' && name === tool);

/** What to look for once more, or null when the model has answered. */
export const readSearch = ({ wording: { searchTool } }, { content, stop_reason: stopReason }) => {
  const call = stopReason === 'tool_use' ? callOf(content, searchTool.name) : null;
  return call ? textFor(call, searchTool.words.field) : null;
};

const isSourced = ({ citations }) => Boolean(citations?.length);

/**
 * Now and then the model writes a citation wrongly, and the API drops it in silence, sometimes with a piece of the text. What is
 * left is two pieces without a source side by side, which otherwise come as one. Less often it cites nothing at all, which only shows
 * when the text says something that nobody may say without a source: `onlyWithSource`, a pattern some editions have.
 */
export const hasLostSource = ({ onlyWithSource }, { content }) => {
  const texts = content.filter(({ type }) => type === 'text');
  if (onlyWithSource && !texts.some(isSourced) && texts.some(({ text }) => onlyWithSource.test(text))) return true;
  return texts.some((block, index) => index > 0 && !isSourced(block) && !isSourced(texts[index - 1]));
};

export const countSourced = ({ content }) => content.filter(({ type, citations }) => type === 'text' && isSourced({ citations })).length;

/** Whether the model says that only a part of the answer is missing. */
const isAboutPart = ({ missing }, { input }) => input[missing.field] === missing.part;

/** Returns the call that says a part is missing while the part that is known has been left out, or null. */
export const callWithoutKnownPart = ({ wording: { handoverTool } }, { content }) => {
  const call = callOf(content, handoverTool.name);
  const hasSource = content.some(({ type, citations }) => type === 'text' && citations?.length);
  return call && isAboutPart(handoverTool, call) && !hasSource ? call : null;
};

/** Decided by the sources and not by the wording: whatever has none is never shown as an answer of the documents. */
const outcomeOf = (handoverTool, parts, handoverCall) => {
  const hasSource = parts.some(({ sources }) => sources.length);
  if (!handoverCall) return hasSource ? 'answered' : 'noSource';
  return hasSource && isAboutPart(handoverTool, handoverCall) ? 'partlyAnswered' : 'handedOver';
};

/**
 * What a page shows of a message from the API. `passages` are the ones the question was asked with. `parts` is the text in
 * pieces, each with the paragraphs it rests on, `handover` the question for the manager, or null.
 */
export const readReply = (edition, { content, stop_reason: stopReason }, passages) => {
  if (!FINISHED.includes(stopReason)) throw new UnusableReplyError(`stop reason ${stopReason}`);
  const { handoverTool } = edition.wording;
  const parts = partsOf(content, groupByDocument(edition, passages));
  const handoverCall = callOf(content, handoverTool.name);
  const handover = handoverCall ? textFor(handoverCall, handoverTool.question.field) : null;
  if (!parts.length && !handover) throw new UnusableReplyError('an empty reply');
  return { outcome: outcomeOf(handoverTool, parts, handoverCall), parts, handover };
};
