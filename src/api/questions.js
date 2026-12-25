import { parseQuestion } from '../domain/question.js';
import { parseRole } from '../domain/roles.js';
import { storedAnswerFor } from '../domain/stored-answers.js';
import { visitorAddress } from '../limits/address.js';
import { isOwnCheck, requireHuman } from './human-check.js';
import { ApiError } from './responses.js';

const requireAllowance = async (env, address) => {
  const { success: isCalm } = await env.QUESTION_BURSTS.limit({ key: address });
  if (!isCalm) throw new ApiError(429, 'tooFast');
  const { questionsPerAddress: perAddress, questionsPerDay: perDay } = env.LIMITS;
  if (!await env.DAILY_USE.getByName('today').reserve('question', { address, perAddress, perDay })) throw new ApiError(429, 'dayUsedUp');
};

/** Checks what is free first and what costs last. A question with a stored answer costs nothing, so nobody is checked for it. */
export const answerQuestion = async ({ request, env }, { role: roleText, question: text, token }) => {
  const role = parseRole(roleText);
  if (!role) throw new ApiError(422, 'badRequest');
  const { question, problem } = parseQuestion(text);
  if (problem) throw new ApiError(422, problem);

  const stored = storedAnswerFor(role, question);
  if (stored) return { origin: 'stored', ...stored };

  if (!await isOwnCheck(request, env)) await requireHuman(env, { token, address: request.headers.get('CF-Connecting-IP') ?? undefined });
  await requireAllowance(env, visitorAddress(request));
  const reply = await env.WRITERS.get(env.WRITERS.newUniqueId()).answer({ role, question });
  if (!reply) throw new ApiError(503, 'unavailable');
  return { origin: 'live', ...reply };
};
