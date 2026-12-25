import assert from 'node:assert/strict';
import { test } from 'node:test';
import { twice } from '../../src/search/twice.js';

const failing = (times) => {
  let calls = 0;
  return { calls: () => calls, request: async () => {
    calls += 1;
    if (calls <= times) throw new Error(`failure ${calls}`);
    return 'answer';
  } };
};

test('one failure is made up for, a second one is passed on, and a success is not repeated', async () => {
  const [fine, once, always] = [0, 1, 9].map(failing);
  assert.equal(await twice(fine.request), 'answer');
  assert.equal(await twice(once.request), 'answer');
  await assert.rejects(twice(always.request), /failure 2/);
  assert.deepEqual([fine, once, always].map(({ calls }) => calls()), [1, 2, 2]);
});
