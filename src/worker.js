import { handleApi } from './api/routes.js';

export { AnswerWriter } from './assistant/answer-writer.js';
export { DailyUse } from './limits/daily-use.js';

// Listed in runWorkerFirst too, see cloudflare.config.ts.
const PAGES = ['/', '/en/'];
const LOCAL_HOSTS = ['localhost', '127.0.0.1'];

const isPlainHttp = ({ protocol, hostname }) => protocol === 'http:' && !LOCAL_HOSTS.includes(hostname);

/** Only the public address may be found by a search engine, not the one where new versions are tried. */
const servePage = async (request, env, { hostname }) => {
  const page = await env.ASSETS.fetch(request);
  if (hostname === env.PUBLIC_HOST) return page;
  const unlisted = new Response(page.body, page);
  unlisted.headers.set('X-Robots-Tag', 'noindex');
  return unlisted;
};

export default {
  fetch(request, env) {
    const url = new URL(request.url);
    if (isPlainHttp(url)) {
      url.protocol = 'https:';
      return Response.redirect(url, 308);
    }
    return PAGES.includes(url.pathname) ? servePage(request, env, url) : handleApi(request, env);
  },
};
