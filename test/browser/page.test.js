import assert from 'node:assert/strict';
import { after, afterEach, before, beforeEach, test } from 'node:test';
import { chromium } from 'playwright';
import { startServer } from '../worker/server.js';
import { citedText, modelReply, replyCiting, startStandIns } from '../worker/stand-ins.js';

// Turnstile lets no automated browser through, so its script is replaced by one that hands out the token of a person.
const TURNSTILE = "window.turnstile = { render: (area, { callback }) => { setTimeout(callback, 0, 'human'); return 'w'; }, remove() {} };";
const OWN_QUESTION = 'Ile kosztuje zwrot spóźniony o trzy godziny?';

let standIns;
let server;
let address;
let browser;
let page;
let usualReplies;
let visitors = 0;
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
  // An address of its own for every test, or the limit of questions in a minute stops the later ones.
  visitors += 1;
  page = await browser.newPage({ viewport: { width: 1366, height: 800 }, extraHTTPHeaders: { 'CF-Connecting-IP': `198.51.100.${visitors}` } });
  await page.route('https://challenges.cloudflare.com/**', (route) => route.fulfill({ contentType: 'text/javascript', body: TURNSTILE }));
  await page.goto(address);
  await page.locator('.shelf').first().waitFor();
});
afterEach(() => page.close());

const sample = (number) => page.locator('[data-question]').nth(number);
const askOwn = async (question) => {
  await page.getByLabel('Zadaj pytanie').fill(question);
  await page.getByRole('button', { name: 'Zapytaj', exact: true }).click();
};

test('a click on an offered question gives the answer and opens its source at the cited place', async () => {
  await sample(0).click();
  await page.locator('.sources').waitFor();
  assert.match(await page.locator('.reply strong').innerText(), /60\u00a0zł/);
  assert.ok(await page.locator('.reply mark').count() > 0);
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
  assert.ok(cited.y + cited.height <= Math.min(sheet.y + sheet.height, page.viewportSize().height), 'the cited place is below the edge');
});

test('a question without an answer shows what to pass on, and the list of documents instead of the last source', async () => {
  await sample(0).click();
  await page.locator('.sources').waitFor();
  await sample(3).click();
  await page.locator('.for-manager').waitFor();
  assert.match(await page.locator('#answer').innerText(), /nie będę zgadywać/);
  assert.equal(await page.locator('#sheet h2').innerText(), 'Dokumenty wypożyczalni');
});

test('an own question goes through the check to the model', async () => {
  await askOwn(OWN_QUESTION);
  await page.locator('.sources').waitFor();
  assert.equal(await page.locator('.sources button').textContent(), 'Regulamin wypożyczalni, § 4');
});

test('a browser from early 2023 can ask an own question too', async () => {
  // What iOS 16.4 and Firefox 115 have not got.
  await page.addInitScript(() => {
    delete Promise.withResolvers;
    delete Intl.Segmenter;
  });
  await page.reload();
  await askOwn(OWN_QUESTION);
  await page.locator('.sources').waitFor();
  assert.notEqual(await page.locator('.reply strong').innerText(), '');
});

test('the first sentence alone stands out, and a number with a unit does not end it', async () => {
  standIns.replies.anthropic = () => modelReply([citedText('Płaci 130 zł. za dobę. Od 3 dób taniej.', 0, 0)]);
  await askOwn(OWN_QUESTION);
  await page.locator('.sources').waitFor();
  assert.equal((await page.locator('.reply strong').innerText()).replaceAll('\u00a0', ' '), 'Płaci 130 zł. za dobę.');
});

test('what the model writes is shown as text', async () => {
  standIns.replies.anthropic = () => modelReply([{ type: 'text', text: '<img src=x onerror=alert(1)>', citations: null }]);
  await askOwn(OWN_QUESTION);
  await page.getByText('<img src=x').waitFor();
  assert.equal(await page.locator('#answer img').count(), 0);
});

test('without an answer the nearest rule is shown as such, with its source, before the question for the manager', async () => {
  standIns.replies.anthropic = (call) => {
    const { body } = replyCiting('§ 4.')(call);
    const handover = { type: 'tool_use', id: 'toolu_1', name: 'zapytaj_kierownika', input: { pytanie: 'Jak długo można wynajmować?' } };
    return modelReply([...body.content, handover], 'tool_use');
  };
  await askOwn(OWN_QUESTION);
  await page.locator('.for-manager').waitFor();
  const shown = await page.locator('#answer').innerText();
  const places = ['nie będę zgadywać', 'Najbliżej tematu: Połowę stawki dobowej.', 'Regulamin wypożyczalni, § 4', 'Jak długo można wynajmować?'].map((text) => shown.indexOf(text));
  assert.ok(places.every((place, index) => place > (places[index - 1] ?? -1)), `${places}: ${shown}`);
  assert.match(await page.locator('#sheet .cited').innerText(), /^§ 4\./);
});

test('a half answer is shown as an answer, and only the rest is said to be missing', async () => {
  standIns.replies.anthropic = (call) => {
    const { body } = replyCiting('§ 4.')(call);
    return modelReply([...body.content, { type: 'tool_use', id: 'toolu_1', name: 'zapytaj_kierownika', input: { brakuje: 'czesci_odpowiedzi', pytanie: 'Ile waży młot?' } }], 'tool_use');
  };
  await askOwn(OWN_QUESTION);
  await page.locator('.for-manager').waitFor();
  const shown = await page.locator('#answer').innerText();
  assert.match(shown, /Reszty nie znalazłem w dokumentach/);
  assert.doesNotMatch(shown, /nie będę zgadywać|Najbliżej tematu/);
  assert.equal(await page.locator('.reply strong').innerText(), 'Połowę stawki dobowej.');
});

