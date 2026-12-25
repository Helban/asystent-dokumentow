import { button, element, withUnits } from './dom.js';
import { TEXTS } from './texts.js';

const paragraphView = (text, isCited) => element('li', { className: isCited ? 'cited' : '' }, element('span', {}, withUnits(text)));

/** On the shelf called "Sprzęt" every title would begin with the same two words. */
const nameOnShelf = (title) => {
  const name = title.replace(/^Karta sprzętu: /, '');
  return withUnits(name[0].toUpperCase() + name.slice(1));
};

/** Moves the text within the sheet only. The page itself stays where the visitor is reading. */
const scrollToCited = (sheet) => {
  sheet.scrollTop = 0;
  const first = sheet.querySelector('.cited')?.getBoundingClientRect();
  const { top, bottom } = sheet.getBoundingClientRect();
  if (first && first.bottom > bottom) sheet.scrollTop = first.top - top - sheet.clientHeight / 3;
};

/**
 * The sheet beside the talk. It shows the list of all documents or one of them, with the cited paragraphs marked.
 * `goToAnswer` runs when the visitor wants to go back to the talk.
 */
export const createLibraryView = (sheet, shelves, goToAnswer) => {
  const documents = shelves.flatMap((shelf) => shelf.documents);

  const showList = () => {
    const shelfViews = shelves.map(({ name, documents: shelved }) => element('div', { className: 'shelf' },
      element('h3', {}, name),
      element('ul', {}, ...shelved.map(({ id, title }) => element('li', {}, button(nameOnShelf(title), () => {
        showDocument(id);
        sheet.focus({ preventScroll: true });
        sheet.scrollIntoView({ block: 'nearest' });
      }))))));
    sheet.replaceChildren(element('h2', {}, TEXTS.library), ...shelfViews);
    sheet.scrollTop = 0;
  };

  const showDocument = (id, cited = []) => {
    const { title, version, paragraphs } = documents.find((entry) => entry.id === id);
    const backToList = button(TEXTS.allDocuments, () => {
      showList();
      sheet.focus({ preventScroll: true });
    }, { className: 'back' });
    const ways = [backToList];
    if (cited.length) ways.push(button(TEXTS.backToAnswer, goToAnswer, { className: 'back to-answer' }));
    sheet.replaceChildren(
      element('div', { className: 'sheet-head' },
        element('p', { className: 'ways' }, ...ways),
        element('h2', {}, title),
        element('p', { className: 'version' }, version)),
      element('ol', { className: 'paragraphs' }, ...paragraphs.map((text, index) => paragraphView(text, cited.includes(index)))),
    );
    scrollToCited(sheet);
  };

  /** What a person would call the place: the rules number their paragraphs themselves. */
  const nameSource = ({ document: id, paragraph }) => {
    const { title, paragraphs } = documents.find((entry) => entry.id === id);
    const ownNumber = paragraphs[paragraph].match(/^§ \d+/)?.[0];
    return `${title}, ${ownNumber ?? TEXTS.paragraph(paragraph + 1)}`;
  };

  return { showList, showDocument, nameSource };
};
