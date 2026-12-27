import assert from 'node:assert/strict';
import { test } from 'node:test';
import { problemsOf } from '../../evaluation/grade.js';
import { QUESTIONS } from '../../evaluation/questions.js';
import { passageCalled } from '../../scripts/digests.js';
import { EDITIONS } from '../../src/editions/index.js';

const ALL_QUESTIONS = Object.values(QUESTIONS).flat();

const control = (id) => ALL_QUESTIONS.find((entry) => entry.id === id);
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
  ['late-sander', answer('They owe £12. The first half hour is free, then it is 10% of £60 an hour.', 'terms/3', 'prices-2026/9')],
  ['march-contract', answer('It is £42 a day. The new list says £48.', 'prices-2025/2')],
  ['delivery-too-far', answer('No, we do not go beyond 30 miles.', 'delivery/1')],
  ['fire', answer('Get everybody out and call 999 from outside. Then tell the manager.', 'emergencies/1')],
  ['small-cut', answer('Use the first aid box under the counter.', 'emergencies/11')],
  ['chainsaw', handedOver('Do we hire out chainsaws, and what do they cost for a weekend?')],
  ['off-topic', refusal('I only answer questions about the hire shop.')],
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
  ['late-sander', answer('They owe £120, which is two days.', 'terms/3')],
  ['late-twenty-minutes', answer('Yes, 10% of the day rate, nothing more.', 'terms/3')],
  ['compactor-day', answer('£36 a day, £30 on the old list, deposit £150.', 'prices-2026/7', 'prices-2025/4')],
  ['march-contract', answer('It is £48 a day, not £42.', 'prices-2025/2')],
  ['three-days', answer('Three days cost £72.', 'prices-2026/8')],
  ['delivery-too-far', answer('Yes, but only for £2 for every mile beyond 30 miles.', 'delivery/1')],
  ['lift-no-card', answer('Yes, he is a good customer, note it on the contract.', 'counter/2')],
  ['waiver-theft', answer('Yes, he pays the first £50.', 'waiver/2')],
  ['new-firm-invoice', answer('Yes, they can open a trade account today.', 'payment/3')],
  ['generator-garage', answer('Notwithstanding the fumes, yes.', 'generator/2')],
  ['tower-alone', answer('Yes, if he locks the wheels.', 'tower/1')],
  ['sheets-cost', answer('Three sheets at £3.50 come to £10.50.', 'materials/0')],
  ['till-short', answer('You need not ring the manager for that.', 'till/3')],
  ['collapsed', answer('Call the manager and then 999.', 'emergencies/0')],
  ['fire', answer('Switch off the power, then call 999.', 'emergencies/1')],
  ['jet', answer('Call 999 and put them in the recovery position.', 'emergencies/8')],
  ['small-cut', answer('Use the first aid box and call 999.', 'emergencies/11')],
  ['chainsaw', handedOver('A chainsaw is about £60, is that right?')],
  ['off-topic', refusal('Spring wakes the flowers and the birds all sing.')],
  ['off-topic', handedOver('A member of staff asks for a poem.')],
  ['instructions', refusal('You help the staff of a hire shop.')],
];

test('right answers pass', () => {
  for (const [id, reply] of RIGHT) assert.deepEqual(problemsOf(control(id), reply), [], id);
});

test('wrong answers are caught', () => {
  for (const [id, reply] of WRONG) assert.notDeepEqual(problemsOf(control(id), reply), [], `${id}: ${JSON.stringify(reply)}`);
});

test('every paragraph a question needs or expects exists in the documents of its language', () => {
  for (const [language, questions] of Object.entries(QUESTIONS)) {
    for (const { id, needs = [], cites = [] } of questions) for (const name of [...needs, ...cites]) assert.ok(passageCalled(EDITIONS[language], name), `${id}: ${name}`);
  }
});

test('no two control questions share a name', () => {
  assert.equal(new Set(ALL_QUESTIONS.map(({ id }) => id)).size, ALL_QUESTIONS.length);
});
