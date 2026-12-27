import assert from 'node:assert/strict';
import { after, afterEach, before, beforeEach, test } from 'node:test';
import { chromium } from 'playwright';
import { startServer } from '../worker/server.js';
import { citedText, modelReply, replyCiting, startStandIns } from '../worker/stand-ins.js';

// See page.test.js, where the behaviour that both languages share is tested.
const TURNSTILE = "window.turnstile = { render: (area, { callback, language }) => { window.askedLanguage = language; setTimeout(callback, 0, 'human'); return 'w'; }, remove() {} };";
const OWN_QUESTION = 'What is the charge when a machine comes back late?';
const POLISH_LETTERS = /[ąćęłńóśźż]/i;

let standIns;
let server;
let address;
let browser;
let page;
before(async () => {
  standIns = await startStandIns();
  server = await startServer({ services: standIns.services });
  address = String((await server.listen()).url);
  browser = await chromium.launch();
});
after(async () => {
  await browser.close();
  await server.close();
  standIns.close();
});
beforeEach(async () => {
  standIns.replies.anthropic = replyCiting('Late returns:', '10% of the day rate an hour.');
  page = await browser.newPage({ viewport: { width: 1366, height: 800 } });
  await page.route('https://challenges.cloudflare.com/**', (route) => route.fulfill({ contentType: 'text/javascript', body: TURNSTILE }));
  await page.goto(`${address}en/`);
  await page.locator('.shelf').first().waitFor();
});
afterEach(() => page.close());

const sample = (number) => page.locator('[data-question]').nth(number);
const askOwn = async () => {
  await page.getByLabel('Ask a question').fill(OWN_QUESTION);
  await page.getByRole('button', { name: 'Ask', exact: true }).click();
};
/** The link to the other language is meant to be Polish. */
const wordsOnPage = async () => (await page.locator('body').innerText()).replace('Polski', '');

test('an offered question gives the amount and opens the English rule it comes from', async () => {
  await sample(0).click();
  await page.locator('.sources').waitFor();
  assert.match(await page.locator('.reply strong').innerText(), /£12\b/);
  assert.equal(await page.locator('#sheet h2').innerText(), 'Terms of hire');
  assert.match(await page.locator('#sheet .cited').innerText(), /^Late returns:/);
  assert.match(await page.locator('.sources button').first().textContent(), /^Terms of hire, paragraph 4$/);
  assert.match(await page.locator('.sources button').first().evaluate((link) => getComputedStyle(link, '::after').content), /shown on the right/);
});

test('an own question goes to the English documents, and Turnstile speaks English', async () => {
  await askOwn();
  await page.locator('.sources').waitFor();
  assert.equal(await page.locator('.sources button').textContent(), 'Terms of hire, paragraph 4');
  assert.equal(await page.evaluate(() => window.askedLanguage), 'en');
});

test('no Polish word is left on the page in any state', async () => {
  assert.doesNotMatch(await wordsOnPage(), POLISH_LETTERS);
  for (const number of [0, 1, 2, 3, 4]) {
    await sample(number).click();
    await page.locator('.sources, .for-manager').first().waitFor();
    assert.doesNotMatch(await wordsOnPage(), POLISH_LETTERS);
  }
  standIns.replies.anthropic = () => modelReply([{ type: 'text', text: 'A chainsaw is about £60.', citations: null }]);
  await askOwn();
  await page.getByText('This answer does not come from the documents.').waitFor();
  standIns.replies.anthropic = () => ({ status: 529, body: { type: 'error', error: { type: 'overloaded_error', message: 'x' } } });
  await askOwn();
  await page.getByText('The assistant isn\'t answering right now').waitFor();
  assert.doesNotMatch(await wordsOnPage(), POLISH_LETTERS);
});

test('a question without an answer shows the nearest rule and what to ask the manager', async () => {
  await sample(4).click();
  await page.locator('.for-manager').waitFor();
  const shown = await page.locator('#answer').innerText();
  const places = ["I won't guess", 'What the documents do say:', 'You could ask the manager:'].map((text) => shown.indexOf(text));
  assert.ok(places.every((place, index) => place > (places[index - 1] ?? -1)), `${places}: ${shown}`);
  assert.equal(await page.locator('#sheet h2').innerText(), 'Opening hours and bookings');
});

test('three places are listed the British way, and an amount stays on one line with its unit', async () => {
  standIns.replies.anthropic = ({ body }) => {
    const rules = body.messages[0].content.findIndex(({ title }) => title === 'Accidents and emergencies');
    return modelReply([citedText('One. ', rules, 0), citedText('Two. ', rules, 1), citedText('Three.', rules, 2)]);
  };
  await askOwn();
  await page.locator('.sources').waitFor();
  assert.equal(await page.locator('.sources button').textContent(), 'Accidents and emergencies, paragraphs 1, 2 and 3');
  await page.getByRole('button', { name: 'All documents' }).click();
  await page.getByRole('button', { name: 'Petrol generator 3 kVA', exact: true }).click();
  assert.match(await page.locator('#sheet').innerText(), /5\u00a0metres/);
});

test('the first sentence alone stands out before a pound sign and before a quotation', async () => {
  for (const [text, first] of [['They owe £12. £6 an hour, twice.', 'They owe £12.'], ['No, keep it. "Late returns" says so.', 'No, keep it.']]) {
    standIns.replies.anthropic = replyCiting('Late returns:', text);
    await askOwn();
    await page.getByText(first).waitFor();
    assert.equal(await page.locator('.reply strong').innerText(), first);
  }
});

test('the shelf of machines names them without the words they all begin with', async () => {
  await page.getByRole('button', { name: 'Submersible pump', exact: true }).click();
  assert.equal(await page.locator('#sheet h2').innerText(), 'Machine guide: submersible pump');
});
