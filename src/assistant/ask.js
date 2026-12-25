import { readReply } from './reply.js';
import { requestFor } from './request.js';

const FALLBACK_BETA = 'server-side-fallback-2026-07-01';

/**
 * Asks one question about the passages found for it. When a safety filter stops the model by mistake, the API repeats the
 * question on another one by itself, and that attempt is billed too.
 */
export const ask = async (client, question, passages) => {
  const message = await client.beta.messages.create({ ...requestFor(question, passages), betas: [FALLBACK_BETA], fallbacks: 'default' });
  return { reply: readReply(message, passages), usage: message.usage };
};
