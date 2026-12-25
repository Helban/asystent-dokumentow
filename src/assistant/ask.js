import { PASSAGES } from '../documents/index.js';
import { callWithoutKnownPart, countSourced, hasLostSource, readReply, readSearch } from './reply.js';
import { FIRST_TRY, LAST_TRY, onDay, requestFor, requestForKnownPart } from './request.js';

const FALLBACK_BETA = 'server-side-fallback-2026-07-01';

/** When a safety filter stops the model by mistake, the API repeats the question on another one by itself and bills that too. */
const send = (client, request) => client.beta.messages.create({ ...request, betas: [FALLBACK_BETA], fallbacks: 'default' });

/** Asks again when a source got lost on the way, and keeps the better of the two. Returns all messages, the chosen one last. */
const sendWhole = async (client, request) => {
  const message = await send(client, request);
  if (!hasLostSource(message)) return [message];
  const again = await send(client, request);
  return hasLostSource(again) && countSourced(again) < countSourced(message) ? [again, message] : [message, again];
};

const together = (some, others) => PASSAGES.filter((passage) => some.includes(passage) || others.includes(passage));

/**
 * About one question in twelve that has half an answer comes back with the question about the rest alone. The page would then
 * say that nothing was found, so the known half is asked for. Returns the messages of the model, the last one complete.
 */
const withKnownPart = async (client, request, message) => {
  const call = callWithoutKnownPart(message);
  if (!call) return [message];
  const replies = await sendWhole(client, requestForKnownPart(request, message, call));
  const known = replies.at(-1);
  const isWhole = known.stop_reason === 'end_turn';
  return [message, ...replies.slice(0, -1), { ...known, content: [...known.content, call], stop_reason: isWhole ? message.stop_reason : known.stop_reason }];
};

/**
 * Answers one question. `search` is an async function that finds passages for a text. When the first passages do not do, the
 * model gets one more search and is asked from the beginning, with everything found so far.
 */
export const ask = async (client, question, search) => {
  const today = new Date();
  const found = await search(question);
  const first = await sendWhole(client, onDay(requestFor(question, found, FIRST_TRY), today));
  const missing = readSearch(first.at(-1));
  const passages = missing ? together(found, await search(missing)) : found;
  const attempt = missing ? LAST_TRY : FIRST_TRY;

  const request = onDay(requestFor(question, passages, attempt), today);
  const last = missing ? await sendWhole(client, request) : [];
  const known = await withKnownPart(client, request, [...first, ...last].at(-1));
  const usages = [...first, ...last, ...known.slice(1)].map(({ usage }) => usage);
  return { reply: readReply(known.at(-1), passages), passages, attempt, usages };
};
