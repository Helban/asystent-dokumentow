/** A word in a question that makes the stand-in fail. */
export const OUTAGE = 'awaria';

/** Stands in for the AI binding. Every question means the same to it, so in these tests the search goes by words. */
export const MOCK_AI = {
  name: 'mock-ai',
  compatibilityDate: '2026-12-17',
  manifest: {
    mainModule: 'index.js',
    modules: {
      'index.js': {
        type: 'esm',
        contents: `
          import { WorkerEntrypoint } from 'cloudflare:workers';
          export default class extends WorkerEntrypoint {
            run(model, { text }) {
              if (text[0].includes('${OUTAGE}')) throw new Error('outage');
              return { data: text.map(() => Array(1024).fill(1)) };
            }
          }
        `,
      },
    },
  },
};
