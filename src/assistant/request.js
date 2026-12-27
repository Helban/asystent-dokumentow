export const MODEL = 'claude-sonnet-5-6';
// An answer takes about 170 tokens, the longest one measured took 605. The rest is a limit on the cost of a recital.
const MAX_TOKENS = 1500;
const EFFORT = 'low';

const handoverTool = ({ handoverTool: { name, description, missing, question } }) => ({
  name,
  description,
  strict: true,
  input_schema: {
    type: 'object',
    properties: {
      [missing.field]: { type: 'string', enum: [missing.everything, missing.part], description: missing.description },
      [question.field]: { type: 'string', description: question.description },
    },
    required: [missing.field, question.field],
    additionalProperties: false,
  },
});

const searchTool = ({ searchTool: { name, description, words } }) => ({
  name,
  description,
  strict: true,
  input_schema: {
    type: 'object',
    properties: { [words.field]: { type: 'string', description: words.description } },
    required: [words.field],
    additionalProperties: false,
  },
});

/** People name things in their own way, so the first search may miss. The model gets one more, in words of its choice. */
export const FIRST_TRY = (wording) => ({ system: wording.firstTry, tools: [searchTool(wording), handoverTool(wording)] });

export const LAST_TRY = (wording) => ({ system: wording.lastTry, tools: [handoverTool(wording)] });

/** Without the day the model cannot tell which price list a contract "from February" falls under. */
export const onDay = ({ wording }, request, date) => ({ ...request, system: `${request.system}\n\n${wording.today(date)}` });

/** Asks for the part of the answer that the model knows but has not written. The question about the rest has been taken over. */
export const requestForKnownPart = ({ wording }, request, { content }, call) => ({
  ...request,
  tool_choice: { type: 'none' },
  messages: [
    ...request.messages,
    { role: 'assistant', content },
    { role: 'user', content: [{ type: 'tool_result', tool_use_id: call.id, content: wording.answerKnownPart }] },
  ],
});

/** The passages of one document together, in the order in which the model gets them. Its citations count in this order. */
export const groupByDocument = ({ documents }, passages) => documents
  .map(({ id, title, version }) => ({ id, title, version, passages: passages.filter(({ document }) => document === id) }))
  .filter((group) => group.passages.length > 0);

const documentBlock = ({ title, version, passages }) => ({
  type: 'document',
  title,
  context: version,
  source: { type: 'content', content: passages.map(({ text }) => ({ type: 'text', text })) },
  citations: { enabled: true },
});

/** Everything the model gets for one question. The last argument is FIRST_TRY or LAST_TRY. */
export const requestFor = (edition, question, passages, attempt) => ({
  model: MODEL,
  max_tokens: MAX_TOKENS,
  ...attempt(edition.wording),
  output_config: { effort: EFFORT },
  messages: [{ role: 'user', content: [...groupByDocument(edition, passages).map(documentBlock), { type: 'text', text: edition.wording.question(question) }] }],
});
