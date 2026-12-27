import { EDITIONS } from '../editions/index.js';
import { answerQuestion } from './questions.js';
import { ApiError, json } from './responses.js';

// A question of 400 characters, a Turnstile token of up to 2048 and the escapes of JSON.
const MAX_BODY_CHARACTERS = 6000;

const readBody = async (request) => {
  // Refuses a declared giant before reading it; the second check covers a body without a length.
  if (Number(request.headers.get('Content-Length')) > MAX_BODY_CHARACTERS) throw new ApiError(413, 'badRequest');
  const text = await request.text();
  if (text.length > MAX_BODY_CHARACTERS) throw new ApiError(413, 'badRequest');
  try {
    const body = JSON.parse(text);
    if (body !== null && typeof body === 'object') return body;
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
  }
  throw new ApiError(400, 'badRequest');
};

const requireSameOrigin = (request) => {
  if (request.headers.get('Origin') !== new URL(request.url).origin) throw new ApiError(403, 'badRequest');
};

/** Every document the assistant answers from in this language. */
const showLibrary = ({ edition }) => json({ shelves: edition.shelves });

const showSiteKey = ({ env }) => json({ siteKey: env.TURNSTILE_SITE_KEY });

const takeQuestion = async (call) => {
  requireSameOrigin(call.request);
  return json(await answerQuestion(call, await readBody(call.request)));
};

const ROUTES = {
  'GET /api/library': showLibrary,
  'GET /api/human-check': showSiteKey,
  'POST /api/questions': takeQuestion,
};

/** The page of a language asks under its own address: `/api/…` in Polish, `/en/api/…` in English. */
const editionAt = (pathname) => (pathname.startsWith('/en/')
  ? { edition: EDITIONS.en, path: pathname.slice('/en'.length) }
  : { edition: EDITIONS.pl, path: pathname });

export const handleApi = async (request, env) => {
  const { pathname } = new URL(request.url);
  const { edition, path } = editionAt(pathname);
  try {
    const handle = ROUTES[`${request.method} ${path}`];
    if (!handle) throw new ApiError(404, 'notFound');
    return await handle({ request, env, edition });
  } catch (error) {
    if (error instanceof ApiError) return json({ error: error.code }, { status: error.status });
    console.error(JSON.stringify({ message: 'request failed', path: pathname, error: String(error) }));
    return json({ error: 'unavailable' }, { status: 503 });
  }
};
