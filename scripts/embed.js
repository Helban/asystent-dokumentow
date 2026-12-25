import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { findPassages } from '../src/search/find-passages.js';
import { EMBEDDING_MODEL } from '../src/search/model.js';
import { twice } from '../src/search/twice.js';

const run = promisify(execFile);
const BATCH = 50;

/** Turns texts into vectors on the developer's own Cloudflare login. The Worker does the same through its AI binding. */
export const embed = async (texts) => {
  const batches = Array.from({ length: Math.ceil(texts.length / BATCH) }, (_, index) => texts.slice(index * BATCH, (index + 1) * BATCH));
  const replies = await Promise.all(batches.map(async (text) => {
    const { stdout } = await twice(() => run('npx', ['cf', 'ai', 'run', EMBEDDING_MODEL, '--quiet', '--body', JSON.stringify({ text })], { maxBuffer: 64 * 1024 * 1024 }))
      // The error of a failed command repeats the command, here all the texts.
      .catch(({ stderr }) => { throw new Error(`the embedding model gave no answer: ${stderr}`); });
    const reply = JSON.parse(stdout);
    return (reply.result ?? reply).data;
  }));
  return replies.flat();
};

/** The search of the Worker, for scripts. */
export const search = async (text) => findPassages(text, (await embed([text]))[0]);
