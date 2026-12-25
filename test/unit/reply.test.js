import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readReply, UnusableReplyError } from '../../src/assistant/reply.js';

const citation = (document, start, end = start + 1) => ({ document_index: document, start_block_index: start, end_block_index: end });
const text = (words, ...citations) => ({ type: 'text', text: words, citations: citations.length ? citations : null });
const handover = (input) => ({ type: 'tool_use', name: 'przekaz_czlowiekowi', input });
const message = (content, stopReason = 'end_turn') => ({ content: [{ type: 'thinking', thinking: '' }, ...content], stop_reason: stopReason });

test('an answer keeps the paragraphs of every piece, each once', () => {
  const reply = readReply(message([text('Nie, '), text('60 zł', citation(0, 3), citation(1, 1, 3), citation(0, 3))]), 'lada');
  assert.deepEqual(reply, {
    outcome: 'answered',
    parts: [
      { text: 'Nie, ', sources: [] },
      { text: '60 zł', sources: [{ document: 'regulamin', paragraph: 3 }, { document: 'cennik-2026', paragraph: 1 }, { document: 'cennik-2026', paragraph: 2 }] },
    ],
    handover: null,
  });
});

test('words that ran together where a quotation begins are parted, and nothing else is', () => {
  const textOf = (...pieces) => readReply(message(pieces.map((piece) => text(piece, citation(0, 3)))), 'lada').parts.map((part) => part.text).join('');
  assert.equal(textOf('Wyślij wezwanie, bo', 'po 7 dniach'), 'Wyślij wezwanie, bo po 7 dniach');
  assert.equal(textOf('dopłata', ' ósma', ', czyli ', '60 zł', '.'), 'dopłata ósma, czyli 60 zł.');
});

test('a text without a source is not called an answer', () => {
  assert.equal(readReply(message([text('Kosztuje 400 zł.')]), 'lada').outcome, 'noSource');
});

test('a handover without a word of text is a reply', () => {
  const reply = readReply(message([handover({ pytanie: ' Ile kosztuje minikoparka? ' })], 'tool_use'), 'lada');
  assert.deepEqual(reply, { outcome: 'handedOver', parts: [], handover: 'Ile kosztuje minikoparka?' });
});

test('the number of a document counts within what the role can read', () => {
  const source = (role) => readReply(message([text('x', citation(2, 0))]), role).parts[0].sources[0].document;
  assert.equal(source('lada'), 'cennik-2025');
  assert.equal(source('klient'), 'dostawa');
});

test('a mixed reply keeps apart what has a source and what has none', () => {
  const { parts } = readReply(message([text('Minikoparki nie ma w cenniku', citation(1, 0)), text(', ale zwykle kosztuje 400 zł.')]), 'lada');
  assert.deepEqual(parts.map(({ sources }) => sources.length), [1, 0]);
});

test('an answer of the model that took over is read like any other', () => {
  const takeover = { type: 'fallback', from: { model: 'a' }, to: { model: 'b' } };
  assert.equal(readReply(message([takeover, text('60 zł', citation(0, 3))]), 'lada').parts[0].text, '60 zł');
});

test('what cannot be shown is refused', () => {
  const unusable = [
    message([text('60 zł', citation(0, 3))], 'max_tokens'),
    message([], 'refusal'),
    message([]),
    message([text('60 zł', citation(99, 0))]),
    message([text('60 zł', citation(0, 99))]),
    message([text('60 zł', citation(0, 2, 2))]),
    message([handover({})], 'tool_use'),
  ];
  for (const reply of unusable) assert.throws(() => readReply(reply, 'lada'), UnusableReplyError);
});
