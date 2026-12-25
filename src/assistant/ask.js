import { readReply } from './reply.js';
import { requestFor } from './request.js';

const FALLBACK_BETA = 'server-side-fallback-2026-07-01';

/**
 * Asks one question. When a safety filter stops the model by mistake, the API repeats the question on another one by itself,
 * and that attempt is billed too.
 */
export const ask = async (client, { role, question }) => {
  const message = await client.beta.messages.create({ ...requestFor({ role, question }), betas: [FALLBACK_BETA], fallbacks: 'default' });
  return { reply: readReply(message, role), usage: message.usage };
};
