// Usage: ANTHROPIC_API_KEY=... node scripts/evaluate.js [repeats] [question id]   (needs `npx cf auth login` once)
// Asks the control questions, prints every reply that fails and writes all of them to evaluation/last-run.jsonl.
import { writeFileSync } from 'node:fs';
import Anthropic from '@anthropic-ai/sdk';
import { problemsOf } from '../evaluation/grade.js';
import { QUESTIONS } from '../evaluation/questions.js';
import { ask } from '../src/assistant/ask.js';
import { UnusableReplyError } from '../src/assistant/reply.js';
import { findPassages } from '../src/search/find-passages.js';
import { nameOf } from './digests.js';
import { embed } from './embed.js';

const PARALLEL = 8;
// USD per million tokens of the model in src/assistant/request.js.
const PRICES = { input: 2, cacheWrite: 2.5, cacheRead: 0.1, output: 10 };

const [repeats = '1', onlyQuestion] = process.argv.slice(2);
if (!/^[1-9]\d*$/.test(repeats)) throw new Error(`the number of repeats comes first, not ${repeats}`);
const questions = QUESTIONS.filter(({ id }) => !onlyQuestion || id === onlyQuestion);
if (!questions.length) throw new Error(`no question called ${onlyQuestion}`);

const client = new Anthropic();

const costOf = (usage) => (
  usage.input_tokens * PRICES.input
  + usage.cache_creation_input_tokens * PRICES.cacheWrite
  + usage.cache_read_input_tokens * PRICES.cacheRead
  + usage.output_tokens * PRICES.output
) / 1e6;

const vectors = await embed(questions.map((control) => control.ask));
const passagesFor = new Map(questions.map((control, index) => [control.id, findPassages(control.ask, vectors[index])]));

const notFound = ({ id, needs = [] }) => needs
  .filter((name) => !passagesFor.get(id).some((passage) => nameOf(passage) === name))
  .map((name) => `the search did not find ${name}`);

const askOnce = async (control) => {
  const startedAt = performance.now();
  try {
    const { reply, usage } = await ask(client, control.ask, passagesFor.get(control.id));
    return { id: control.id, problems: [...notFound(control), ...problemsOf(control, reply)], reply, cost: costOf(usage), ms: Math.round(performance.now() - startedAt) };
  } catch (error) {
    if (!(error instanceof UnusableReplyError)) throw error;
    return { id: control.id, problems: [error.message], reply: null, cost: 0, ms: Math.round(performance.now() - startedAt) };
  }
};

const queue = Array.from({ length: Number.parseInt(repeats, 10) }, () => questions).flat();
const records = [];
await Promise.all(Array.from({ length: PARALLEL }, async () => {
  while (queue.length) records.push(await askOnce(queue.shift()));
}));

writeFileSync(new URL('../evaluation/last-run.jsonl', import.meta.url), records.map((record) => `${JSON.stringify(record)}\n`).join(''));
const failed = records.filter(({ problems }) => problems.length);
for (const { id, problems, reply } of failed) console.log(`${id}: ${problems.join('; ')} | ${reply?.parts.map(({ text }) => text).join('')}`);
const times = records.map(({ ms }) => ms).toSorted((a, b) => a - b);
console.log(`${records.length - failed.length} of ${records.length} pass, ${records.reduce((sum, { cost }) => sum + cost, 0).toFixed(3)} USD, median ${times[Math.floor(times.length / 2)]} ms, slowest ${times.at(-1)} ms`);
process.exitCode = failed.length ? 1 : 0;
