// Checks a deployed version: node scripts/check-live.js <address> [question ...]
// Every question given is asked live and costs about one cent. On the address of `--mode check` the test key of Turnstile lets a
// program through. The public address wants the key of our own check, in the variable CHECK_KEY.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { SAMPLE_QUESTIONS } from '../src/domain/sample-questions.js';

const ROLLOUT_LIMIT_MS = 120_000;
const ROLLOUT_POLL_MS = 2000;
const GOOD_ROUNDS_IN_A_ROW = 3;

const [address, ...questions] = process.argv.slice(2);
if (!address) throw new Error('Give the address to check');
const { origin } = new URL(address);

const publicDirectory = new URL('../public/', import.meta.url);
const files = readdirSync(publicDirectory, { recursive: true }).filter((file) => /\.(html|js|css|woff2|svg|png|xml)$|^robots\.txt$/.test(file));
const isServedAsHere = async (file) => {
  const reply = await fetch(`${origin}/${file.replace(/^index\.html$/, '')}`);
  return Buffer.from(await reply.arrayBuffer()).equals(readFileSync(new URL(file, publicDirectory)));
};

// Right after a deploy the old and the new version answer in turns, so one good round proves nothing.
const deadline = Date.now() + ROLLOUT_LIMIT_MS;
for (let goodRounds = 0; goodRounds < GOOD_ROUNDS_IN_A_ROW;) {
  const matches = await Promise.all(files.map(isServedAsHere));
  goodRounds = matches.every(Boolean) ? goodRounds + 1 : 0;
  assert.ok(goodRounds > 0 || Date.now() < deadline, `not as in public/: ${files.filter((_, index) => !matches[index]).join(', ')}`);
  if (goodRounds < GOOD_ROUNDS_IN_A_ROW) await sleep(ROLLOUT_POLL_MS);
}
console.log(`${files.length} files are the ones in public/`);

const plain = await fetch(origin.replace('https:', 'http:'), { redirect: 'manual' });
assert.equal(plain.status, 308);
console.log('http goes to https');

const { CHECK_KEY } = process.env;
const PASS = CHECK_KEY ? { headers: { 'X-Check-Key': CHECK_KEY } } : { token: 'XXXX.DUMMY.TOKEN.XXXX' };

const ask = async (question, { token, headers } = {}) => {
  const startedAt = performance.now();
  const reply = await fetch(`${origin}/api/questions`, { method: 'POST', headers: { Origin: origin, ...headers }, body: JSON.stringify({ question, token }) });
  return { status: reply.status, answer: await reply.json(), ms: Math.round(performance.now() - startedAt) };
};

const stored = await Promise.all(SAMPLE_QUESTIONS.map((question) => ask(question)));
assert.deepEqual(stored.map(({ status, answer }) => [status, answer.origin]), SAMPLE_QUESTIONS.map(() => [200, 'stored']));
console.log(`${stored.length} offered questions have their stored answers`);

assert.deepEqual((await ask('Pytanie bez sprawdzenia?')).answer, { error: 'notVerified' });
console.log('nobody unchecked gets a live answer');

for (const question of questions) {
  const { status, answer, ms } = await ask(question, PASS);
  assert.equal(status, 200, JSON.stringify(answer));
  const sources = new Set(answer.parts.flatMap((part) => part.sources.map(({ document, paragraph }) => `${document}/${paragraph}`)));
  console.log(`${ms} ms | ${question} | ${answer.outcome} | ${answer.parts.map(({ text }) => text).join('')} ${answer.handover ?? ''} | ${[...sources].join(', ')}`);
}
