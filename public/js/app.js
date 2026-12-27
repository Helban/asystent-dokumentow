import { showAnswer, showProblem, showWaiting } from './answer-view.js';
import { AskError, fetchLibrary, sendQuestion } from './api.js';
import { passHumanCheck } from './human-check.js';
import { createLibraryView } from './library-view.js';
import { TEXTS } from './texts.js';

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

const messageFor = (error) => (error instanceof AskError && TEXTS.errors[error.code]) || TEXTS.errors.unavailable;

const setAsking = (value) => {
  isAsking = value;
  for (const control of [submit, ...samples]) control.setAttribute('aria-disabled', String(value));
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

/** The focus goes along, so that the keyboard and a screen reader go on in the opened document. */
const goToSheet = () => {
  sheet.focus({ preventScroll: true });
  (sheet.querySelector('.cited') ?? sheet).scrollIntoView({ block: 'nearest' });
};

/** An answer may end below the window, or lie above it when the question was picked further down the page. */
const bringIntoView = () => {
  const { top, bottom } = area.getBoundingClientRect();
  if (top < 0 || bottom > document.documentElement.clientHeight) area.scrollIntoView({ block: 'start' });
};

const answer = async (question) => {
  // Before the question, because an answer that cannot name its sources would be paid for and thrown away.
  const view = await libraryOrRetry();
  // The offered questions have stored answers, which the server gives without checking anybody.
  const token = offered.includes(question) ? undefined : await passHumanCheck(checkArea);
  showAnswer(area, { question, reply: await sendQuestion(question, token), library: view, onOpen: goToSheet });
};

const ask = async (question) => {
  if (isAsking) return;
  setAsking(true);
  input.value = question;
  showWaiting(area, question);
  try {
    await answer(question);
  } catch (error) {
    showProblem(area, question, messageFor(error));
    if (!(error instanceof AskError)) throw error;
  } finally {
    setAsking(false);
    bringIntoView();
  }
};

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const question = input.value.replace(/\s+/g, ' ').trim();
  if (question) ask(question);
});

for (const sample of samples) sample.addEventListener('click', () => ask(sample.textContent));

try {
  (await library).showList();
} catch (error) {
  sheet.textContent = messageFor(error);
  if (!(error instanceof AskError)) throw error;
}
