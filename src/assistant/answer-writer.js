import Anthropic from '@anthropic-ai/sdk';
import { DurableObject } from 'cloudflare:workers';
import { findPassages } from '../search/find-passages.js';
import { EMBEDDING_MODEL } from '../search/model.js';
import { ask } from './ask.js';
import { UnusableReplyError } from './reply.js';

const logFailure = (step, error) => console.error(JSON.stringify({ message: `${step} failed`, error: `${error.name} ${error.status ?? ''}`.trim() }));

/**
 * Answers one question and is never used again. It stores nothing. The work is done here and not in the Worker, because
 * the Claude library and the search together take more than the ten milliseconds of CPU time that the free plan gives to a
 * request.
 */
export class AnswerWriter extends DurableObject {
  /** Returns the reply, or null when there is nothing to show. */
  async answer(question) {
    const vector = await this.#meaningOf(question);
    return vector && this.#ask(question, findPassages(question, vector));
  }

  async #meaningOf(question) {
    try {
      const { data } = await this.env.AI.run(EMBEDDING_MODEL, { text: [question] });
      return data[0];
    } catch (error) {
      // The binding has no error class of its own to tell an outage by.
      logFailure('search', error);
      return null;
    }
  }

  async #ask(question, passages) {
    const client = new Anthropic({
      apiKey: this.env.ANTHROPIC_API_KEY,
      baseURL: this.env.ANTHROPIC_URL,
      timeout: this.env.TIMEOUTS_MS.model,
      // One request for one use of the daily limit: the library must not send it again on its own.
      maxRetries: 0,
    });
    try {
      const { reply } = await ask(client, question, passages);
      return reply;
    } catch (error) {
      if (!(error instanceof Anthropic.APIError || error instanceof UnusableReplyError)) throw error;
      logFailure('question', error);
      return null;
    }
  }
}
