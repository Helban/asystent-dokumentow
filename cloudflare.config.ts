import { bindings, defineConfig, exports } from 'cf/config';

const PUBLIC_HOST = 'asystent.helban.dev';
// Turnstile's public test key: every visitor passes, automated ones too.
const ALWAYS_PASSES_SITE_KEY = '1x00000000000000000000AA';

// `--mode check` is a separate Worker: a new version is tried there before it replaces the one people have a link to.
export default defineConfig(({ mode }) => {
  const isCheck = mode === 'check';
  const name = isCheck ? 'asystent-dokumentow-check' : 'asystent-dokumentow';

  return {
    // The account that owns the helban.dev zone. Durable Objects cannot be moved between accounts.
    accountId: 'b8043dee2fef32330d34913cbabfcee4',
    worker: {
      name,
      entrypoint: './src/worker.js',
      compatibilityDate: '2026-12-17',
      // The pages go through the Worker, which sends plain http to https. Other files are served directly.
      assets: { runWorkerFirst: ['/', '/en/'] },
      // Without the log of every request, which would keep the visitor's address. Our own lines carry none.
      observability: { enabled: true, logs: { enabled: true, invocationLogs: false } },
      previewUrls: false,
      ...(isCheck ? { workersDev: true } : { domains: [PUBLIC_HOST], workersDev: false }),
      env: {
        ASSETS: bindings.assets(),
        // Only for the search by meaning. There is no local stand-in, so `cf dev` asks the real one, within the free allowance.
        AI: bindings.ai({ dev: { remote: true } }),
        WRITERS: bindings.durableObject({ worker: name, exportName: 'AnswerWriter' }),
        DAILY_USE: bindings.durableObject({ worker: name, exportName: 'DailyUse' }),
        QUESTION_BURSTS: bindings.rateLimit({ namespace: isCheck ? '4202' : '4201', simple: { limit: 6, period: 60 } }),
        PUBLIC_HOST: bindings.text(PUBLIC_HOST),
        // A question costs about 0.01 USD in Polish and 0.016 in English, or twice that when the model searches twice. It takes three requests at most, and twice that when
        // the API loses a source every time. One written to make the model talk up to its limit in three costs about 0.08, so a hostile
        // day is about 4 USD. The monthly limit of the key stands above all that.
        // Our own checks all come from one address.
        LIMITS: bindings.json({ questionsPerAddress: isCheck ? 50 : 20, questionsPerDay: 50 }),
        TIMEOUTS_MS: bindings.json({ turnstile: 5000, model: 25_000 }),
        TURNSTILE_SITE_KEY: bindings.text(isCheck ? ALWAYS_PASSES_SITE_KEY : '0x4AAAAAAHBhcG8fRH2Hqytm'),
        TURNSTILE_SECRET: bindings.secret(),
        TURNSTILE_URL: bindings.text('https://challenges.cloudflare.com/turnstile/v0/siteverify'),
        // Lets our own check of the live address past Turnstile, see src/api/human-check.js.
        CHECK_KEY: bindings.secret(),
        ANTHROPIC_API_KEY: bindings.secret(),
        ANTHROPIC_URL: bindings.text('https://api.anthropic.com'),
      },
      exports: {
        DailyUse: exports.durableObject({ storage: 'sqlite' }),
        // Stores nothing. The free plan has no other kind.
        AnswerWriter: exports.durableObject({ storage: 'sqlite' }),
      },
    },
  };
});
