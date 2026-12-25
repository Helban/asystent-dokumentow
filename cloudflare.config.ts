import { bindings, defineConfig, exports } from 'cf/config';

const NAME = 'asystent-dokumentow';

export default defineConfig({
  // The account that owns the helban.dev zone. Durable Objects cannot be moved between accounts.
  accountId: 'b8043dee2fef32330d34913cbabfcee4',
  worker: {
    name: NAME,
    entrypoint: './src/worker.js',
    compatibilityDate: '2026-12-17',
    // Without the log of every request, which would keep the visitor's address. Our own lines carry none.
    observability: { enabled: true, logs: { enabled: true, invocationLogs: false } },
    env: {
      // Only for the search by meaning. There is no local stand-in, so `cf dev` asks the real one, within the free allowance.
      AI: bindings.ai({ dev: { remote: true } }),
      WRITERS: bindings.durableObject({ worker: NAME, exportName: 'AnswerWriter' }),
      DAILY_USE: bindings.durableObject({ worker: NAME, exportName: 'DailyUse' }),
      QUESTION_BURSTS: bindings.rateLimit({ namespace: '4201', simple: { limit: 6, period: 60 } }),
      // A question costs about 0.01 USD, or 0.02 when the model searches twice. One written to make it talk up to its limit costs
      // about 0.05, so the worst day is 2.5 USD, or twice that if every question also had to be repeated on another model.
      LIMITS: bindings.json({ questionsPerAddress: 20, questionsPerDay: 50 }),
      TIMEOUTS_MS: bindings.json({ turnstile: 5000, model: 25_000 }),
      // Turnstile's public test key: every visitor passes, automated ones too.
      TURNSTILE_SITE_KEY: bindings.text('1x00000000000000000000AA'),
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
});
