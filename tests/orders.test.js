import test from 'node:test';
import assert from 'node:assert/strict';
import { IDBFactory, IDBObjectStore } from 'fake-indexeddb';
import { createWorkspaceStore, DATABASE_NAME } from '../src/workspace/store.js';

const video = () => new File(['video bytes'], 'entrega.webm', { type: 'video/webm' });
const zip = () => new File(['zip bytes'], 'paquete.zip', { type: 'application/zip' });
const setup = () => { const indexedDB = new IDBFactory(); return { indexedDB, store: createWorkspaceStore({ indexedDB }) }; };

test('5 pending + an order of 4 = 9, then delivery = 8; receipt and price survive reopening', async () => {
  const { indexedDB, store } = setup();
  await store.placeOrder('a', 'client', '5', '1200', 'first');
  const order = await store.placeOrder('a', 'client', '4', '1200', 'second');
  assert.deepEqual([order.before, order.quantity, order.after, order.totalCents], ['5', '4', '9', '4800']);
  assert.equal((await store.load('a')).balance.pending, '9');
  await store.addFile('a', 'edited', 'editor', video());
  await store.close();
  const reopened = createWorkspaceStore({ indexedDB });
  const data = await reopened.load('a');
  assert.deepEqual(data.balance, { ordered: '9', delivered: '1', pending: '8' });
  assert.equal(data.orders[0].id, 'second');
  assert.equal(data.orders[0].after, '9');
  assert.equal((await reopened.load('b')).balance.pending, '0');
  await reopened.close();
});

test('duplicate clicks/retries share one order; changed payload and project cannot reuse its id', async () => {
  const { store } = setup();
  const results = await Promise.all(Array.from({ length: 10 }, () => store.placeOrder('a', 'client', '4', '1200', 'same-request')));
  assert.equal(new Set(results.map(order => order.id)).size, 1);
  assert.equal((await store.load('a')).balance.pending, '4');
  await assert.rejects(store.placeOrder('a', 'client', '5', '1200', 'same-request'));
  await assert.rejects(store.placeOrder('b', 'client', '4', '1200', 'same-request'));
  await assert.rejects(store.placeOrder('a', 'client', '4', '1500', 'same-request'));
  await store.close();
});

test('concurrent orders across connections preserve every addition and actual prior balance', async () => {
  const { store, indexedDB } = setup();
  const otherTab = createWorkspaceStore({ indexedDB });
  const orders = await Promise.all(Array.from({ length: 20 }, (_, i) => (i % 2 ? store : otherTab).placeOrder('a', 'client', '1', '1200', `order-${i}`)));
  assert.deepEqual(orders.map(order => Number(order.before)).sort((a, b) => a - b), Array.from({ length: 20 }, (_, i) => i));
  assert.equal((await store.load('a')).balance.pending, '20');
  await store.close(); await otherTab.close();
});

test('invalid quantities, tariffs and editor orders are rejected without records', async () => {
  const { store } = setup();
  for (const quantity of ['', '0', '-1', '1.5', 'abc']) await assert.rejects(store.placeOrder('a', 'client', quantity, '1200', quantity));
  await assert.rejects(store.placeOrder('a', 'editor', '1', '1200', 'editor'));
  await assert.rejects(store.placeOrder('a', 'client', '1', '0', 'bad-rate'));
  await assert.rejects(store.placeOrder('a', 'client', '1', '1200', ''));
  assert.equal((await store.load('a')).orders.length, 0);
  await store.close();
});

test('quantities beyond Number precision stay exact through additions and deliveries', async () => {
  const { store } = setup();
  await store.placeOrder('a', 'client', '9007199254740993', '1200', 'large');
  const order = await store.placeOrder('a', 'client', '4', '1200', 'extra');
  assert.equal(order.after, '9007199254740997');
  await store.addFile('a', 'edited', 'editor', video());
  assert.equal((await store.load('a')).balance.pending, '9007199254740996');
  await store.close();
});

test('raw material never consumes balance; ZIP requires its exact declared video count', async () => {
  const { store } = setup();
  await store.addFile('a', 'raw', 'client', video());
  assert.equal((await store.load('a')).balance.pending, '0');
  await store.placeOrder('a', 'client', '5', '1200', 'order');
  for (const count of [undefined, '0', '1.5', '-2']) await assert.rejects(store.addFile('a', 'edited', 'editor', zip(), count));
  const file = await store.addFile('a', 'edited', 'editor', zip(), '3');
  assert.equal(file.deliveryQuantity, '3');
  assert.equal((await store.load('a')).balance.pending, '2');
  await store.close();
});

