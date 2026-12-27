import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nameOf, passageCalled } from '../../scripts/digests.js';
import { ask } from '../../src/assistant/ask.js';
import { EDITIONS } from '../../src/editions/index.js';

const { pl: POLISH, en: ENGLISH } = EDITIONS;
const { searchTool: { name: SEARCH_TOOL }, handoverTool: { name: HANDOVER_TOOL } } = POLISH.wording;

const toolCall = (name, input) => ({ content: [{ type: 'tool_use', name, input }], stop_reason: 'tool_use', usage: {} });
const answered = (document, passage) => ({
  content: [{ type: 'text', text: 'Nie.', citations: [{ document_index: document, start_block_index: passage, end_block_index: passage + 1 }] }],
  stop_reason: 'end_turn',
  usage: {},
});

/** Answers with the given messages in turn and keeps the requests. */
const clientGiving = (...messages) => {
  const requests = [];
  const create = async (request) => {
    requests.push(request);
    return messages[requests.length - 1];
  };
  return { requests, beta: { messages: { create } } };
};

const searchIn = (library) => {
  const asked = [];
  const search = async (text) => {
    asked.push(text);
    return library[text].map((name) => passageCalled(POLISH, name));
  };
  return { asked, search };
};

const textsSent = ({ messages }) => messages[0].content.slice(0, -1).flatMap(({ source }) => source.content.map(({ text }) => text));

test('an answer from the first search costs one request', async () => {
  const client = clientGiving(answered(0, 0));
  const { asked, search } = searchIn({ pytanie: ['agregat/2'] });
  const { reply } = await ask(client, POLISH, 'pytanie', search);
  assert.deepEqual(reply.parts[0].sources, [{ document: 'agregat', paragraph: 2 }]);
  assert.deepEqual([client.requests.length, asked], [1, ['pytanie']]);
});

test('a second search adds to the first, and the sources point at the joined passages', async () => {
  const client = clientGiving(toolCall(SEARCH_TOOL, { czego: 'agregat w garażu' }), answered(2, 0));
  const { asked, search } = searchIn({ generator: ['zima/0', 'agregat/4'], 'agregat w garażu': ['agregat/2', 'faktury/1', 'zima/0'] });
  const { reply, passages } = await ask(client, POLISH, 'generator', search);
  assert.deepEqual(asked, ['generator', 'agregat w garażu']);
  assert.deepEqual(passages.map(nameOf), ['faktury/1', 'zima/0', 'agregat/2', 'agregat/4']);
  assert.equal(textsSent(client.requests[1]).length, 4);
  assert.deepEqual(reply.parts[0].sources, [{ document: 'agregat', paragraph: 2 }]);
});

test('a known half that was left out is asked for, and the question about the rest is kept', async () => {
  const silent = { ...toolCall(HANDOVER_TOOL, { brakuje: 'czesci_odpowiedzi', pytanie: 'Ile waży?' }), content: [{ type: 'tool_use', id: 'toolu_1', name: HANDOVER_TOOL, input: { brakuje: 'czesci_odpowiedzi', pytanie: 'Ile waży?' } }] };
  const client = clientGiving(silent, answered(0, 0));
  const { search } = searchIn({ pytanie: ['agregat/2'] });
  const { reply, usages } = await ask(client, POLISH, 'pytanie', search);
  assert.deepEqual([reply.outcome, reply.handover, reply.parts[0].text], ['partlyAnswered', 'Ile waży?', 'Nie.']);
  assert.equal(usages.length, 2);
  const { messages, tool_choice: choice } = client.requests[1];
  assert.deepEqual([messages.length, messages[2].content[0].tool_use_id, choice], [3, 'toolu_1', { type: 'none' }]);
});

test('a missing whole answer is not asked about again', async () => {
  const client = clientGiving(toolCall(HANDOVER_TOOL, { brakuje: 'calej_odpowiedzi', pytanie: 'Czy mamy koparkę?' }));
  const { search } = searchIn({ koparka: ['zima/0'] });
  assert.equal((await ask(client, POLISH, 'koparka', search)).reply.outcome, 'handedOver');
  assert.equal(client.requests.length, 1);
});

test('a reply that lost a source is asked for again, and the better one is kept', async () => {
  const piece = (text) => ({ type: 'text', text, citations: null });
  const lost = (...sourced) => ({ content: [piece('Oddaj ją od razu. '), piece('Kaucję oddajemy'), ...sourced], stop_reason: 'end_turn', usage: {} });
  const [cited] = answered(0, 0).content;
  const run = async (...messages) => {
    const client = clientGiving(...messages);
    const { reply, usages } = await ask(client, POLISH, 'pytanie', searchIn({ pytanie: ['regulamin/5'] }).search);
    assert.equal(usages.length, 2);
    return reply.parts.at(-1).text.trim();
  };
  assert.equal(await run(lost(), answered(0, 0)), 'Nie.');
  assert.equal(await run(lost(cited), lost()), 'Nie.');
});

