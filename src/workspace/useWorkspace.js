import { useCallback, useEffect, useRef, useState } from 'react';
import { createWorkspaceStore, readableStorageError } from './store.js';
import { ensureDemoWorkspace } from './demo.js';

const listeners = new Set();
const notify = projectId => listeners.forEach(listener => listener(projectId));
const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('vidlanze-collaboration-v1') : null;
if (channel) channel.onmessage = event => { if (typeof event.data === 'string') notify(event.data); };
export const workspaceStore = createWorkspaceStore({ indexedDB: window.indexedDB, changed: projectId => { notify(projectId); channel?.postMessage(projectId); } });

export function useWorkspace(projectId) {
  const [data, setData] = useState({ messages: [], files: [], orders: [], balance: { ordered: '0', delivered: '0', pending: '0' } });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const sequence = useRef(0);
  const refresh = useCallback(async () => {
    const request = ++sequence.current;
    try {
      await ensureDemoWorkspace(workspaceStore, projectId);
      const result = await workspaceStore.load(projectId);
      if (request === sequence.current) { setData(result); setError(''); }
    } catch (reason) { if (request === sequence.current) setError(readableStorageError(reason)); }
    finally { if (request === sequence.current) setLoading(false); }
  }, [projectId]);
  useEffect(() => {
    refresh();
    const listener = changedId => { if (changedId === projectId) refresh(); };
    const focus = () => refresh();
    listeners.add(listener); window.addEventListener('focus', focus);
    return () => { sequence.current++; listeners.delete(listener); window.removeEventListener('focus', focus); };
  }, [projectId, refresh]);
  return { ...data, loading, error, refresh };
}
