import { createHash } from 'node:crypto';
import { requestFor } from '../src/assistant/request.js';

/** Changes whenever the same question would be asked in another way than when its answer was stored. */
export const requestDigest = (question) => createHash('sha256').update(JSON.stringify(requestFor(question))).digest('hex');
