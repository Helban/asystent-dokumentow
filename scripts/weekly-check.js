// Checks once a week that the public page still works for a visitor in both languages, with one paid question (about one cent). The
// languages share the engine, the key and Turnstile, so the English page is checked with an offered question, which is free.
// Usage: CHECK_KEY=… node scripts/weekly-check.js [address]. Ends with an error at the first thing that does not work.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const PUBLIC_ADDRESS = 'https://asystent.helban.dev';
const TIMEOUT_MS = 20_000;
const LIVE_ANSWER_TIMEOUT_MS = 45_000;
const WIDGET_START_MS = 5000;
const TURNSTILE_SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
// Turnstile's public test key. It stands on the address where new versions are tried, and there every token passes.
const TEST_SITE_KEY = '1x00000000000000000000AA';
// The key is wrong, meant for another host, or switched off. The other codes doubt the visitor, and this one is a program.
const SETUP_ERROR = /^(?:1\d{5}|400\d{3})$/;
// Not one of the offered questions, which have stored answers.
const QUESTION = 'Czy agregat może chodzić w garażu przy otwartej bramie?';

const { CHECK_KEY } = process.env;
if (!CHECK_KEY) throw new Error('CHECK_KEY is not set');
const { origin } = new URL(process.argv[2] ?? PUBLIC_ADDRESS);

const PAGES = [
  { path: '/', answer: /60\s*zł/, source: 'Regulamin wypożyczalni', cited: /^§ 4\./ },
  { path: '/en/', answer: /£12\b/, source: 'Terms of hire', cited: /^Late returns:/ },
];

const checkPage = async (page, { path, answer, source, cited }) => {
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(String(error)));
  await page.goto(`${origin}${path}`);
  await page.locator('.shelf').first().waitFor();
  await page.locator('[data-question]').first().click();
  await page.locator('.sources').waitFor();
  assert.match(await page.locator('.reply strong').innerText(), answer, `${path} the answer to the first offered question`);
  assert.equal(await page.locator('#sheet h2').innerText(), source, `${path} the opened document`);
  assert.match(await page.locator('#sheet .cited').innerText(), cited, `${path} the cited place`);
  assert.deepEqual(pageErrors, [], `${path} errors on the page`);
};

const ask = async ({ api = '/api', token, headers } = {}) => {
  const reply = await fetch(`${origin}${api}/questions`, {
    method: 'POST',
    headers: { Origin: origin, ...headers },
    body: JSON.stringify({ question: QUESTION, token }),
    signal: AbortSignal.timeout(LIVE_ANSWER_TIMEOUT_MS),
  });
  return { status: reply.status, answer: await reply.json() };
};

const checkRefusals = async () => {
  const refused = { status: 403, answer: { error: 'notVerified' } };
  assert.deepEqual(await ask(), refused, 'a program without the key');
  assert.deepEqual(await ask({ api: '/en/api' }), refused, 'a program without the key, in English');
  assert.deepEqual(await ask({ headers: { 'X-Check-Key': 'not the key' } }), refused, 'a program with a wrong key');
};

/**
 * The key goes past Turnstile, so Turnstile is looked at on its own: its widget has to start on this address, and the
 * server has to be able to ask about a token. A wrong secret or a missing host name would stop every visitor.
 */
const checkTurnstile = async (page) => {
  const { siteKey } = await (await fetch(`${origin}/api/human-check`)).json();
  if (siteKey === TEST_SITE_KEY) {
    assert.notEqual(origin, PUBLIC_ADDRESS, 'the public address lets every program in');
    return;
  }
  assert.deepEqual(await ask({ token: 'made up' }), { status: 403, answer: { error: 'notVerified' } }, 'a made up token');

  await page.addScriptTag({ url: TURNSTILE_SCRIPT });
  const widget = page.waitForRequest((request) => request.url().startsWith('https://challenges.cloudflare.com/cdn-cgi/'));
  // A widget of our own, because the one of the page keeps its errors to itself.
  await page.evaluate((sitekey) => {
    window.widgetErrors = [];
    window.turnstile.render(document.body.appendChild(document.createElement('div')), {
      sitekey, 'error-callback': (code) => window.widgetErrors.push(String(code)),
    });
  }, siteKey);
  await widget;
  await page.waitForTimeout(WIDGET_START_MS);
  const setupErrors = (await page.evaluate(() => window.widgetErrors)).filter((code) => SETUP_ERROR.test(code));
  assert.deepEqual(setupErrors, [], 'the widget of Turnstile');
};

const checkLiveAnswer = async () => {
  const { status, answer } = await ask({ headers: { 'X-Check-Key': CHECK_KEY } });
  assert.equal(status, 200, `live answer: ${JSON.stringify(answer)}`);
  const cited = answer.parts.flatMap(({ sources }) => sources.map(({ document, paragraph }) => `${document}/${paragraph}`));
  assert.deepEqual([answer.origin, answer.outcome, cited.includes('agregat/2')], ['live', 'answered', true], JSON.stringify(answer));
};

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ locale: 'pl-PL' });
  page.setDefaultTimeout(TIMEOUT_MS);
  for (const checked of PAGES) await checkPage(page, checked);
  await checkRefusals();
  await checkTurnstile(page);
  await checkLiveAnswer();
} finally {
  await browser.close();
}
console.log(`${origin}: an offered question in Polish and in English, refusal without the key, Turnstile and a live answer: ok`);