test('two places of one document are one source, and both are marked', async () => {
  standIns.replies.anthropic = ({ body }) => {
    const rules = body.messages[0].content.findIndex(({ title }) => title === 'Regulamin wypożyczalni');
    return modelReply([citedText('Tak. ', rules, 0), citedText('Nie.', rules, 1), citedText(' Tak.', rules, 0)]);
  };
  await askOwn(OWN_QUESTION);
  await page.locator('.sources').waitFor();
  assert.equal(await page.locator('.sources button').count(), 1);
  assert.match(await page.locator('.sources button').textContent(), /^Regulamin wypożyczalni, § \d+ i § \d+$/);
  assert.equal(await page.locator('#sheet .cited').count(), 2);
});

test('a reply without a source says so and marks nothing', async () => {
  standIns.replies.anthropic = () => modelReply([{ type: 'text', text: 'Minikoparka kosztuje zwykle 400 zł.', citations: null }]);
  await askOwn(OWN_QUESTION);
  await page.getByText('Ta odpowiedź nie pochodzi z dokumentów.').waitFor();
  assert.equal(await page.locator('.reply mark, .sources').count(), 0);
});

test('of two quick clicks the first one is answered, and the field shows the same question', async () => {
  await page.evaluate(() => {
    const [first, , third] = document.querySelectorAll('[data-question]');
    first.click();
    third.click();
  });
  await page.locator('.sources').waitFor();
  const question = await sample(0).textContent();
  assert.deepEqual([await page.locator('#answer h2').textContent(), await page.locator('#question').inputValue()], [question, question]);
});

test('a blocked check of the visitor ends with a message, not with waiting', async () => {
  await page.unroute('https://challenges.cloudflare.com/**');
  await page.route('https://challenges.cloudflare.com/**', (route) => route.fulfill({ contentType: 'text/javascript', body: '' }));
  await askOwn(OWN_QUESTION);
  await page.getByText('Nie udało się sprawdzić, czy pytanie zadaje człowiek').waitFor();
  await sample(0).click();
  await page.locator('.sources').waitFor();
});

test('a check of the visitor that never arrives is given up on', async () => {
  const slow = await browser.newPage();
  await slow.clock.install();
  await slow.route('https://challenges.cloudflare.com/**', () => {});
  await slow.goto(address);
  await slow.locator('.shelf').first().waitFor();
  await slow.getByLabel('Zadaj pytanie').fill(OWN_QUESTION);
  // Everything but the script of Turnstile has to arrive before the clock moves, or something else is given up on first.
  const siteKey = slow.waitForResponse(/human-check/);
  await slow.getByRole('button', { name: 'Zapytaj', exact: true }).click();
  await (await siteKey).finished();
  await slow.clock.runFor(61_000);
  await slow.clock.resume();
  await slow.getByText('Nie udało się sprawdzić').waitFor();
  await slow.close();
});

test('a picked source takes the focus into the document', async () => {
  await sample(0).click();
  await page.getByRole('button', { name: /^Cennik wynajmu 2026/ }).click();
  assert.equal(await page.evaluate(() => document.activeElement.id), 'sheet');
});

test('a phone shows the cited words right under the answer', async () => {
  await page.setViewportSize({ width: 390, height: 844 });
  await sample(0).click();
  const excerpt = page.locator('.sources blockquote').first();
  await excerpt.waitFor();
  assert.match(await excerpt.textContent(), /^§ 4\./);
  const { y } = await excerpt.boundingBox();
  assert.ok(y < 844, `the excerpt starts at ${y}`);
});

test('on a phone the answer to a question picked at the bottom comes into view', async () => {
  await page.setViewportSize({ width: 390, height: 700 });
  await sample(0).click();
  await page.locator('.sources').waitFor();
  await sample(3).scrollIntoViewIfNeeded();
  await sample(3).click();
  await page.locator('.for-manager').waitFor();
  const { y } = await page.locator('#answer h2').boundingBox();
  assert.ok(y >= 0 && y < 200, `the answer starts at ${y}`);
});

test('a failure says what to do, and the next question works', async () => {
  standIns.replies.anthropic = () => ({ status: 529, body: { type: 'error', error: { type: 'overloaded_error', message: 'x' } } });
  await askOwn(OWN_QUESTION);
  await page.getByText('Asystent teraz nie odpowiada').waitFor();
  await sample(1).click();
  await page.locator('.sources').waitFor();
});

test('a page leads to the same page in the other language, and back', async () => {
  await page.getByRole('link', { name: 'English' }).click();
  await page.waitForURL('**/en/');
  await page.getByRole('link', { name: 'Polski' }).click();
  await page.waitForURL((url) => url.pathname === '/');
});

test('a document opens from the list and leads back to it', async () => {
  await page.getByRole('button', { name: 'Pompa do brudnej wody' }).click();
  assert.equal(await page.locator('.numbered li').count(), 4);
  await page.getByRole('button', { name: 'Wszystkie dokumenty' }).click();
  assert.equal(await page.locator('.shelf').count(), 4);
});
