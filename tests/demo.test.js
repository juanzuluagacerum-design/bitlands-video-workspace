import test from 'node:test';
import assert from 'node:assert/strict';
import { IDBFactory, IDBObjectStore } from 'fake-indexeddb';
import { createWorkspaceStore } from '../src/workspace/store.js';
import { DEMO_PROJECT_ID, DEMO_ORDER_ID } from '../src/workspace/demo.js';

function samples() {
  return ['raw', 'edited'].flatMap(kind => Array.from({ length: 6 }, (_, i) => ({ kind,
    file: new File([`sample-${kind}-${i}`], `demo-${kind}-${i + 1}.webm`, { type: 'video/webm' }),
    status: kind === 'edited' && i === 2 ? 'rejected' : kind === 'edited' && i === 1 ? 'approved' : 'pending',
    note: i === 2 ? 'Nota de ejemplo' : '' })));
}

test('default videos seed once across tabs; existing orders, notes and other projects survive', async () => {
  const indexedDB = new IDBFactory();
  const first = createWorkspaceStore({ indexedDB }), second = createWorkspaceStore({ indexedDB });
  await first.placeOrder(DEMO_PROJECT_ID, 'client', '2', '1200', 'existing-order');
  await Promise.all([first.seedDemo(DEMO_PROJECT_ID, samples()), second.seedDemo(DEMO_PROJECT_ID, samples())]);
  const seeded = await first.load(DEMO_PROJECT_ID);
  assert.equal(seeded.files.filter(file => file.kind === 'raw').length, 6);
  assert.equal(seeded.files.filter(file => file.kind === 'edited').length, 6);
  assert.equal(seeded.orders.length, 2);
  assert.equal(seeded.balance.pending, '7');
  assert.equal(seeded.orders.find(order => order.id === DEMO_ORDER_ID).before, '2');
  const file = seeded.files.find(file => file.kind === 'edited' && file.status === 'pending');
  await first.reviewFile(DEMO_PROJECT_ID, file.id, 'client', 'rejected', 'Mi anotación debe conservarse');
  await first.close(); await second.close();
  const reopened = createWorkspaceStore({ indexedDB });
  assert.equal(await reopened.seedDemo(DEMO_PROJECT_ID, samples()), false);
  const data = await reopened.load(DEMO_PROJECT_ID);
  assert.equal(data.files.length, 12);
  assert.equal(data.balance.pending, '8');
  assert.equal(data.files.find(item => item.id === file.id).note, 'Mi anotación debe conservarse');
  assert.equal((await reopened.load('new-project')).files.length, 0);
  await assert.rejects(reopened.seedDemo('new-project', samples()));
  await reopened.close();
});

test('a fresh example starts with five pending videos and six playable binaries per section', async () => {
  const store = createWorkspaceStore({ indexedDB: new IDBFactory() });
  await store.seedDemo(DEMO_PROJECT_ID, samples());
  const data = await store.load(DEMO_PROJECT_ID);
  assert.deepEqual(data.balance, { ordered: '10', delivered: '5', pending: '5' });
  for (const file of data.files) assert.ok((await store.getBlob(DEMO_PROJECT_ID, file.id)).size > 0);
  await store.placeOrder(DEMO_PROJECT_ID, 'client', '4', '1200', 'four-more');
  assert.equal((await store.load(DEMO_PROJECT_ID)).balance.pending, '9');
  await store.close();
});

test('a failed sample import rolls back its order and files and can be retried', async () => {
  const store = createWorkspaceStore({ indexedDB: new IDBFactory() });
  const originalAdd = IDBObjectStore.prototype.add;
  let blobs = 0;
  IDBObjectStore.prototype.add = function (...args) {
    if (this.name === 'blobs' && ++blobs === 3) throw new DOMException('Disk full', 'QuotaExceededError');
    return originalAdd.apply(this, args);
  };
  try { await assert.rejects(store.seedDemo(DEMO_PROJECT_ID, samples())); }
  finally { IDBObjectStore.prototype.add = originalAdd; }
  const empty = await store.load(DEMO_PROJECT_ID);
  assert.equal(empty.orders.length, 0); assert.equal(empty.files.length, 0);
  await store.seedDemo(DEMO_PROJECT_ID, samples());
  assert.equal((await store.load(DEMO_PROJECT_ID)).files.length, 12);
  await store.close();
});
