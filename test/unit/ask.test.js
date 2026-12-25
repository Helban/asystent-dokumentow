import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nameOf, passageCalled } from '../../scripts/digests.js';
import { ask } from '../../src/assistant/ask.js';
import { HANDOVER_TOOL, SEARCH_TOOL } from '../../src/assistant/request.js';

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
    return library[text].map(passageCalled);
  };
  return { asked, search };
};

const textsSent = ({ messages }) => messages[0].content.slice(0, -1).flatMap(({ source }) => source.content.map(({ text }) => text));

test('an answer from the first search costs one request', async () => {
  const client = clientGiving(answered(0, 0));
  const { asked, search } = searchIn({ pytanie: ['agregat/2'] });
  const { reply } = await ask(client, 'pytanie', search);
  assert.deepEqual(reply.parts[0].sources, [{ document: 'agregat', paragraph: 2 }]);
  assert.deepEqual([client.requests.length, asked], [1, ['pytanie']]);
});

test('a second search adds to the first, and the sources point at the joined passages', async () => {
  const client = clientGiving(toolCall(SEARCH_TOOL, { czego: 'agregat w garażu' }), answered(2, 0));
  const { asked, search } = searchIn({ generator: ['zima/0', 'agregat/4'], 'agregat w garażu': ['agregat/2', 'faktury/1', 'zima/0'] });
  const { reply, passages } = await ask(client, 'generator', search);
  assert.deepEqual(asked, ['generator', 'agregat w garażu']);
  assert.deepEqual(passages.map(nameOf), ['faktury/1', 'zima/0', 'agregat/2', 'agregat/4']);
  assert.equal(textsSent(client.requests[1]).length, 4);
  assert.deepEqual(reply.parts[0].sources, [{ document: 'agregat', paragraph: 2 }]);
});

test('the last request offers no further search', async () => {
  const client = clientGiving(toolCall(SEARCH_TOOL, { czego: 'koparka' }), toolCall(HANDOVER_TOOL, { pytanie: 'Czy mamy koparkę?' }));
  const { search } = searchIn({ koparka: ['zima/0'] });
  const { reply } = await ask(client, 'koparka', search);
  assert.equal(reply.handover, 'Czy mamy koparkę?');
  assert.deepEqual(client.requests.map(({ tools }) => tools.map(({ name }) => name)), [[SEARCH_TOOL, HANDOVER_TOOL], [HANDOVER_TOOL]]);
});
