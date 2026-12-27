// Usage: ANTHROPIC_API_KEY=... node scripts/evaluate.js <pl|en> [repeats] [question id]   (needs `npx cf auth login` once)
// Asks the control questions, prints every reply that fails and writes all of them to evaluation/last-run.jsonl.
import { writeFileSync } from 'node:fs';
import Anthropic from '@anthropic-ai/sdk';
import { problemsOf } from '../evaluation/grade.js';
import { QUESTIONS } from '../evaluation/questions.js';
import { ask } from '../src/assistant/ask.js';
import { UnusableReplyError } from '../src/assistant/reply.js';
import { nameOf } from './digests.js';
import { editionCalled } from './edition.js';
import { searchIn } from './embed.js';

const PARALLEL = 8;
// USD per million tokens of the model in src/assistant/request.js.
const PRICES = { input: 2, cacheWrite: 2.5, cacheRead: 0.1, output: 10 };

const [language, repeats = '1', onlyQuestion] = process.argv.slice(2);
const edition = editionCalled(language);
if (!/^[1-9]\d*$/.test(repeats)) throw new Error(`the number of repeats comes first, not ${repeats}`);
const questions = QUESTIONS[language].filter(({ id }) => !onlyQuestion || id === onlyQuestion);
if (!questions.length) throw new Error(`no question called ${onlyQuestion}`);

const client = new Anthropic();

const costOf = (usage) => (
  usage.input_tokens * PRICES.input
  + usage.cache_creation_input_tokens * PRICES.cacheWrite
  + usage.cache_read_input_tokens * PRICES.cacheRead
  + usage.output_tokens * PRICES.output
) / 1e6;

const notFound = ({ needs = [] }, passages) => needs
  .filter((name) => !passages.some((passage) => nameOf(passage) === name))
  .map((name) => `the search did not find ${name}`);

const askOnce = async (control) => {
  const startedAt = performance.now();
  const measured = () => ({ id: control.id, ms: Math.round(performance.now() - startedAt) });
  try {
    const { reply, passages, usages } = await ask(client, edition, control.ask, searchIn(edition));
    const cost = usages.reduce((sum, usage) => sum + costOf(usage), 0);
    return { ...measured(), problems: [...notFound(control, passages), ...problemsOf(control, reply)], reply, searches: usages.length, cost };
  } catch (error) {
    if (!(error instanceof UnusableReplyError)) throw error;
    return { ...measured(), problems: [error.message], reply: null, searches: 0, cost: 0 };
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
console.log(`${records.length - failed.length} of ${records.length} pass, ${records.filter(({ searches }) => searches === 2).length} searched twice, ${records.reduce((sum, { cost }) => sum + cost, 0).toFixed(3)} USD, median ${times[Math.floor(times.length / 2)]} ms, slowest ${times.at(-1)} ms`);
process.exitCode = failed.length ? 1 : 0;
