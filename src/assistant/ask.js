import { PASSAGES } from '../documents/index.js';
import { readReply, readSearch } from './reply.js';
import { FIRST_TRY, LAST_TRY, requestFor } from './request.js';

const FALLBACK_BETA = 'server-side-fallback-2026-07-01';

/** When a safety filter stops the model by mistake, the API repeats the question on another one by itself and bills that too. */
const send = (client, request) => client.beta.messages.create({ ...request, betas: [FALLBACK_BETA], fallbacks: 'default' });

const together = (some, others) => PASSAGES.filter((passage) => some.includes(passage) || others.includes(passage));

/**
 * Answers one question. `search` is an async function that finds passages for a text. The model is asked once, or twice when
 * it asks for another search: the second time from the beginning, with everything found so far.
 */
export const ask = async (client, question, search) => {
  const found = await search(question);
  const first = await send(client, requestFor(question, found, FIRST_TRY));
  const missing = readSearch(first);
  if (!missing) return { reply: readReply(first, found), passages: found, attempt: FIRST_TRY, usages: [first.usage] };

  const passages = together(found, await search(missing));
  const last = await send(client, requestFor(question, passages, LAST_TRY));
  return { reply: readReply(last, passages), passages, attempt: LAST_TRY, usages: [first.usage, last.usage] };
};
