import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { SAMPLE_QUESTIONS } from '../../src/domain/sample-questions.js';
import { ask, CHECK_KEY, openDesk, ORIGIN, QUESTION, startServer } from './server.js';
import { citedText, modelReply, startStandIns } from './stand-ins.js';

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

test('the model gets the question once, with the documents of the role and nothing else', async () => {
  await ask(server, { role: 'klient' });
  assert.equal(standIns.calls.anthropic.length, 1);
  const [{ body }] = standIns.calls.anthropic;
  const content = body.messages[0].content;
  assert.ok(content.at(-1).text.endsWith(QUESTION));
  assert.ok(!content.some(({ title }) => ['Rabaty i należności, tylko dla kierownika', 'Instrukcja dla lady: wydanie i zwrot'].includes(title)));
});

test('a question without an answer goes to a person', async () => {
  standIns.replies.anthropic = () => modelReply([{ type: 'tool_use', id: 'toolu_1', name: 'przekaz_czlowiekowi', input: { pytanie: 'Czy jest minikoparka?' } }], 'tool_use');
  const { answer } = await ask(server);
  assert.deepEqual(answer, { origin: 'live', outcome: 'handedOver', parts: [], handover: 'Czy jest minikoparka?' });
});

test('an offered question is answered without the model and without a check of the visitor', async () => {
  const { status, answer } = await ask(server, { role: 'klient', question: SAMPLE_QUESTIONS.klient[0], token: undefined });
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
    [{ role: 'właściciel' }, 422, 'badRequest'],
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

test('a desk shows the documents and questions of its role', async () => {
  const titlesOf = async (role) => (await openDesk(server, role)).answer.documents.map(({ id }) => id);
  assert.ok((await titlesOf('kierownik')).includes('rabaty'));
  assert.ok(!(await titlesOf('lada')).includes('rabaty'));
  assert.ok(!(await titlesOf('klient')).includes('wydanie'));
  const { answer } = await openDesk(server, 'klient');
  assert.deepEqual(answer.samples, SAMPLE_QUESTIONS.klient);
  assert.ok(!Object.hasOwn(answer.documents[0], 'readers'));
  assert.equal((await openDesk(server, 'nikt')).status, 422);
});

test('answers carry the security headers and unknown addresses are 404', async () => {
  const { headers } = await openDesk(server, 'lada');
  assert.equal(headers.get('X-Content-Type-Options'), 'nosniff');
  assert.equal(headers.get('Cache-Control'), 'no-store');
  assert.equal((await server.fetch(`${ORIGIN}/api/none`)).status, 404);
});
