/** `code` is a key in ERRORS of texts.js. */
export class AskError extends Error {
  constructor(code) {
    super(code);
    this.name = 'AskError';
    this.code = code;
  }
}

const TIMEOUT_MS = 15_000;
// Two searches and up to six requests to the model, each of which the server gives up on by itself. Most answers take four seconds.
const QUESTION_TIMEOUT_MS = 60_000;

const send = async (path, options) => {
  let reply;
  try {
    reply = await fetch(path, { signal: AbortSignal.timeout(TIMEOUT_MS), ...options });
  } catch (error) {
    if (error.name === 'TimeoutError') throw new AskError('unavailable');
    // What fetch rejects with when there is no connection.
    if (error instanceof TypeError) throw new AskError('offline');
    throw error;
  }
  if (reply.ok) return reply.json();
  const isOurs = reply.headers.get('Content-Type')?.startsWith('application/json');
  throw new AskError(isOurs ? (await reply.json()).error : 'unavailable');
};

export const fetchLibrary = () => send('/api/library');

export const fetchSiteKey = () => send('/api/human-check');

export const sendQuestion = (question, token) => send('/api/questions', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ question, token }),
  signal: AbortSignal.timeout(QUESTION_TIMEOUT_MS),
});
