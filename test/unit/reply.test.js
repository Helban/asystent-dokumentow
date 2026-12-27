import assert from 'node:assert/strict';
import { test } from 'node:test';
import { passageCalled } from '../../scripts/digests.js';
import { readReply, UnusableReplyError } from '../../src/assistant/reply.js';
import { FIRST_TRY, requestFor } from '../../src/assistant/request.js';
import { EDITIONS } from '../../src/editions/index.js';

const { pl: POLISH } = EDITIONS;

// Two documents, and of the second one only paragraphs from its middle.
const PASSAGES = ['regulamin/3', 'cennik-2026/2', 'cennik-2026/7'].map((name) => passageCalled(POLISH, name));

const citation = (document, start, end = start + 1) => ({ document_index: document, start_block_index: start, end_block_index: end });
const text = (words, ...citations) => ({ type: 'text', text: words, citations: citations.length ? citations : null });
const handover = (input) => ({ type: 'tool_use', name: POLISH.wording.handoverTool.name, input });
const message = (content, stopReason = 'end_turn') => ({ content: [{ type: 'thinking', thinking: '' }, ...content], stop_reason: stopReason });
const read = (...given) => readReply(POLISH, message(...given), PASSAGES);

test('a source is the paragraph of the whole document, not its place among the found ones', () => {
  const { outcome, parts } = read([text('Nie, '), text('60 zł', citation(0, 0), citation(1, 0, 2), citation(0, 0))]);
  assert.equal(outcome, 'answered');
  assert.deepEqual(parts, [
    { text: 'Nie, ', sources: [] },
    { text: '60 zł', sources: [{ document: 'regulamin', paragraph: 3 }, { document: 'cennik-2026', paragraph: 2 }, { document: 'cennik-2026', paragraph: 7 }] },
  ]);
});

test('the places in a request are the ones a reply is read by', () => {
  const { content } = requestFor(POLISH, 'x', PASSAGES, FIRST_TRY).messages[0];
  assert.deepEqual(content.slice(0, -1).map(({ title, source }) => [title, source.content.length]), [['Regulamin wypożyczalni', 1], ['Cennik wynajmu 2026', 2]]);
  assert.equal(content.at(-1).text, 'Pytanie:\nx');
});

test('words that ran together where a quotation begins are parted, asterisks go, and nothing else changes', () => {
  const textOf = (...pieces) => read(pieces.map((piece) => text(piece, citation(0, 0)))).parts.map((part) => part.text).join('');
  assert.equal(textOf('Wyślij wezwanie, bo', 'po 7 dniach'), 'Wyślij wezwanie, bo po 7 dniach');
  assert.equal(textOf('Poleć pompę.', 'Zalaną piwnicę', ' opróżnia w 20', ' minut'), 'Poleć pompę. Zalaną piwnicę opróżnia w 20 minut');
  assert.equal(textOf('Zacznij o 6:45.', 'To przed otwarciem, o 7', '.', '00'), 'Zacznij o 6:45. To przed otwarciem, o 7.00');
  assert.equal(textOf('Powyżej 15%.', 'Lada do 5%.'), 'Powyżej 15%. Lada do 5%.');
  assert.equal(textOf('The guide says:', '"Do not email.', '"'), 'The guide says: "Do not email."');
  assert.equal(textOf('**Zapłaci 65 zł**', ', razem'), 'Zapłaci 65 zł, razem');
  assert.equal(textOf('dopłata', ' ósma', ', czyli ', '60 zł', '.'), 'dopłata ósma, czyli 60 zł.');
});

test('a text without a source is not called an answer', () => {
  assert.equal(read([text('Kosztuje 400 zł.')]).outcome, 'noSource');
});

test('a handover without a word of text is a reply', () => {
  const reply = read([handover({ pytanie: ' Ile kosztuje minikoparka? ' })], 'tool_use');
  assert.deepEqual(reply, { outcome: 'handedOver', parts: [], handover: 'Ile kosztuje minikoparka?' });
});

test('a part of the answer is told from what is only near the matter, by what the model says is missing', () => {
  const outcomeWhen = (brakuje, ...sources) => read([text('Doba kosztuje 130 zł.', ...sources), handover({ brakuje, pytanie: 'Ile waży?' })], 'tool_use').outcome;
  assert.equal(outcomeWhen('czesci_odpowiedzi', citation(1, 0)), 'partlyAnswered');
  assert.equal(outcomeWhen('calej_odpowiedzi', citation(1, 0)), 'handedOver');
  assert.equal(outcomeWhen('czesci_odpowiedzi'), 'handedOver');
});

test('a mixed reply keeps apart what has a source and what has none', () => {
  const { parts } = read([text('Minikoparki nie ma w cenniku', citation(1, 0)), text(', ale zwykle kosztuje 400 zł.')]);
  assert.deepEqual(parts.map(({ sources }) => sources.length), [1, 0]);
});

test('an answer of the model that took over is read like any other', () => {
  const takeover = { type: 'fallback', from: { model: 'a' }, to: { model: 'b' } };
  assert.equal(read([takeover, text('60 zł', citation(0, 0))]).parts[0].text, '60 zł');
});

test('what cannot be shown is refused', () => {
  const unusable = [
    [[text('60 zł', citation(0, 0))], 'max_tokens'],
    [[], 'refusal'],
    [[]],
    [[text('60 zł', citation(2, 0))]],
    [[text('60 zł', citation(0, 1))]],
    [[text('60 zł', citation(0, 0, 0))]],
    [[handover({})], 'tool_use'],
  ];
  for (const given of unusable) assert.throws(() => read(...given), UnusableReplyError);
});
