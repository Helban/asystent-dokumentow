import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { EDITIONS } from '../../src/editions/index.js';
import { OUTAGE } from './mock-ai.js';
import { ask, CHECK_KEY, openLibrary, ORIGIN, QUESTION, startServer } from './server.js';
import { citedText, modelReply, replyCiting, searchCall, startStandIns } from './stand-ins.js';

const { sampleQuestions: SAMPLE_QUESTIONS } = EDITIONS.pl;

let standIns;
let server;
let usualReplies;
before(async () => {
  standIns = await startStandIns();
  usualReplies = { ...standIns.replies };
  server = await startServer({ services: standIns.services });
});
after(async () => {
  await server.close();
  standIns.close();
});
beforeEach(() => {
  Object.assign(standIns.replies, usualReplies);
  standIns.calls.anthropic.length = 0;
  standIns.calls.turnstile.length = 0;
});

test('a question comes back with its source', async () => {
  const { status, answer } = await ask(server);
  assert.equal(status, 200);
  assert.deepEqual(answer, {
    origin: 'live', outcome: 'answered', handover: null, parts: [{ text: 'Połowę stawki dobowej.', sources: [{ document: 'regulamin', paragraph: 3 }] }],
  });
});

test('the model gets the question once, with what the search found and not with everything', async () => {
  await ask(server);
  assert.equal(standIns.calls.anthropic.length, 1);
  const content = standIns.calls.anthropic[0].body.messages[0].content;
  assert.ok(content.at(-1).text.endsWith(QUESTION));
  const sent = content.slice(0, -1).flatMap(({ source }) => source.content);
  assert.ok(sent.length > 0 && sent.length <= 36, `${sent.length} passages`);
});

test('a second search brings in what the first one missed, for one use of the limit', async () => {
  const citesSewage = replyCiting('Przepuszcza zanieczyszczenia');
  standIns.replies.anthropic = (call) => (standIns.calls.anthropic.length === 1 ? searchCall('pompa zanieczyszczenia szambo') : citesSewage(call));
  const { answer } = await ask(server, { question: 'Czym zebrać fekalia?' });
  assert.equal(standIns.calls.anthropic.length, 2);
  assert.deepEqual(answer.parts[0].sources, [{ document: 'pompa', paragraph: 1 }]);
});

test('without the search nobody asks the model', async () => {
  const { status, answer } = await ask(server, { question: `Co robić, gdy jest ${OUTAGE}?` });
  assert.deepEqual([status, answer], [503, { error: 'unavailable' }]);
  assert.equal(standIns.calls.anthropic.length, 0);
});

test('a question without an answer goes to a person', async () => {
  standIns.replies.anthropic = () => modelReply([{ type: 'tool_use', id: 'toolu_1', name: 'zapytaj_kierownika', input: { pytanie: 'Czy jest minikoparka?' } }], 'tool_use');
  const { answer } = await ask(server);
  assert.deepEqual(answer, { origin: 'live', outcome: 'handedOver', parts: [], handover: 'Czy jest minikoparka?' });
});

test('an offered question is answered without the model and without a check of the visitor', async () => {
  const { status, answer } = await ask(server, { question: SAMPLE_QUESTIONS[0], token: undefined });
  assert.equal(status, 200);
  assert.equal(answer.origin, 'stored');
  assert.equal(standIns.calls.anthropic.length + standIns.calls.turnstile.length, 0);
});

test('nobody unchecked reaches the model', async () => {
  for (const token of [undefined, '', 'robot', 7]) assert.deepEqual((await ask(server, { token })).answer, { error: 'notVerified' });
  standIns.replies.turnstile = () => ({ status: 500, body: 'outage' });
  assert.equal((await ask(server)).status, 503);
  assert.equal(standIns.calls.anthropic.length, 0);
});

test('our own check passes with the right key only', async () => {
  assert.equal((await ask(server, { token: undefined, headers: { 'X-Check-Key': CHECK_KEY } })).status, 200);
  assert.equal((await ask(server, { token: undefined, headers: { 'X-Check-Key': 'another' } })).status, 403);
});

