import { createTestServer } from '@cloudflare/test-server';
import { bindings } from 'cf/config';
import { MOCK_AI } from './mock-ai.js';

export const PUBLIC_HOST = 'asystent.test';
export const ORIGIN = `https://${PUBLIC_HOST}`;
export const CHECK_KEY = 'the key of our own check';
export const QUESTION = 'Ile kosztuje zwrot spóźniony o trzy godziny?';

const LIMITS = { questionsPerAddress: 20, questionsPerDay: 50 };

/** `services` are the addresses of the stand-ins for Turnstile and the Claude API, see stand-ins.js. */
export const startServer = async ({ services, limits = {}, checkKey = CHECK_KEY }) => {
  const server = createTestServer({
    workers: [{
      projectDir: './',
      envOverrides: {
        AI: bindings.worker({ worker: MOCK_AI.name }),
        PUBLIC_HOST: bindings.text(PUBLIC_HOST),
        LIMITS: bindings.json({ ...LIMITS, ...limits }),
        TIMEOUTS_MS: bindings.json({ turnstile: 500, model: 1000 }),
        CHECK_KEY: bindings.text(checkKey),
        TURNSTILE_SITE_KEY: bindings.text('1x00000000000000000000AA'),
        TURNSTILE_SECRET: bindings.text('test'),
        TURNSTILE_URL: bindings.text(services.turnstile),
        ANTHROPIC_API_KEY: bindings.text('test'),
        ANTHROPIC_URL: bindings.text(services.anthropic),
      },
    }, { miniflareConfig: MOCK_AI }],
  });
  await server.listen();
  return server;
};

let lastAddress = 0;

/** Every call comes from an address of its own, unless a test is about sharing one. */
const nextAddress = () => {
  lastAddress += 1;
  return `198.51.${Math.floor(lastAddress / 256)}.${lastAddress % 256}`;
};

const API = { pl: '/api', en: '/en/api' };

const answerOf = async (reply) => ({ status: reply.status, headers: reply.headers, answer: await reply.json() });

export const ask = async (server, { language = 'pl', address = nextAddress(), headers, raw, ...asked } = {}) => answerOf(await server.fetch(`${ORIGIN}${API[language]}/questions`, {
  method: 'POST',
  body: raw ?? JSON.stringify({ question: QUESTION, token: 'human', ...asked }),
  headers: { Origin: ORIGIN, 'CF-Connecting-IP': address, ...headers },
}));

export const openLibrary = async (server, language = 'pl') => answerOf(await server.fetch(`${ORIGIN}${API[language]}/library`));
