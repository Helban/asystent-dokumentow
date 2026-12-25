import assert from 'node:assert/strict';
import { after, afterEach, before, beforeEach, test } from 'node:test';
import { chromium } from 'playwright';
import { startServer } from '../worker/server.js';
import { modelReply, replyCiting, startStandIns } from '../worker/stand-ins.js';

// Turnstile lets no automated browser through, so its script is replaced by one that hands out the token of a person.
const TURNSTILE = "window.turnstile = { render: (area, { callback }) => { setTimeout(callback, 0, 'human'); return 'w'; }, remove() {} };";
const OWN_QUESTION = 'Ile kosztuje zwrot spóźniony o trzy godziny?';

let standIns;
let server;
let address;
let browser;
let page;
let usualReplies;
before(async () => {
  standIns = await startStandIns();
  usualReplies = { ...standIns.replies };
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
  Object.assign(standIns.replies, usualReplies);
  page = await browser.newPage({ viewport: { width: 1366, height: 800 } });
  await page.route('https://challenges.cloudflare.com/**', (route) => route.fulfill({ contentType: 'text/javascript', body: TURNSTILE }));
  await page.goto(address);
  await page.locator('.shelf').first().waitFor();
});
afterEach(() => page.close());

const sample = (number) => page.locator('[data-question]').nth(number);
const askOwn = async (question) => {
  await page.getByLabel('Twoje pytanie').fill(question);
  await page.getByRole('button', { name: 'Zapytaj', exact: true }).click();
};

test('a click on an offered question gives the answer and opens its source at the cited place', async () => {
  await sample(0).click();
  await page.locator('.sources').waitFor();
  assert.match(await page.locator('.reply').innerText(), /60\u00a0zł/);
  assert.equal(await page.locator('#sheet h2').innerText(), 'Regulamin wypożyczalni');
  assert.match(await page.locator('#sheet .cited').innerText(), /^§ 4\./);
});

test('another source opens the other document', async () => {
  await sample(2).click();
  await page.getByRole('button', { name: /^Cennik wynajmu 2025/ }).click();
  assert.match(await page.locator('#sheet h2').innerText(), /2025/);
  await page.getByRole('button', { name: /^Cennik wynajmu 2026/ }).click();
  assert.match(await page.locator('#sheet h2').innerText(), /2026/);
});

test('a cited place far down a document is in sight, below the title of the document', async () => {
  standIns.replies.anthropic = replyCiting('Weekend: odbiór');
  await askOwn('Ile kosztuje weekend, odbiór w piątek i zwrot w poniedziałek?');
  await page.locator('.sources').waitFor();
  const [title, cited, sheet] = await Promise.all(['#sheet h2', '#sheet .cited', '#sheet'].map((part) => page.locator(part).boundingBox()));
  assert.ok(title.y >= sheet.y, 'the title has moved out of the sheet');
  assert.ok(cited.y >= title.y + title.height, 'the cited place is under the title');
  assert.ok(cited.y + cited.height <= sheet.y + sheet.height, 'the cited place is below the edge');
});

test('a question without an answer shows what to pass on, and the list of documents instead of the last source', async () => {
  await sample(0).click();
  await page.locator('.sources').waitFor();
  await sample(3).click();
  await page.locator('.for-manager').waitFor();
  assert.match(await page.locator('#answer').innerText(), /nie zgaduje/);
  assert.equal(await page.locator('#sheet h2').innerText(), 'Dokumenty wypożyczalni');
});

test('an own question goes through the check to the model', async () => {
  await askOwn(OWN_QUESTION);
  await page.locator('.sources').waitFor();
  assert.equal(await page.locator('.sources button').innerText(), 'Regulamin wypożyczalni, § 4');
});

test('what the model writes is shown as text', async () => {
  standIns.replies.anthropic = () => modelReply([{ type: 'text', text: '<img src=x onerror=alert(1)>', citations: null }]);
  await askOwn(OWN_QUESTION);
  await page.getByText('<img src=x').waitFor();
  assert.equal(await page.locator('#answer img').count(), 0);
});

test('a failure says what to do, and the next question works', async () => {
  standIns.replies.anthropic = () => ({ status: 529, body: { type: 'error', error: { type: 'overloaded_error', message: 'x' } } });
  await askOwn(OWN_QUESTION);
  await page.getByText('Asystent teraz nie odpowiada').waitFor();
  await sample(1).click();
  await page.locator('.sources').waitFor();
});

test('a document opens from the list and leads back to it', async () => {
  await page.getByRole('button', { name: 'Pompa do brudnej wody' }).click();
  assert.equal(await page.locator('.paragraphs li').count(), 4);
  await page.getByRole('button', { name: 'Wszystkie dokumenty' }).click();
  assert.equal(await page.locator('.shelf').count(), 4);
});
