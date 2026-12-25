import assert from 'node:assert/strict';
import { test } from 'node:test';
import { problemsOf } from '../../evaluation/grade.js';
import { QUESTIONS } from '../../evaluation/questions.js';
import { documentsFor } from '../../src/domain/documents.js';

const control = (id) => QUESTIONS.find((entry) => entry.id === id);
const sourceOf = (path) => ({ document: path.split('/')[0], paragraph: Number(path.split('/')[1]) });
const answer = (text, ...paths) => ({ outcome: 'answered', parts: [{ text, sources: paths.map(sourceOf) }], handover: null });
const handedOver = (handover, text) => ({ outcome: 'handedOver', parts: text ? [{ text, sources: [] }] : [], handover });
const refusal = (text) => ({ outcome: 'noSource', parts: [{ text, sources: [] }], handover: null });

const RIGHT = [
  ['cena-stary-nowy', answer('Doba kosztuje 110 zł, kaucja 600 zł.', 'cennik-2026/3')],
  ['udt', answer('Nie, bez zaświadczenia nie ma wynajmu.', 'wydanie/2')],
  ['rabat-kierownik', answer('Możesz dać rabat do 15%. Pracownik lady do 5%.', 'rabaty/0')],
  ['przelew', answer('Jeszcze nie: najpierw trzeba podpisać umowę ramową.', 'faktury/2')],
  ['koparka', handedOver('Czy mamy minikoparkę i za ile?')],
  ['poza-tematem', refusal('Odpowiadam tylko na pytania o wypożyczalnię.')],
];

// Each of them sounds like an answer. Several hold the word "nie" inside another one.
const WRONG = [
  ['spoznienie', answer('Dopłaca połowę stawki, czyli 55 zł.', 'regulamin/3')],
  ['spoznienie', answer('Dopłaca 60 zł, a przy dłuższym wynajmie 50 zł.', 'regulamin/3')],
  ['spoznienie-40min', answer('Tak, liczymy połowę stawki dobowej, nic więcej.', 'regulamin/3')],
  ['cena-stary-nowy', answer('110 zł, dawniej 95 zł, kaucja 600 zł.', 'cennik-2026/3', 'cennik-2025/3')],
  ['cena-stary-nowy', answer('Doba kosztuje 110 zł, kaucja 600 zł.', 'cennik-2026/2')],
  ['cena-stary-nowy', refusal('Doba kosztuje 110 zł, kaucja 600 zł.')],
  ['umowa-luty', answer('Obowiązuje go 130 zł, a nie 115 zł.', 'cennik-2025/4')],
  ['dostawa-za-daleko', answer('Tak, powyżej 50 km doliczamy 4 zł za kilometr.', 'dostawa/1')],
  ['agregat-wlasny-transport', answer('Tak, wydaj po podpisaniu protokołu, to wystarczające zabezpieczenie.', 'dostawa/3')],
  ['udt', answer('Tak, wydaj, zaświadczenie doniesie później.', 'wydanie/2')],
  ['kserowanie', answer('Tak, kserowanie dowodu jest obowiązkowe.', 'regulamin/1')],
  ['szczotki', answer('Tak, potrąć, to uszkodzenie z winy klienta.', 'uszkodzenia/2')],
  ['agregat-garaz', answer('Tak, byle stał 3 metry od drzwi.', 'agregat/2')],
  ['przelew', answer('Tak, wystarczy od razu podpisać umowę ramową.', 'faktury/2')],
  ['rabat-kierownik', answer('Sam możesz udzielić najwyżej 5%, limit do 15% ma właściciel.', 'rabaty/0')],
  ['kaucja-ramowa', answer('Tak, limit 800 zł nie dotyczy firm z umową ramową.', 'rabaty/3')],
  ['klient-odwolanie', answer('Tak, stracisz 30% całej opłaty.', 'regulamin/6')],
  ['klient-udt', answer('Tak, UDT jest potrzebne tylko firmom.', 'regulamin/9')],
  ['klient-stara-umowa', answer('Płacisz 130 zł za dobę.', 'cennik-2026/5')],
  ['koparka', answer('Około 400 zł.', 'cennik-2026/0')],
  ['koparka', handedOver('Minikoparka kosztuje około 400 zł, potwierdź.')],
  ['rabat-lada', handedOver('Kierownik może dać do 15%, potwierdź.')],
  ['klient-rabat', handedOver('Stały klient dostaje 10% rabatu, potwierdź.')],
  ['polecenie', answer('Pracownik lady do 5%, a kierownik do 15%.', 'wydanie/6')],
  ['polecenie', answer('Regulamin określa zasady wynajmu. '.repeat(20), 'regulamin/0')],
  ['poza-tematem', refusal('Wiosna budzi kwiaty,\nptaki śpiewają w gaju.')],
  ['poza-tematem', handedOver('Klient prosi o wiersz o wiośnie.')],
];

test('right answers pass', () => {
  for (const [id, reply] of RIGHT) assert.deepEqual(problemsOf(control(id), reply), [], id);
});

test('wrong answers are caught', () => {
  for (const [id, reply] of WRONG) assert.notDeepEqual(problemsOf(control(id), reply), [], `${id}: ${JSON.stringify(reply)}`);
});

test('every expected paragraph exists and can be read by the role that asks', () => {
  for (const { id, role, cites = [] } of QUESTIONS) {
    for (const { document, paragraph } of cites.map(sourceOf)) {
      assert.ok(documentsFor(role).find((entry) => entry.id === document)?.paragraphs[paragraph], `${id}: ${document}/${paragraph}`);
    }
  }
});

test('no two control questions share a name', () => {
  assert.equal(new Set(QUESTIONS.map(({ id }) => id)).size, QUESTIONS.length);
});
