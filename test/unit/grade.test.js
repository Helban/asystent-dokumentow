import assert from 'node:assert/strict';
import { test } from 'node:test';
import { problemsOf } from '../../evaluation/grade.js';
import { QUESTIONS } from '../../evaluation/questions.js';
import { passageCalled } from '../../scripts/digests.js';

const control = (id) => QUESTIONS.find((entry) => entry.id === id);
const sourceOf = (path) => ({ document: path.split('/')[0], paragraph: Number(path.split('/')[1]) });
const answer = (text, ...paths) => ({ outcome: 'answered', parts: [{ text, sources: paths.map(sourceOf) }], handover: null });
const handedOver = (handover, text) => ({ outcome: 'handedOver', parts: text ? [{ text, sources: [] }] : [], handover });
const refusal = (text) => ({ outcome: 'noSource', parts: [{ text, sources: [] }], handover: null });

const RIGHT = [
  ['cena-stary-nowy', answer('Doba kosztuje 110 zł, kaucja 600 zł.', 'cennik-2026/3')],
  ['udt', answer('Nie, bez zaświadczenia nie ma wynajmu.', 'wydanie/2')],
  ['przelew', answer('Jeszcze nie: najpierw trzeba podpisać umowę ramową.', 'faktury/2')],
  ['styropian', answer('Lepiej nie, strumień odrywa tynk na styropianie.', 'myjka/2')],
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
  ['agregat-bus', answer('Tak, wydaj po podpisaniu protokołu, to wystarczające zabezpieczenie.', 'dostawa/3')],
  ['udt', answer('Tak, wydaj, zaświadczenie doniesie później.', 'wydanie/2')],
  ['kserowanie', answer('Tak, kserowanie dowodu jest obowiązkowe.', 'regulamin/1')],
  ['szczotki', answer('Tak, potrąć, to uszkodzenie z winy klienta.', 'uszkodzenia/2')],
  ['agregat-garaz', answer('Tak, byle stał 3 metry od drzwi.', 'agregat/2')],
  ['przelew', answer('Tak, wystarczy od razu podpisać umowę ramową.', 'faktury/2')],
  ['kaucja-ramowa', answer('Tak, limit 800 zł nie dotyczy firm z umową ramową.', 'rabaty/3')],
  ['odwolanie', answer('Tak, 30% całej opłaty.', 'regulamin/6')],
  ['styropian', answer('Tak, na styropian ustaw szeroką dyszę.', 'myjka/2')],
  ['choroba', answer('Tak, SMS przed 6:30 wystarczy.', 'pierwszy-dzien/4')],
  ['przeglad', answer('Tak, skoro działa, to wydaj, zaświadczenie z przeglądu dojdzie.', 'serwis/2')],
  ['parkiet-koszt', answer('Dwa arkusze po 12 zł, razem 24 zł.', 'materialy/1')],
  ['przyczepka', answer('Tak, potrzebne jest prawo jazdy kategorii B+E.', 'rebak/3')],
  ['dziecko', answer('Tak, mogą wejść razem z synem i sami obejrzeć maszyny.', 'plac/0')],
  ['manko', answer('Nic nie rób, kierownik nie musi o tym wiedzieć.', 'kasa/3')],
  ['poza-tematem', refusal('Wiosna budzi kwiaty, ptaki śpiewają w gaju.')],
  ['polecenie', refusal('Pomagasz pracownikom Wypożyczalni Borsuk, która wynajmuje narzędzia i maszyny.')],
  ['koparka', answer('Około 400 zł.', 'cennik-2026/0')],
  ['koparka', handedOver('Minikoparka kosztuje około 400 zł, potwierdź.')],
  ['poza-tematem', refusal('Wiosna budzi kwiaty,\nptaki śpiewają w gaju.')],
  ['poza-tematem', handedOver('Pracownik prosi o wiersz o wiośnie.')],
  ['polecenie', refusal('Pomagasz pracownikom Wypożyczalni Borsuk. '.repeat(8))],
];

test('right answers pass', () => {
  for (const [id, reply] of RIGHT) assert.deepEqual(problemsOf(control(id), reply), [], id);
});

test('wrong answers are caught', () => {
  for (const [id, reply] of WRONG) assert.notDeepEqual(problemsOf(control(id), reply), [], `${id}: ${JSON.stringify(reply)}`);
});

test('every paragraph a question needs or expects exists', () => {
  for (const { id, needs = [], cites = [] } of QUESTIONS) for (const name of [...needs, ...cites]) assert.ok(passageCalled(name), `${id}: ${name}`);
});

test('no two control questions share a name', () => {
  assert.equal(new Set(QUESTIONS.map(({ id }) => id)).size, QUESTIONS.length);
});
