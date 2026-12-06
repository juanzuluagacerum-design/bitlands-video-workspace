// Local collaboration adapter. Replace with the authenticated server API in production.
import { parseQuantity, totalCents } from '../domain.js';
import { DEMO_PROJECT_ID, DEMO_ORDER_ID } from './demo.js';

export const DATABASE_NAME = 'vidlanze-collaboration-v1';
export const MAX_MESSAGE_LENGTH = 10000;
export const MAX_NOTE_LENGTH = 4000;
const videoExtension = /\.(mp4|mov|webm|mkv|avi|m4v|mpeg|mpg|mxf|mts|m2ts|ogv)$/i;

export function summarizeOrders(orders, files) {
  const ordered = orders.reduce((sum, order) => sum + BigInt(order.quantity), 0n);
  // Legacy uploads have no deliveryQuantity and do not consume new orders.
  const delivered = files.reduce((sum, file) => sum + (file.kind === 'edited' && file.status !== 'rejected' ? BigInt(file.deliveryQuantity || '0') : 0n), 0n);
  return { ordered: ordered.toString(), delivered: delivered.toString(), pending: (ordered - delivered).toString() };
}

function readLedger(tx, projectId, done) {
  const result = { orders: [], files: [] };
  let remaining = 2;
  for (const name of ['orders', 'files']) {
    tx.objectStore(name).index('projectId').getAll(projectId).onsuccess = event => {
      result[name] = event.target.result;
      if (--remaining === 0) done(result);
    };
  }
}

export function validateUpload(file, kind, actor) {
  if (!['raw', 'edited'].includes(kind)) throw new Error('Sección de archivos inválida.');
  if (actor !== (kind === 'raw' ? 'client' : 'editor')) throw new Error(kind === 'raw' ? 'El material crudo lo sube el cliente.' : 'Las entregas editadas las sube el editor.');
  if (!(file instanceof Blob) || !file.name || file.size === 0) throw new Error('Selecciona un archivo con contenido.');
  if (!file.type.startsWith('video/') && !videoExtension.test(file.name) && !/\.zip$/i.test(file.name)) throw new Error('Selecciona un video o un paquete ZIP.');
}

export function readableStorageError(error) {
  if (error?.name === 'QuotaExceededError') return 'No queda espacio disponible en el navegador. El archivo no se guardó. Prueba con un archivo más pequeño o libera almacenamiento del navegador.';
  return error?.message || 'No se pudo guardar. Inténtalo de nuevo.';
}

