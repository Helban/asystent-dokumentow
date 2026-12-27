# asystent-dokumentow

In English: https://asystent.helban.dev/en/. In Polish: https://asystent.helban.dev.

An assistant that answers an employee's question from the company's own documents and opens the paragraph the answer comes
from. When the documents do not hold the answer, it says so and words the question for the manager.

Two invented companies stand behind it, each with documents of its own: Pennybarrow Tool Hire, a British hire shop with 40
documents, and Wypożyczalnia Borsuk, a Polish one with 39. The English documents are not a translation of the Polish ones.

## How an answer is made

1. The question becomes a vector (`bge-m3` on Workers AI). The search takes the 8 paragraphs closest in meaning and the 4 that
   share the most words with it, together with the paragraphs beside them. The safety rules always go along, and in English
   the rule that counts the price of several days.
2. Claude Sonnet 5.6 gets those paragraphs, not the library, and answers with citations.
3. When something is missing, the model may search once more in its own words (for a "jet washer" say, "petrol pressure washer"),
   and is then asked again with everything found.
4. When only half of a question has an answer, that half is answered and the rest is worded for the manager.
5. The server checks every source against the documents. A text without a source is not reported as an answer.

## Run

Needs an official Node.js build, 25 or later. The `nodejs` package of Ubuntu is compiled without
TypeScript support and cannot load `cloudflare.config.ts`.

    npm ci
    npm run dev           # http://localhost:5173, the search asks Workers AI (`npx cf auth login` once)
    npm test              # logic, plain node
    npm run test:worker   # the real Worker, with stand-ins for the Claude API, Workers AI and Turnstile
    npm run test:browser  # the page in Chromium (`npx playwright install chromium` once)
    npm run lint
    npm run deploy        # needs `npx cf auth login` once and the secrets named in cloudflare.config.ts

After a change of the documents or the instructions, in this order. The last two need `ANTHROPIC_API_KEY` and cost about 0.05
and 1 USD in Polish, 1.4 USD in English:

    node scripts/save-vectors.js <pl|en>                       # vectors of the paragraphs
    node scripts/save-answers.js <pl|en>                       # answers to the questions the page offers
    node scripts/evaluate.js <pl|en> [repeats] [question id]   # the control questions, exit code 1 when one fails

`npx cf deploy --mode check` puts a version on an address of its own, where Turnstile lets programs through. Then
`node scripts/check-live.js <address> [question ...]`. With `/en/` at the end of the address the questions are asked in English.

## Map

- `public/` the page: `index.html` in Polish, `en/index.html` in English, one set of scripts. `js/app.js` starts it, `answer-view.js`
  and `library-view.js` draw the two halves, `js/texts/` holds every word the scripts say.
- `src/editions/` everything that depends on the language, one folder each: `documents/`, the offered questions with their stored
  answers, the vectors, the instructions for the model (`wording.js`) and how words are compared (`terms.js`).
- `src/search/` search by meaning, by words, and what is taken from both.
- `src/assistant/` what the model is asked (`request.js`), the one or two tries (`ask.js`), what is accepted (`reply.js`).
- `src/api/`, `src/limits/` requests, the check that a visitor is a person, daily limits.
- `src/domain/` what counts as a question.
- `evaluation/` control questions with the expected paragraphs and facts, and the rules that grade a reply.
- `scripts/` developer tooling, and `weekly-check.js`, which tells whether the public page still works for a visitor. `test/unit/`, `test/worker/`, `test/browser/` node:test files.

## Business rules

- One engine, one Worker and one daily count for both languages. The engine gets an edition as an argument and has no documents of its
  own, so a question asked at `/en/` cannot be answered from the Polish documents, nor the other way round.
- A source is a paragraph returned by the citations of the Claude API and checked by the server. The model does not type it.
- On the page only the pieces with a source are marked. The rest is the model's own words, such as a calculation. A reply
  without any source is shown with a note that it does not come from the documents.
- The offered questions are answered from stored replies, free of charge and also past the daily limit. They are the model's
  own words, untouched. A test fails when the documents or the instructions change and the replies were not renewed.
- Without an answer the page says so first. What the documents say nearest to the matter follows under its own heading, so that
  nobody takes it for the answer.
- Paragraphs are counted from 0 in the code: `terms`, paragraph 3 is "paragraph 4" on the page, `regulamin`, paragraph 3 is § 4.

## Limits of this demo

- Everybody sees every document. There are no accounts, so there is no filtering by who asks.
- Each question stands alone, the assistant does not remember the previous one.
- The question for the manager is only shown, not sent anywhere.
- All vectors are compared one by one, which is fine for a few thousand paragraphs. Beyond that they belong in a vector index.

## Traps

- Questions written by the author of the documents flatter the search: in Polish it found 38 of 38 of ours and 29 of 34 of somebody
  else's. The second search came from that measurement.
- A control question can pass on a lenient pattern: "nie" is also inside "zaświadczenie". `test/unit/grade.test.js` holds wrong
  answers that must be caught, so add one there with every new question.
- About one reply in a hundred loses a source: the API drops a citation the model wrote wrongly, without a word. `reply.js`
  knows it by two unsourced pieces side by side, and `ask.js` asks again.
- Accidents need the company's own rules in the documents. Without them the model gave first aid advice from general knowledge,
  next to a real source, which made it look like a rule of the company.
- One marked piece in about 450 held an amount that was not in the cited paragraph (measured in English). `reply.js` compares the
  amounts: such a reply is asked for again, and a piece that still does not agree is not marked. The Polish edition has no such pattern.
- The model sometimes leaves out the space where a quotation begins, or adds asterisks. `reply.js` repairs both.
