import { PASSAGES } from '../documents/index.js';
import { callWithoutKnownPart, readReply, readSearch } from './reply.js';
import { FIRST_TRY, LAST_TRY, requestFor, requestForKnownPart } from './request.js';

const FALLBACK_BETA = 'server-side-fallback-2026-07-01';

/** When a safety filter stops the model by mistake, the API repeats the question on another one by itself and bills that too. */
const send = (client, request) => client.beta.messages.create({ ...request, betas: [FALLBACK_BETA], fallbacks: 'default' });

const together = (some, others) => PASSAGES.filter((passage) => some.includes(passage) || others.includes(passage));

/**
 * About one question in twelve that has half an answer comes back with the question about the rest alone. The page would then
 * say that nothing was found, so the known half is asked for. Returns the messages of the model, the last one complete.
 */
const withKnownPart = async (client, request, message) => {
  const call = callWithoutKnownPart(message);
  if (!call) return [message];
  const known = await send(client, requestForKnownPart(request, message, call));
  const isWhole = known.stop_reason === 'end_turn';
  return [message, { ...known, content: [...known.content, call], stop_reason: isWhole ? message.stop_reason : known.stop_reason }];
};

/**
 * Answers one question. `search` is an async function that finds passages for a text. When the first passages do not do, the
 * model gets one more search and is asked from the beginning, with everything found so far. At most three requests in all.
 */
export const ask = async (client, question, search) => {
  const found = await search(question);
  const first = await send(client, requestFor(question, found, FIRST_TRY));
  const missing = readSearch(first);
  const passages = missing ? together(found, await search(missing)) : found;
  const attempt = missing ? LAST_TRY : FIRST_TRY;

  const request = requestFor(question, passages, attempt);
  const messages = await withKnownPart(client, request, missing ? await send(client, request) : first);
  const usages = [...(missing ? [first] : []), ...messages].map(({ usage }) => usage);
  return { reply: readReply(messages.at(-1), passages), passages, attempt, usages };
};
