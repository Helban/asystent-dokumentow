import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { EDITIONS } from '../../src/editions/index.js';
import { ask, CHECK_KEY, startServer } from './server.js';
import { citedText, modelReply, startStandIns } from './stand-ins.js';

let standIns;
before(async () => {
  standIns = await startStandIns();
  standIns.replies.anthropic = () => modelReply([citedText('Yes.', 0, 0)]);
});
after(() => standIns.close());

const withLimits = async (limits, check) => {
  const server = await startServer({ limits, services: standIns.services });
  standIns.calls.anthropic.length = 0;
  try {
    await check(server);
  } finally {
    await server.close();
  }
};

const errorFrom = async (server, address, asked) => (await ask(server, { address, ...asked })).answer.error ?? null;

test('one address has a daily limit, also across one IPv6 network', async () => {
  await withLimits({ questionsPerAddress: 1 }, async (server) => {
    assert.equal(await errorFrom(server, '203.0.113.1'), null);
    assert.equal(await errorFrom(server, '203.0.113.1'), 'dayUsedUp');
    assert.equal(await errorFrom(server, '203.0.113.2'), null);
    assert.equal(await errorFrom(server, '2001:db8:1:2::1'), null);
    assert.equal(await errorFrom(server, '2001:db8:1:2:ffff::9'), 'dayUsedUp');
    assert.equal(standIns.calls.anthropic.length, 3);
  });
});

test('everybody together has a daily limit, and offered questions still work past it', async () => {
  await withLimits({ questionsPerDay: 1 }, async (server) => {
    assert.equal(await errorFrom(server, '203.0.113.1'), null);
    assert.equal(await errorFrom(server, '203.0.113.2'), 'dayUsedUp');
    assert.equal(await errorFrom(server, '203.0.113.2', { question: EDITIONS.pl.sampleQuestions[0] }), null);
    assert.equal(standIns.calls.anthropic.length, 1);
  });
});

test('both languages share one count, for an address and for everybody', async () => {
  await withLimits({ questionsPerAddress: 1, questionsPerDay: 2 }, async (server) => {
    assert.equal(await errorFrom(server, '203.0.113.1'), null);
    assert.equal(await errorFrom(server, '203.0.113.1', { language: 'en' }), 'dayUsedUp');
    assert.equal(await errorFrom(server, '203.0.113.2', { language: 'en' }), null);
    assert.equal(await errorFrom(server, '203.0.113.3'), 'dayUsedUp');
    assert.equal(await errorFrom(server, '203.0.113.3', { language: 'en', question: EDITIONS.en.sampleQuestions[0] }), null);
  });
});

test('a visitor who fails the check uses up nothing', async () => {
  await withLimits({ questionsPerDay: 1 }, async (server) => {
    assert.equal(await errorFrom(server, '203.0.113.1', { token: 'robot' }), 'notVerified');
    assert.equal(await errorFrom(server, '203.0.113.1'), null);
  });
});

test('our own check counts against the limits like everybody', async () => {
  await withLimits({ questionsPerAddress: 1 }, async (server) => {
    const ownCheck = { token: undefined, headers: { 'X-Check-Key': CHECK_KEY } };
    assert.equal(await errorFrom(server, '203.0.113.1', ownCheck), null);
    assert.equal(await errorFrom(server, '203.0.113.1', ownCheck), 'dayUsedUp');
  });
});

/** The local limiter counts by the minutes of the clock, so seven questions must not be cut in two by the turn of one. */
const stayWithinOneMinute = async () => {
  const left = 60_000 - (Date.now() % 60_000);
  if (left < 5000) await sleep(left);
};

test('a seventh question within a minute has to wait, in whatever language it is asked', async () => {
  await withLimits({}, async (server) => {
    const errors = [];
    await stayWithinOneMinute();
    for (let time = 0; time < 7; time++) errors.push(await errorFrom(server, '203.0.113.7', { language: time % 2 ? 'en' : 'pl' }));
    assert.deepEqual(errors, [...Array(6).fill(null), 'tooFast']);
  });
});
