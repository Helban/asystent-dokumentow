import { showAnswer, showProblem, showWaiting } from './answer-view.js';
import { AskError, fetchLibrary, sendQuestion } from './api.js';
import { passHumanCheck } from './human-check.js';
import { createLibraryView } from './library-view.js';
import { ERRORS, TEXTS } from './texts.js';

const form = document.querySelector('#ask');
const input = document.querySelector('#question');
const submit = form.querySelector('[type=submit]');
const checkArea = document.querySelector('#human-check');
const area = document.querySelector('#answer');
const sheet = document.querySelector('#sheet');
const samples = [...document.querySelectorAll('[data-question]')];
const offered = samples.map((sample) => sample.textContent);

const goToAnswer = () => {
  area.focus({ preventScroll: true });
  area.scrollIntoView({ block: 'start' });
};

const loadLibrary = async () => createLibraryView(sheet, (await fetchLibrary()).shelves, goToAnswer);

// Kept as a promise: a question may be asked before the documents have arrived.
let library = loadLibrary();
let isAsking = false;

const messageFor = (error) => {
  if (!(error instanceof AskError)) throw error;
  return ERRORS[error.code] ?? ERRORS.unavailable;
};

const setAsking = (value) => {
  isAsking = value;
  submit.setAttribute('aria-disabled', String(value));
  submit.textContent = value ? TEXTS.asking : TEXTS.ask;
};

const libraryOrRetry = async () => {
  try {
    return await library;
  } catch (error) {
    if (!(error instanceof AskError)) throw error;
    library = loadLibrary();
    return library;
  }
};

/** On a narrow screen the sheet lies under the talk, so a picked source has to be brought into view. */
const goToSheet = () => (sheet.querySelector('.cited') ?? sheet).scrollIntoView({ block: 'center' });

const answer = async (question) => {
  // The offered questions have stored answers, which the server gives without checking anybody.
  const token = offered.includes(question) ? undefined : await passHumanCheck(checkArea);
  const [reply, view] = await Promise.all([sendQuestion(question, token), libraryOrRetry()]);
  showAnswer(area, { question, reply, library: view, onOpen: goToSheet });
};

const ask = async (question) => {
  if (isAsking) return;
  setAsking(true);
  showWaiting(area, question);
  area.scrollIntoView({ block: 'nearest' });
  try {
    await answer(question);
  } catch (error) {
    showProblem(area, question, messageFor(error));
  } finally {
    setAsking(false);
  }
};

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const question = input.value.replace(/\s+/g, ' ').trim();
  if (question) ask(question);
});

for (const sample of samples) {
  sample.addEventListener('click', () => {
    input.value = sample.textContent;
    ask(sample.textContent);
  });
}

try {
  (await library).showList();
} catch (error) {
  sheet.textContent = messageFor(error);
}