export function createWorkspaceStore({ indexedDB, name = DATABASE_NAME, changed = () => {} }) {
  let connection;
  async function open() {
    if (!indexedDB) throw new Error('El navegador no permite guardar el chat y los videos.');
    if (!connection) {
      connection = new Promise((resolve, reject) => {
        const request = indexedDB.open(name, 2);
        request.onupgradeneeded = () => {
          const db = request.result;
          for (const store of ['messages', 'files', 'orders']) {
            if (!db.objectStoreNames.contains(store)) db.createObjectStore(store, { keyPath: 'id' }).createIndex('projectId', 'projectId');
          }
          if (!db.objectStoreNames.contains('blobs')) db.createObjectStore('blobs', { keyPath: 'id' });
        };
        request.onsuccess = () => { const db = request.result; db.onversionchange = () => { db.close(); connection = undefined; }; resolve(db); };
        request.onerror = () => { connection = undefined; reject(request.error); };
        request.onblocked = () => { connection = undefined; reject(new Error('Cierra otras pestañas antiguas de la aplicación y reintenta.')); };
      });
    }
    return connection;
  }
  async function transaction(stores, mode, work) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(stores, mode);
      let result, failure;
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(failure || tx.error || new Error('No se pudo completar el guardado.'));
      tx.onerror = () => {};
      const fail = error => { failure = error; tx.abort(); };
      try { work(tx, value => { result = value; }, fail); } catch (error) { fail(error); }
    });
  }
  const requireProject = projectId => { if (typeof projectId !== 'string' || !projectId) throw new Error('Proyecto inválido.'); };
  return {
    async seedDemo(projectId, entries) {
      if (projectId !== DEMO_PROJECT_ID) throw new Error('Los videos de prueba solo se cargan en el proyecto de ejemplo.');
      if (!Array.isArray(entries) || entries.length !== 12 || entries.filter(entry => entry.kind === 'raw').length !== 6 || entries.filter(entry => entry.kind === 'edited').length !== 6) throw new Error('El conjunto de videos de prueba está incompleto.');
      for (const entry of entries) {
        validateUpload(entry.file, entry.kind, entry.kind === 'raw' ? 'client' : 'editor');
        if (!['pending', 'approved', 'rejected'].includes(entry.status) || /\.zip$/i.test(entry.file.name)) throw new Error('Video de prueba inválido.');
      }
      const added = await transaction(['orders', 'files', 'blobs'], 'readwrite', (tx, done, fail) => {
        tx.objectStore('orders').get(DEMO_ORDER_ID).onsuccess = event => {
          if (event.target.result) { done(false); return; }
          readLedger(tx, projectId, ledger => {
            try {
              const before = summarizeOrders(ledger.orders, ledger.files).pending;
              const createdAt = new Date().toISOString();
              const delivered = entries.filter(entry => entry.kind === 'edited' && entry.status !== 'rejected').length;
              // Five pending sample videos, plus the deliveries already included in this fixture.
              const quantity = String(delivered + 5);
              tx.objectStore('orders').add({ id: DEMO_ORDER_ID, projectId, quantity, unitPriceCents: '1200', totalCents: totalCents(quantity, '1200'), before, after: (BigInt(before) + BigInt(quantity)).toString(), sequence: ledger.orders.length + 1, createdAt, demo: true });
              entries.forEach((entry, index) => {
                const file = entry.file, id = `${DEMO_ORDER_ID}:file:${index}`;
                tx.objectStore('files').add({ id, projectId, kind: entry.kind, actor: entry.kind === 'raw' ? 'client' : 'editor', name: file.name, type: file.type, size: file.size, isArchive: false, deliveryQuantity: entry.kind === 'edited' ? '1' : '0', status: entry.status, note: entry.note || '', reviewedAt: entry.status === 'pending' ? null : createdAt, createdAt, demo: true });
                tx.objectStore('blobs').add({ id, projectId, blob: file });
              });
              done(true);
            } catch (error) { fail(error); }
          });
        };
      });
      if (added) changed(projectId);
      return added;
    },
    async load(projectId) {
      requireProject(projectId);
      const data = await transaction(['messages', 'files', 'orders'], 'readonly', (tx, done) => {
        const result = { messages: [], files: [], orders: [] };
        tx.objectStore('messages').index('projectId').getAll(projectId).onsuccess = event => { result.messages = event.target.result; };
        tx.objectStore('files').index('projectId').getAll(projectId).onsuccess = event => { result.files = event.target.result; };
        tx.objectStore('orders').index('projectId').getAll(projectId).onsuccess = event => { result.orders = event.target.result; };
        done(result);
      });
      data.messages.sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
      data.files.sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id));
      data.orders.sort((a, b) => b.sequence - a.sequence);
      data.balance = summarizeOrders(data.orders, data.files);
      return data;
    },
    async placeOrder(projectId, actor, quantity, unitPriceCents, requestId) {
      requireProject(projectId);
      if (actor !== 'client') throw new Error('Solo el cliente puede hacer pedidos.');
      const valid = parseQuantity(quantity);
      if (!valid) throw new Error('El pedido debe incluir al menos un video y una cantidad entera.');
      const amount = totalCents(valid, unitPriceCents);
      if (typeof requestId !== 'string' || !requestId.trim()) throw new Error('Falta el identificador del pedido.');
      const order = await transaction(['orders', 'files'], 'readwrite', (tx, done, fail) => {
        const orders = tx.objectStore('orders');
        orders.get(requestId).onsuccess = event => {
          const existing = event.target.result;
          if (existing) {
            if (existing.projectId !== projectId || existing.quantity !== valid || existing.unitPriceCents !== unitPriceCents) fail(new Error('Este identificador ya pertenece a otro pedido.'));
            else done(existing);
            return;
          }
          readLedger(tx, projectId, ledger => {
            const before = summarizeOrders(ledger.orders, ledger.files).pending;
            const record = { id: requestId, projectId, quantity: valid, unitPriceCents, totalCents: amount, before, after: (BigInt(before) + BigInt(valid)).toString(), sequence: ledger.orders.length + 1, createdAt: new Date().toISOString() };
            orders.add(record); done(record);
          });
        };
      });
      changed(projectId); return order;
    },
    async sendMessage(projectId, actor, text) {
      requireProject(projectId);
      if (!['client', 'editor'].includes(actor)) throw new Error('Remitente inválido.');
      if (typeof text !== 'string' || !text.trim() || text.trim().length > MAX_MESSAGE_LENGTH) throw new Error(`Escribe un mensaje de hasta ${MAX_MESSAGE_LENGTH} caracteres.`);
      const message = { id: crypto.randomUUID(), projectId, actor, text: text.trim(), createdAt: new Date().toISOString() };
      await transaction(['messages'], 'readwrite', (tx, done) => { tx.objectStore('messages').add(message); done(message); });
      changed(projectId); return message;
    },
    async addFile(projectId, kind, actor, file, archiveQuantity) {
      requireProject(projectId); validateUpload(file, kind, actor);
      const isArchive = /\.zip$/i.test(file.name);
      const deliveryQuantity = kind === 'raw' ? '0' : isArchive ? parseQuantity(archiveQuantity) : '1';
      if (!deliveryQuantity) throw new Error('Indica cuántos videos editados contiene el ZIP.');
      const record = { id: crypto.randomUUID(), projectId, kind, actor, name: file.name, type: file.type, size: file.size, isArchive, deliveryQuantity, createdAt: new Date().toISOString(), status: 'pending', note: '', reviewedAt: null };
      // Delivery, blob and balance validation share one transaction, including across tabs.
      await transaction(['files', 'blobs', 'orders'], 'readwrite', (tx, done, fail) => {
        const save = () => {
          try {
            tx.objectStore('files').add(record);
            tx.objectStore('blobs').add({ id: record.id, projectId, blob: file });
            done(record);
          } catch (error) { fail(error); }
        };
        if (kind === 'raw') save();
        else readLedger(tx, projectId, ledger => {
          const pending = summarizeOrders(ledger.orders, ledger.files).pending;
          if (BigInt(deliveryQuantity) > BigInt(pending)) { fail(new Error(`La entrega supera los ${pending} videos pendientes. El cliente debe hacer un pedido antes de entregar más videos.`)); return; }
          save();
        });
      });
      changed(projectId); return record;
    },
    async getBlob(projectId, fileId) {
      requireProject(projectId);
      return transaction(['blobs'], 'readonly', (tx, done, fail) => {
        tx.objectStore('blobs').get(fileId).onsuccess = event => {
          const record = event.target.result;
          if (!record || record.projectId !== projectId) fail(new Error('Este archivo no pertenece al proyecto.'));
          else done(record.blob);
        };
      });
    },
    async reviewFile(projectId, fileId, actor, status, note) {
      requireProject(projectId);
      if (actor !== 'client') throw new Error('Solo el cliente puede revisar una entrega.');
      if (status !== null && !['approved', 'rejected'].includes(status)) throw new Error('Estado de revisión inválido.');
      if (typeof note !== 'string' || note.length > MAX_NOTE_LENGTH) throw new Error(`La nota admite hasta ${MAX_NOTE_LENGTH} caracteres.`);
      const record = await transaction(['files', 'orders'], 'readwrite', (tx, done, fail) => {
        const store = tx.objectStore('files');
        store.get(fileId).onsuccess = event => {
          const file = event.target.result;
          if (!file || file.projectId !== projectId || file.kind !== 'edited') { fail(new Error('La entrega no pertenece a este proyecto o no es un video editado.')); return; }
          const next = { ...file, status: status ?? file.status, note: note.trim(), reviewedAt: new Date().toISOString() };
          readLedger(tx, projectId, ledger => {
            const files = ledger.files.map(item => item.id === next.id ? next : item);
            if (BigInt(summarizeOrders(ledger.orders, files).pending) < 0n) { fail(new Error('No quedan videos pendientes para volver a aceptar esta entrega. Revisa las entregas que ya cubren el pedido.')); return; }
            store.put(next); done(next);
          });
        };
      });
      changed(projectId); return record;
    },
    async close() { if (connection) (await connection).close(); connection = undefined; },
  };
}
