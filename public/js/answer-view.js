import { button, element, withUnits } from './dom.js';
import { TEXTS } from './texts.js';

// Intl.Segmenter would do this too, but Firefox has it only since version 125.
const FIRST_SENTENCE = /^.*?[.!?…][”"’)]*(?=\n|\s+[\p{Lu}„“‘"£(]|\s*$)/su;

/** Marks what comes from a document. The rest is the assistant's own words, such as a calculation. */
const pieceView = (text, isSourced) => (isSourced ? element('mark', {}, withUnits(text)) : withUnits(text));

/** The first sentence is the answer itself, so it stands out from its reasons. It may end inside a piece. */
const replyView = (parts) => {
  const whole = parts.map(({ text }) => text).join('');
  const [first] = FIRST_SENTENCE.exec(whole) ?? [whole];
  const result = [];
  const reasons = [];
  let left = first.length;
  for (const { text, sources } of parts) {
    const isSourced = sources.length > 0;
    if (left > 0) result.push(pieceView(text.slice(0, left), isSourced));
    if (text.length > left) reasons.push(pieceView(text.slice(Math.max(0, left)), isSourced));
    left -= text.length;
  }
  return element('p', { className: 'reply' }, element('strong', {}, ...result), ...reasons);
};

/** What the documents say about the same matter when they do not answer the question. */
const nearestView = (parts) => element('p', { className: 'reply' }, element('b', {}, TEXTS.nearest), ' ', ...parts.map(({ text, sources }) => pieceView(text, sources.length > 0)));

/** The cited paragraphs of every document, in the order of the first mention. */
const sourcesIn = (parts) => {
  const cited = new Map();
  for (const { document: id, paragraph } of parts.flatMap(({ sources }) => sources)) cited.set(id, new Set(cited.get(id)).add(paragraph));
  return [...cited].map(([id, paragraphs]) => ({ id, paragraphs: [...paragraphs].sort((a, b) => a - b) }));
};

/** Every source with its words, which a narrow screen shows here because the sheet lies further down. */
const sourcesView = (sources, library, onOpen) => {
  const open = ({ id, paragraphs }) => {
    library.showDocument(id, paragraphs);
    links.forEach((link, index) => link.setAttribute('aria-current', String(sources[index].id === id)));
  };
  const links = sources.map((source) => button(library.nameSource(source.id, source.paragraphs), () => {
    open(source);
    onOpen();
  }));
  // The style sheet shows it beside the open one.
  for (const link of links) link.dataset.openBeside = TEXTS.openBeside;
  open(sources[0]);
  const excerpts = ({ id, paragraphs }) => paragraphs.map((paragraph) => element('blockquote', {}, library.textOf(id, paragraph)));
  return element('div', { className: 'sources' },
    element('h3', {}, sources.length === 1 ? TEXTS.source : TEXTS.sources),
    element('ul', {}, ...links.map((link, index) => element('li', {}, link, ...excerpts(sources[index])))));
};

const handoverView = (question, title) => element('div', { className: 'for-manager' }, element('h3', {}, title), element('p', {}, question));

const note = (text) => element('p', { className: 'note' }, text);

export const showWaiting = (area, question) => area.replaceChildren(element('h2', {}, question), element('p', { className: 'reply waiting' }, TEXTS.searching));

export const showProblem = (area, question, message) => area.replaceChildren(element('h2', {}, question), element('p', { className: 'reply' }, message));

/** Shows a reply and opens its first source beside it. `onOpen` runs when the visitor picks a source. */
export const showAnswer = (area, { question, reply, library, onOpen }) => {
  const { outcome, parts, handover } = reply;
  const sources = sourcesIn(parts);
  const blocks = [element('h2', {}, question)];
  if (outcome === 'handedOver') blocks.push(element('p', { className: 'reply' }, element('strong', {}, TEXTS.notFound)));
  // Without a source the model only says in its own words what the sentence above has said.
  if (outcome === 'handedOver' && sources.length) blocks.push(nearestView(parts));
  if (outcome !== 'handedOver') blocks.push(replyView(parts));
  if (outcome === 'noSource') blocks.push(note(TEXTS.noSource));
  if (sources.length) blocks.push(note(TEXTS.marked), sourcesView(sources, library, onOpen));
  else library.showList();
  if (handover) blocks.push(handoverView(handover, outcome === 'partlyAnswered' ? TEXTS.restNotFound : TEXTS.forManager));
  area.replaceChildren(...blocks);
};
