import { button, element, withUnits } from './dom.js';
import { TEXTS } from './texts.js';

const keyOf = ({ document, paragraph }) => `${document}/${paragraph}`;

/** Marks what comes from a document. The rest is the assistant's own words, such as a calculation. */
const replyView = (parts) => element('p', { className: 'reply' }, ...parts.map(({ text, sources }) => (sources.length ? element('mark', {}, withUnits(text)) : withUnits(text))));

const uniqueSources = (parts) => [...new Map(parts.flatMap(({ sources }) => sources).map((source) => [keyOf(source), source])).values()];

const sourcesView = (sources, library, onOpen) => {
  const citedIn = (id) => sources.filter(({ document }) => document === id).map(({ paragraph }) => paragraph);
  const links = sources.map((source) => button(library.nameSource(source), () => {
    open(source);
    onOpen();
  }));
  const open = ({ document: id }) => {
    library.showDocument(id, citedIn(id));
    links.forEach((link, index) => link.setAttribute('aria-current', String(sources[index].document === id)));
  };
  open(sources[0]);
  return element('div', { className: 'sources' },
    element('h3', {}, sources.length === 1 ? TEXTS.source : TEXTS.sources),
    element('ul', {}, ...links.map((link) => element('li', {}, link))));
};

const handoverView = (question) => element('div', { className: 'for-manager' }, element('h3', {}, TEXTS.forManager), element('p', {}, question));

export const showWaiting = (area, question) => {
  area.replaceChildren(element('h2', {}, question), element('p', { className: 'reply waiting' }, TEXTS.searching));
  area.hidden = false;
};

export const showProblem = (area, question, message) => area.replaceChildren(element('h2', {}, question), element('p', { className: 'reply' }, message));

/** Shows a reply and opens its first source beside it. `onOpen` runs when the visitor picks a source. */
export const showAnswer = (area, { question, reply, library, onOpen }) => {
  const { outcome, parts, handover } = reply;
  const sources = uniqueSources(parts);
  const blocks = [element('h2', {}, question)];
  if (outcome === 'handedOver') blocks.push(element('p', { className: 'reply' }, TEXTS.notFound));
  if (parts.length && (outcome !== 'handedOver' || sources.length)) blocks.push(replyView(parts));
  if (sources.length) blocks.push(sourcesView(sources, library, onOpen));
  else library.showList();
  if (handover) blocks.push(handoverView(handover));
  area.replaceChildren(...blocks);
};
