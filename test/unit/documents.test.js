import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DOCUMENTS, documentsFor } from '../../src/domain/documents.js';
import { ROLES } from '../../src/domain/roles.js';
import { requestFor } from '../../src/assistant/request.js';

const idsFor = (role) => documentsFor(role).map(({ id }) => id);

test('each role reads its own documents and no others', () => {
  const staffOnly = ['cennik-2025', 'wydanie'];
  assert.deepEqual(idsFor('kierownik'), DOCUMENTS.map(({ id }) => id));
  assert.deepEqual(DOCUMENTS.map(({ id }) => id).filter((id) => !idsFor('lada').includes(id)), ['rabaty']);
  assert.deepEqual(DOCUMENTS.map(({ id }) => id).filter((id) => !idsFor('klient').includes(id)).toSorted(), [...staffOnly, 'rabaty'].toSorted());
});

test('a document names only roles that exist', () => {
  for (const { id, readers } of DOCUMENTS) assert.ok(readers.every((role) => Object.hasOwn(ROLES, role)), id);
});

test('a request holds no word of a document the asker may not read', () => {
  for (const role of Object.keys(ROLES)) {
    const request = JSON.stringify(requestFor({ role, question: 'x' }));
    const hidden = DOCUMENTS.filter(({ readers }) => !readers.includes(role));
    for (const { title, paragraphs } of hidden) {
      assert.ok(!request.includes(title), `${role}: ${title}`);
      for (const paragraph of paragraphs) assert.ok(!request.includes(paragraph), `${role}: ${paragraph}`);
    }
  }
});

test('only the question comes after the cached part of a request', () => {
  const [first, second] = ['pierwsze', 'drugie'].map((question) => requestFor({ role: 'lada', question }).messages[0].content);
  assert.deepEqual(first.slice(0, -1), second.slice(0, -1));
  assert.deepEqual(first.at(-2).cache_control, { type: 'ephemeral' });
  assert.equal(first.at(-1).text, 'Pyta: pracownik lady\nPytanie:\npierwsze');
});
