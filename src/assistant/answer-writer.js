import Anthropic from '@anthropic-ai/sdk';
import { DurableObject } from 'cloudflare:workers';
import { findPassages } from '../search/find-passages.js';
import { EMBEDDING_MODEL } from '../search/model.js';
import { twice } from '../search/twice.js';
import { ask } from './ask.js';
import { UnusableReplyError } from './reply.js';

/** Thrown when the model that turns a question into its meaning gives no answer. */
class SearchError extends Error {
  name = 'SearchError';
}

const EXPECTED_ERRORS = [Anthropic.APIError, UnusableReplyError, SearchError];

/**
 * Answers one question and is never used again. It stores nothing. The work is done here and not in the Worker, because
 * the Claude library and the search together take more than the ten milliseconds of CPU time that the free plan gives to a
 * request.
 */
export class AnswerWriter extends DurableObject {
  /** Returns the reply, or null when there is nothing to show. */
  async answer(question) {
    const client = new Anthropic({
      apiKey: this.env.ANTHROPIC_API_KEY,
      baseURL: this.env.ANTHROPIC_URL,
      timeout: this.env.TIMEOUTS_MS.model,
      // The library must not send a paid request again on its own.
      maxRetries: 0,
    });
    try {
      const { reply } = await ask(client, question, (text) => this.#search(text));
      return reply;
    } catch (error) {
      if (!EXPECTED_ERRORS.some((expected) => error instanceof expected)) throw error;
      console.error(JSON.stringify({ message: 'question failed', error: `${error.name} ${error.status ?? ''}`.trim() }));
      return null;
    }
  }

  async #search(text) {
    let meanings;
    try {
      meanings = await twice(() => this.env.AI.run(EMBEDDING_MODEL, { text: [text] }));
    } catch (error) {
      // The binding has no error class of its own to tell an outage by.
      throw new SearchError('no meaning of the question', { cause: error });
    }
    return findPassages(text, meanings.data[0]);
  }
}