test('the known half is asked for again too when its source gets lost', async () => {
  const lost = { content: [{ type: 'text', text: 'Do 250 litrów na minutę', citations: null }, { type: 'text', text: ' .', citations: null }], stop_reason: 'end_turn', usage: {} };
  const client = clientGiving(toolCall(HANDOVER_TOOL, { brakuje: 'czesci_odpowiedzi', pytanie: 'Ile waży?' }), lost, answered(0, 0));
  const { reply, usages } = await ask(client, POLISH, 'pytanie', searchIn({ pytanie: ['regulamin/5'] }).search);
  assert.deepEqual([reply.outcome, usages.length], ['partlyAnswered', 3]);
});

test('the model knows what day it is, by the clock of Poland', async (context) => {
  context.mock.timers.enable({ apis: ['Date'], now: new Date('2027-02-28T23:30:00Z') });
  const client = clientGiving(answered(0, 0));
  await ask(client, POLISH, 'pytanie', searchIn({ pytanie: ['regulamin/5'] }).search);
  assert.match(client.requests[0].system, /Dziś jest 1 marca 2027\.$/);
});

test('in English the day is the one in London, and the tools have English names', async (context) => {
  context.mock.timers.enable({ apis: ['Date'], now: new Date('2027-02-28T23:30:00Z') });
  const { searchTool, handoverTool } = ENGLISH.wording;
  const search = async () => [passageCalled(ENGLISH, 'generator/2')];
  const client = clientGiving(
    toolCall(searchTool.name, { what: 'generator indoors' }),
    toolCall(handoverTool.name, { missing: 'whole_answer', question: 'Do we hire out chainsaws?' }),
  );
  const { reply } = await ask(client, ENGLISH, 'question', search);
  assert.deepEqual([client.requests.length, reply.outcome, reply.handover], [2, 'handedOver', 'Do we hire out chainsaws?']);
  assert.match(client.requests[0].system, /Today is 28 February 2027\.$/);
  assert.match(client.requests[0].messages[0].content.at(-1).text, /^Question:\n/);
});

test('in English a call to 999 without any source is asked for again, a refusal without one is not', async () => {
  const unsourced = (text) => ({ content: [{ type: 'text', text, citations: null }], stop_reason: 'end_turn', usage: {} });
  const search = async () => [passageCalled(ENGLISH, 'emergencies/8')];
  const requestsFor = async (text) => {
    const client = clientGiving(unsourced(text), answered(0, 0));
    const { reply } = await ask(client, ENGLISH, 'question', search);
    return [client.requests.length, reply.outcome];
  };
  assert.deepEqual(await requestsFor('Call 999 now.'), [2, 'answered']);
  assert.deepEqual(await requestsFor('I only answer questions about the hire shop.'), [1, 'noSource']);
});

test('an amount that is not in the cited paragraph is asked about again, and is never marked as coming from it', async () => {
  const priced = (text) => ({ ...answered(0, 0), content: [{ ...answered(0, 0).content[0], text }] });
  const search = async () => [passageCalled(ENGLISH, 'prices-2025/5')];
  const run = async (...texts) => {
    const client = clientGiving(...texts.map(priced));
    const { reply } = await ask(client, ENGLISH, 'question', search);
    return [client.requests.length, reply.parts[0].text, reply.parts[0].sources.length];
  };
  assert.deepEqual(await run('The plate compactor is £30.'), [1, 'The plate compactor is £30.', 1]);
  assert.deepEqual(await run('The plate compactor is £42.', 'It is £30.'), [2, 'It is £30.', 1]);
  assert.deepEqual(await run('The plate compactor is £42.', 'It is £3.'), [2, 'It is £3.', 0]);
});

test('the last request offers no further search', async () => {
  const client = clientGiving(toolCall(SEARCH_TOOL, { czego: 'koparka' }), toolCall(HANDOVER_TOOL, { pytanie: 'Czy mamy koparkę?' }));
  const { search } = searchIn({ koparka: ['zima/0'] });
  const { reply } = await ask(client, POLISH, 'koparka', search);
  assert.equal(reply.handover, 'Czy mamy koparkę?');
  assert.deepEqual(client.requests.map(({ tools }) => tools.map(({ name }) => name)), [[SEARCH_TOOL, HANDOVER_TOOL], [HANDOVER_TOOL]]);
});
