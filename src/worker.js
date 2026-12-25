import { handleApi } from './api/routes.js';

export { AnswerWriter } from './assistant/answer-writer.js';
export { DailyUse } from './limits/daily-use.js';

export default {
  fetch: (request, env) => handleApi(request, env),
};
