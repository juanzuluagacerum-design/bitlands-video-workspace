import test from 'node:test';
import assert from 'node:assert/strict';
import { IDBFactory } from 'fake-indexeddb';
import { createWorkspaceStore, MAX_MESSAGE_LENGTH, MAX_NOTE_LENGTH } from '../src/workspace/store.js';

const video = (name = 'clip.webm', content = 'video bytes') => new File([content], name, { type: 'video/webm' });
function setup() { const indexedDB = new IDBFactory(); return { indexedDB, store: createWorkspaceStore({ indexedDB }) }; }

test('new workspace has an empty history, without invented messages', async () => {
  const { store } = setup();
  assert.deepEqual(await store.load('a'), { files: [], messages: [], orders: [], balance: { pending: '0', ordered: '0', delivered: '0' } });
  await store.close();
});
test('chat history is complete, ordered and isolated per project after reopening', async () => {
  const { store, indexedDB } = setup();
  const first = await store.sendMessage('a', 'client', 'Hola\nEstas son mis indicaciones.');
  await store.sendMessage('a', 'editor', 'Entendido.');
  await store.sendMessage('b', 'client', 'Otro proyecto');
  await store.close();
  const reopened = createWorkspaceStore({ indexedDB });
  const a = await reopened.load('a'), b = await reopened.load('b');
  assert.equal(a.messages.length, 2);
  assert.ok(a.messages.some(message => message.id === first.id && message.text.includes('\n')));
  assert.deepEqual(a.messages.map(message => message.createdAt), a.messages.map(message => message.createdAt).sort());
  assert.equal(b.messages.length, 1); assert.equal(b.messages[0].text, 'Otro proyecto');
  await reopened.close();
});
test('blank, oversized and unknown-actor messages never enter the history', async () => {
  const { store } = setup();
  await assert.rejects(store.sendMessage('a', 'client', '   '));
  await assert.rejects(store.sendMessage('a', 'client', 'a'.repeat(MAX_MESSAGE_LENGTH + 1)));
  await assert.rejects(store.sendMessage('a', 'intruder', 'Hola'));
  assert.equal((await store.load('a')).messages.length, 0);
  await store.close();
});
test('concurrent chat writes do not overwrite messages', async () => {
  const { store } = setup();
  await Promise.all(Array.from({ length: 30 }, (_, index) => store.sendMessage('a', index % 2 ? 'editor' : 'client', `Mensaje ${index}`)));
  const { messages } = await store.load('a');
  assert.equal(messages.length, 30); assert.equal(new Set(messages.map(message => message.id)).size, 30);
  await store.close();
});
test('raw and edited uploads keep their real binary content across reload', async () => {
  const { store, indexedDB } = setup();
  await store.placeOrder('a', 'client', '2', '1200', 'order');
  const raw = await store.addFile('a', 'raw', 'client', video('crudo.webm', 'raw-content'));
  const edited = await store.addFile('a', 'edited', 'editor', video('editado.webm', 'edited-content'));
  await store.close();
  const reopened = createWorkspaceStore({ indexedDB });
  assert.equal((await reopened.load('a')).files.length, 2);
  assert.equal(await (await reopened.getBlob('a', raw.id)).text(), 'raw-content');
  assert.equal(await (await reopened.getBlob('a', edited.id)).text(), 'edited-content');
  await assert.rejects(reopened.getBlob('b', raw.id));
  await reopened.close();
});
test('upload role restrictions are enforced by the storage adapter', async () => {
  const { store } = setup();
  await assert.rejects(store.addFile('a', 'raw', 'editor', video()));
  await assert.rejects(store.addFile('a', 'edited', 'client', video()));
  await assert.rejects(store.addFile('a', 'other', 'client', video()));
  assert.equal((await store.load('a')).files.length, 0);
  await store.close();
});
test('unsupported and empty files are rejected; ZIP deliveries are retained', async () => {
  const { store } = setup();
  await store.placeOrder('a', 'client', '2', '1200', 'order');
  await assert.rejects(store.addFile('a', 'raw', 'client', new File(['text'], 'text.txt', { type: 'text/plain' })));
  await assert.rejects(store.addFile('a', 'raw', 'client', new File([], 'empty.mp4', { type: 'video/mp4' })));
  const zip = await store.addFile('a', 'edited', 'editor', new File(['zip-content'], 'entrega.zip', { type: 'application/zip' }), '2');
  assert.equal(zip.isArchive, true);
  assert.equal(await (await store.getBlob('a', zip.id)).text(), 'zip-content');
  await store.close();
});
test('each video has its own approval and note, preserved on reload', async () => {
  const { store, indexedDB } = setup();
  await store.placeOrder('a', 'client', '2', '1200', 'order');
  const first = await store.addFile('a', 'edited', 'editor', video('uno.webm'));
  const second = await store.addFile('a', 'edited', 'editor', video('dos.webm'));
  await store.reviewFile('a', first.id, 'client', 'approved', 'Muy bien.');
  await store.reviewFile('a', second.id, 'client', 'rejected', 'Faltan los subtítulos.');
  await store.close();
  const reopened = createWorkspaceStore({ indexedDB });
  const { files } = await reopened.load('a');
  assert.equal(files.find(file => file.id === first.id).status, 'approved');
  assert.equal(files.find(file => file.id === first.id).note, 'Muy bien.');
  assert.equal(files.find(file => file.id === second.id).status, 'rejected');
  assert.equal(files.find(file => file.id === second.id).note, 'Faltan los subtítulos.');
  await reopened.close();
});
test('saving a note preserves the review status; changing decision is supported', async () => {
  const { store } = setup();
  await store.placeOrder('a', 'client', '1', '1200', 'order');
  const file = await store.addFile('a', 'edited', 'editor', video());
  await store.reviewFile('a', file.id, 'client', 'rejected', 'Falta la intro');
  await store.reviewFile('a', file.id, 'client', null, 'Falta la intro y el cierre');
  assert.equal((await store.load('a')).files[0].status, 'rejected');
  await store.reviewFile('a', file.id, 'client', 'approved', 'Confirmado');
  assert.equal((await store.load('a')).files[0].status, 'approved');
  await store.close();
});
test('cross-project reviews, editor reviews and reviews of raw material are rejected', async () => {
  const { store } = setup();
  await store.placeOrder('a', 'client', '1', '1200', 'order');
  const edited = await store.addFile('a', 'edited', 'editor', video());
  const raw = await store.addFile('a', 'raw', 'client', video());
  await assert.rejects(store.reviewFile('b', edited.id, 'client', 'approved', ''));
  await assert.rejects(store.reviewFile('a', edited.id, 'editor', 'approved', ''));
  await assert.rejects(store.reviewFile('a', raw.id, 'client', 'approved', ''));
  await assert.rejects(store.reviewFile('a', edited.id, 'client', 'invalid', ''));
  await assert.rejects(store.reviewFile('a', edited.id, 'client', 'approved', 'a'.repeat(MAX_NOTE_LENGTH + 1)));
  assert.equal((await store.load('a')).files.find(file => file.id === edited.id).status, 'pending');
  await store.close();
});
test('same filenames are distinct deliveries and never overwrite prior work', async () => {
  const { store } = setup();
  await store.placeOrder('a', 'client', '2', '1200', 'order');
  const one = await store.addFile('a', 'edited', 'editor', video('final.webm', 'one'));
  const two = await store.addFile('a', 'edited', 'editor', video('final.webm', 'two'));
  assert.notEqual(one.id, two.id);
  assert.equal(await (await store.getBlob('a', one.id)).text(), 'one');
  assert.equal(await (await store.getBlob('a', two.id)).text(), 'two');
  await store.close();
});
test('notifications are emitted only after successful persistent writes', async () => {
  const changes = [];
  const store = createWorkspaceStore({ indexedDB: new IDBFactory(), changed: id => changes.push(id) });
  await store.sendMessage('a', 'client', 'Hola');
  await assert.rejects(store.sendMessage('b', 'client', ''));
  assert.deepEqual(changes, ['a']);
  await store.close();
});
test('unavailable storage fails clearly rather than reporting success', async () => {
  const store = createWorkspaceStore({ indexedDB: null });
  await assert.rejects(store.load('a'), /no permite guardar/);
  await assert.rejects(store.sendMessage('a', 'client', 'Hola'), /no permite guardar/);
});
