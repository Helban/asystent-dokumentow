import { createServer } from 'node:http';

const bodyOf = async (request) => {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  return JSON.parse(Buffer.concat(chunks).toString());
};

const listen = async (answer) => {
  const calls = [];
  const server = createServer(async (request, reply) => {
    const call = { path: request.url, headers: request.headers, body: await bodyOf(request) };
    calls.push(call);
    const { status = 200, body } = await answer(call);
    reply.writeHead(status, { 'Content-Type': 'application/json' });
    reply.end(JSON.stringify(body));
  });
  await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  const close = () => {
    server.closeAllConnections();
    server.close();
  };
  return { address: `http://127.0.0.1:${server.address().port}`, calls, close };
};

export const modelReply = (content, stopReason = 'end_turn') => ({
  body: {
    id: 'msg_test',
    type: 'message',
    role: 'assistant',
    model: 'stand-in',
    content,
    stop_reason: stopReason,
    usage: { input_tokens: 1, output_tokens: 1 },
  },
});

export const citedText = (text, document, paragraph) => ({
  type: 'text',
  text,
  citations: [{ type: 'content_block_location', document_index: document, start_block_index: paragraph, end_block_index: paragraph + 1 }],
});

/** The two outside services. A test changes `replies` to make them answer in another way. */
export const startStandIns = async () => {
  const replies = {
    turnstile: ({ body }) => ({ body: body.response === 'human' ? { success: true } : { success: false, 'error-codes': ['invalid-input-response'] } }),
    anthropic: () => modelReply([citedText('Połowę stawki dobowej.', 0, 3)]),
  };
  const turnstile = await listen((call) => replies.turnstile(call));
  const anthropic = await listen((call) => replies.anthropic(call));
  return {
    replies,
    calls: { turnstile: turnstile.calls, anthropic: anthropic.calls },
    services: { turnstile: turnstile.address, anthropic: anthropic.address },
    close: () => {
      turnstile.close();
      anthropic.close();
    },
  };
};