test('concurrent deliveries cannot overdraw the balance; rejected uploads leave no files', async () => {
  const { store, indexedDB } = setup();
  await assert.rejects(store.addFile('a', 'edited', 'editor', video()), /pendientes/);
  await store.placeOrder('a', 'client', '1', '1200', 'order');
  const otherTab = createWorkspaceStore({ indexedDB });
  const results = await Promise.allSettled([store.addFile('a', 'edited', 'editor', video()), otherTab.addFile('a', 'edited', 'editor', video())]);
  assert.equal(results.filter(result => result.status === 'fulfilled').length, 1);
  const data = await store.load('a');
  assert.equal(data.files.length, 1); assert.equal(data.balance.pending, '0');
  await store.close(); await otherTab.close();
});

test('approval does not double-discount; rejection restores once; notes do not change balance', async () => {
  const { store } = setup();
  await store.placeOrder('a', 'client', '3', '1200', 'order');
  const file = await store.addFile('a', 'edited', 'editor', zip(), '2');
  await store.reviewFile('a', file.id, 'client', 'approved', 'Bien');
  assert.equal((await store.load('a')).balance.pending, '1');
  await store.reviewFile('a', file.id, 'client', 'rejected', 'Corregir');
  await store.reviewFile('a', file.id, 'client', 'rejected', 'Corregir otra vez');
  await store.reviewFile('a', file.id, 'client', null, 'Una nota');
  assert.equal((await store.load('a')).balance.pending, '3');
  await store.reviewFile('a', file.id, 'client', 'approved', 'Corregido');
  assert.equal((await store.load('a')).balance.pending, '1');
  await store.close();
});

test('an old rejected delivery cannot be reaccepted if a replacement has filled the order', async () => {
  const { store } = setup();
  await store.placeOrder('a', 'client', '1', '1200', 'order');
  const old = await store.addFile('a', 'edited', 'editor', video());
  await store.reviewFile('a', old.id, 'client', 'rejected', 'Corregir');
  await store.addFile('a', 'edited', 'editor', video());
  await assert.rejects(store.reviewFile('a', old.id, 'client', 'approved', ''), /No quedan videos/);
  assert.equal((await store.load('a')).balance.pending, '0');
  assert.equal((await store.load('a')).files.find(file => file.id === old.id).status, 'rejected');
  await store.close();
});

test('blob storage failure rolls back delivery metadata and leaves the balance unchanged', async () => {
  const { store } = setup();
  await store.placeOrder('a', 'client', '2', '1200', 'order');
  const originalAdd = IDBObjectStore.prototype.add;
  IDBObjectStore.prototype.add = function (...args) {
    if (this.name === 'blobs') throw new DOMException('Disk full', 'QuotaExceededError');
    return originalAdd.apply(this, args);
  };
  try { await assert.rejects(store.addFile('a', 'edited', 'editor', video())); }
  finally { IDBObjectStore.prototype.add = originalAdd; }
  const data = await store.load('a');
  assert.equal(data.files.length, 0); assert.equal(data.balance.pending, '2');
  await store.close();
});

test('v1 upgrade preserves historical files and messages without consuming new orders', async () => {
  const indexedDB = new IDBFactory();
  await new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      for (const name of ['messages', 'files']) db.createObjectStore(name, { keyPath: 'id' }).createIndex('projectId', 'projectId');
      db.createObjectStore('blobs', { keyPath: 'id' });
      request.transaction.objectStore('files').add({ id: 'legacy', projectId: 'a', kind: 'edited', status: 'pending', createdAt: '2026-12-01T00:00:00Z' });
      request.transaction.objectStore('blobs').add({ id: 'legacy', projectId: 'a', blob: video() });
      request.transaction.objectStore('messages').add({ id: 'old-chat', projectId: 'a', text: 'Hola', createdAt: '2026-12-01T00:00:00Z' });
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => { request.result.close(); resolve(); };
  });
  const store = createWorkspaceStore({ indexedDB });
  await store.placeOrder('a', 'client', '4', '1200', 'order');
  const data = await store.load('a');
  assert.equal(data.messages[0].text, 'Hola');
  assert.equal(data.files[0].id, 'legacy');
  assert.equal(await (await store.getBlob('a', 'legacy')).text(), 'video bytes');
  assert.equal(data.balance.pending, '4');
  await store.close();
});
