import Anthropic from '@anthropic-ai/sdk';
import { DurableObject } from 'cloudflare:workers';
import { ask } from './ask.js';
import { UnusableReplyError } from './reply.js';

const logFailure = (error) => console.error(JSON.stringify({ message: 'question failed', error: `${error.name} ${error.status ?? ''}`.trim() }));

/**
 * Answers one question and is never used again. It stores nothing. The work is done here and not in the Worker, because
 * the Claude library alone can take more than the ten milliseconds of CPU time that the free plan gives to a request.
 */
export class AnswerWriter extends DurableObject {
  /** Returns the reply, or null when there is nothing to show. */
  async answer(question) {
    const client = new Anthropic({
      apiKey: this.env.ANTHROPIC_API_KEY,
      baseURL: this.env.ANTHROPIC_URL,
      timeout: this.env.TIMEOUTS_MS.model,
      // One request for one use of the daily limit: the library must not send it again on its own.
      maxRetries: 0,
    });
    try {
      const { reply } = await ask(client, question);
      return reply;
    } catch (error) {
      if (!(error instanceof Anthropic.APIError || error instanceof UnusableReplyError)) throw error;
      logFailure(error);
      return null;
    }
  }
}