test('a broken answer of the model is not shown, and is not paid for twice', async () => {
  const broken = [
    () => ({ status: 529, body: { type: 'error', error: { type: 'overloaded_error', message: 'x' } } }),
    () => modelReply([citedText('60 zł', 0, 99)]),
    () => modelReply([], 'refusal'),
    () => new Promise(() => {}),
  ];
  for (const reply of broken) {
    standIns.replies.anthropic = reply;
    standIns.calls.anthropic.length = 0;
    const { status, answer } = await ask(server);
    assert.deepEqual([status, answer], [503, { error: 'unavailable' }]);
    assert.equal(standIns.calls.anthropic.length, 1);
  }
});

test('what is not a question is refused before anything else', async () => {
  const refusals = [
    [{ question: 7 }, 422, 'badRequest'],
    [{ question: '  ' }, 422, 'emptyQuestion'],
    [{ question: 'x'.repeat(401) }, 422, 'questionTooLong'],
    [{ raw: 'not json' }, 400, 'badRequest'],
    [{ raw: 'null' }, 400, 'badRequest'],
    [{ raw: 'x'.repeat(6001) }, 413, 'badRequest'],
    [{ headers: { Origin: 'https://elsewhere.test' } }, 403, 'badRequest'],
  ];
  for (const [asked, status, error] of refusals) {
    const refused = await ask(server, asked);
    assert.deepEqual([refused.status, refused.answer], [status, { error }], JSON.stringify(asked).slice(0, 60));
  }
  assert.equal(standIns.calls.turnstile.length, 0);
});

test('the page gets every document', async () => {
  for (const [language, { shelves }] of Object.entries(EDITIONS)) assert.deepEqual((await openLibrary(server, language)).answer, { shelves });
});

test('a question asked in English is answered from the English documents, and in Polish from the Polish ones', async () => {
  const titlesSent = () => standIns.calls.anthropic.at(-1).body.messages[0].content.slice(0, -1).map(({ title }) => title);
  const ownTitles = ({ documents }) => documents.map(({ title }) => title);
  standIns.replies.anthropic = replyCiting('Late returns:', 'Yes, half an hour.');
  // The same words both times, so only the address tells the languages apart.
  const question = 'Late returns: is the first half hour free? § 4 zwrot po czasie';
  const { answer } = await ask(server, { language: 'en', question });
  assert.deepEqual(answer.parts, [{ text: 'Yes, half an hour.', sources: [{ document: 'terms', paragraph: 3 }] }]);
  assert.ok(titlesSent().every((title) => ownTitles(EDITIONS.en).includes(title)), titlesSent().join());
  assert.match(standIns.calls.anthropic.at(-1).body.system, /^You help the staff/);

  standIns.replies.anthropic = usualReplies.anthropic;
  assert.equal((await ask(server, { question })).answer.parts[0].sources[0].document, 'regulamin');
  assert.ok(titlesSent().every((title) => ownTitles(EDITIONS.pl).includes(title)), titlesSent().join());
  assert.match(standIns.calls.anthropic.at(-1).body.system, /^Pomagasz pracownikom/);
});

test('an offered question of one language has no stored answer in the other', async () => {
  const [polish] = EDITIONS.pl.sampleQuestions;
  const [english] = EDITIONS.en.sampleQuestions;
  assert.equal((await ask(server, { language: 'en', question: english, token: undefined })).answer.origin, 'stored');
  assert.deepEqual((await ask(server, { language: 'en', question: polish, token: undefined })).answer, { error: 'notVerified' });
  assert.deepEqual((await ask(server, { question: english, token: undefined })).answer, { error: 'notVerified' });
});

test('answers carry the security headers and unknown addresses are 404', async () => {
  const { headers } = await openLibrary(server);
  assert.equal(headers.get('X-Content-Type-Options'), 'nosniff');
  assert.equal(headers.get('Cache-Control'), 'no-store');
  assert.equal((await server.fetch(`${ORIGIN}/api/none`)).status, 404);
});

test('plain http goes to https, and only the public address may be found', async () => {
  const plain = await server.fetch(`${ORIGIN.replace('https', 'http')}/`, { redirect: 'manual' });
  assert.deepEqual([plain.status, plain.headers.get('Location')], [308, `${ORIGIN}/`]);
  const robotsOf = async (address) => (await server.fetch(address)).headers.get('X-Robots-Tag');
  for (const path of ['/', '/en/']) {
    assert.deepEqual([await robotsOf(`${ORIGIN}${path}`), await robotsOf(`https://try.asystent.test${path}`)], [null, 'noindex'], path);
  }
});
