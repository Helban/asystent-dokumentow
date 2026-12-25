/** `code` is a key in ERRORS of texts.js. */
export class AskError extends Error {
  constructor(code) {
    super(code);
    this.name = 'AskError';
    this.code = code;
  }
}

const send = async (path, options) => {
  let reply;
  try {
    reply = await fetch(path, options);
  } catch (error) {
    // The only thing fetch rejects with when nothing has been aborted: no connection.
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
});
