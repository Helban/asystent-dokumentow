import { button, element, withUnits } from './dom.js';
import { language } from './language.js';
import { TEXTS } from './texts.js';

const OWN_NUMBER = /^§ \d+/;
const listed = new Intl.ListFormat(language, { type: 'conjunction' });

const nameOnShelf = (title) => {
  const name = title.startsWith(TEXTS.cardPrefix) ? title.slice(TEXTS.cardPrefix.length) : title;
  return withUnits(name[0].toUpperCase() + name.slice(1));
};

/** The Polish rules number their paragraphs themselves, the other documents get numbers from the page. */
const paragraphsView = (paragraphs, cited) => element('ol', { className: OWN_NUMBER.test(paragraphs[0]) ? 'paragraphs' : 'paragraphs numbered' },
  ...paragraphs.map((text, index) => element('li', { className: cited.includes(index) ? 'cited' : '' }, element('span', {}, withUnits(text)))));

/** Moves the text within the sheet only, and only when the cited place is out of sight. */
const scrollToCited = (sheet) => {
  sheet.scrollTop = 0;
  const first = sheet.querySelector('.cited')?.getBoundingClientRect();
  const { top, bottom } = sheet.getBoundingClientRect();
  if (first && first.bottom > Math.min(bottom, document.documentElement.clientHeight)) sheet.scrollTop = first.top - top - sheet.clientHeight / 3;
};

const shelfView = ({ name, documents }, onPick) => element('details', { className: 'shelf', open: matchMedia('(min-width: 56rem)').matches },
  element('summary', {}, element('h3', {}, name), ` (${documents.length})`),
  element('ul', {}, ...documents.map(({ id, title }) => element('li', {}, button(nameOnShelf(title), () => onPick(id))))));

/**
 * The sheet beside the answer. It shows the list of all documents or one of them, with the cited paragraphs marked.
 * `goToAnswer` runs when the visitor wants to go back to the answer.
 */
export const createLibraryView = (sheet, shelves, goToAnswer) => {
  const documents = new Map(shelves.flatMap((shelf) => shelf.documents).map((entry) => [entry.id, entry]));

  const showList = () => {
    sheet.replaceChildren(element('h2', {}, TEXTS.library), ...shelves.map((shelf) => shelfView(shelf, (id) => {
      showDocument(id);
      sheet.focus({ preventScroll: true });
      sheet.scrollIntoView({ block: 'nearest' });
    })));
    sheet.scrollTop = 0;
  };

  const showDocument = (id, cited = []) => {
    const { title, version, paragraphs } = documents.get(id);
    const ways = [button(TEXTS.allDocuments, () => {
      showList();
      sheet.focus({ preventScroll: true });
    }, { className: 'back' })];
    if (cited.length) ways.push(button(TEXTS.backToAnswer, goToAnswer, { className: 'back to-answer' }));
    const head = element('div', { className: 'sheet-head' },
      element('p', { className: 'ways' }, ...ways),
      element('h2', {}, title),
      element('p', { className: 'version' }, version));
    sheet.replaceChildren(head, paragraphsView(paragraphs, cited));
    scrollToCited(sheet);
  };

  const textOf = (id, paragraph) => withUnits(documents.get(id).paragraphs[paragraph]);

  /** What a person would call the places: "Regulamin wypożyczalni, § 1 i § 10", "Cennik wynajmu 2026, punkty 3 i 24". */
  const nameSource = (id, cited) => {
    const { title, paragraphs } = documents.get(id);
    if (OWN_NUMBER.test(paragraphs[0])) return `${title}, ${listed.format(cited.map((paragraph) => paragraphs[paragraph].match(OWN_NUMBER)[0]))}`;
    return `${title}, ${cited.length === 1 ? TEXTS.paragraph : TEXTS.paragraphs} ${listed.format(cited.map((paragraph) => String(paragraph + 1)))}`;
  };

  return { showList, showDocument, nameSource, textOf };
};
