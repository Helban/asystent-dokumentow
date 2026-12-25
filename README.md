# asystent-dokumentow

An assistant that answers questions from a company's own documents, in Polish. Every answer shows the paragraph it rests
on. When the documents do not hold the answer, the question goes to a person instead of being guessed.

The company, Wypożyczalnia Borsuk (a tool rental), and all its documents are invented.

## Run

Needs an official Node.js build, 24.11 or later. The `nodejs` package of Ubuntu is compiled without
TypeScript support and cannot load `cloudflare.config.ts`.

    npm ci
    npm run dev           # local Worker with static files, http://localhost:5173
    npm test              # logic, plain node
    npm run test:worker   # builds, then runs the real Worker against stand-ins for the Claude API and Turnstile
    npm run lint

Two scripts ask the real model and cost money, about 0.15 and 0.05 USD a run. Both need `ANTHROPIC_API_KEY`:

    node scripts/evaluate.js [repeats] [question id]   # the control questions, exit code 1 when one fails
    node scripts/save-answers.js                       # stores new answers to the questions the page offers

## Map

- `src/api/` requests in, answers out: routes, the check that a visitor is a person.
- `src/assistant/` the model: what it is asked (`request.js`), what is accepted from it (`reply.js`).
- `src/domain/` documents, roles, offered questions and their stored answers. No platform objects.
- `src/limits/` how many questions one address and everybody may ask in a day.
- `evaluation/` control questions with the expected source and facts, and the rules that grade a reply.
- `test/unit/`, `test/worker/` node:test files.
- `scripts/` developer tooling.

## Business rules

- A document the asker may not read is never sent to the model, so no wording of a question can bring it into an answer.
- What counts as an answer is decided by its sources, not by its wording: a text without one is reported as `noSource`. This
  holds for the whole reply. Inside an answer every piece carries its own sources, and a piece without one is the model's own
  words, so the page has to show the difference.
- Paragraphs are counted from 0: `regulamin`, paragraph 3 is § 4.
- A source is a numbered paragraph returned by the citations of the Claude API. The model does not type it.
- The offered questions are answered from stored replies, free of charge and also past the daily limit. The replies are the
  model's own words, untouched. A test fails when a document or the instructions change and the replies were not renewed.
- The role comes from the page, because this is a demo without accounts. In a real deployment it has to come from the login.

## Traps

- All documents of a role go with every question (about 6,500 tokens, cached for five minutes). That fits a few dozen
  pages. Thousands of files need a search step before the model.
- The model has to be told who asks. Without it a manager was given the limits of the front desk.
- The model sometimes leaves out the space where a quotation begins, `reply.js` puts it back.
- A control question can pass on a lenient pattern: "nie" is also inside "zaświadczenie". `test/unit/grade.test.js` holds wrong
  answers that must be caught, so add one there with every new question. Read `evaluation/last-run.jsonl` after a change.
