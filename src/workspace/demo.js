// Only the screenshot's example project gets sample content. New projects stay empty.
export const DEMO_PROJECT_ID = 'gaming-editor';
export const DEMO_ORDER_ID = 'sample-videos:gaming-editor:v1';
const pending = new WeakMap();

export async function ensureDemoWorkspace(store, projectId) {
  if (projectId !== DEMO_PROJECT_ID) return;
  if (!pending.has(store)) {
    const operation = (async () => {
      const current = await store.load(projectId);
      if (current.orders.some(order => order.id === DEMO_ORDER_ID)) return;
      const entries = await Promise.all(['raw', 'edited'].flatMap(kind => Array.from({ length: 6 }, async (_, index) => {
        const number = String(index + 1).padStart(2, '0');
        const name = `demo-${kind}-${number}.webm`;
        const response = await fetch(`/demo/${name}`);
        if (!response.ok) throw new Error('No se pudieron cargar los videos de prueba. Reintenta la carga.');
        const blob = await response.blob();
        return { kind, file: new File([blob], name, { type: 'video/webm' }),
          status: kind === 'edited' && index === 1 ? 'approved' : kind === 'edited' && index === 2 ? 'rejected' : 'pending',
          note: kind === 'edited' && index === 1 ? 'Ejemplo de prueba: aprobado, el ritmo y los subtítulos están bien.' : kind === 'edited' && index === 2 ? 'Ejemplo de prueba: agrega subtítulos y ajusta el audio antes de volver a entregar.' : '' };
      })));
      await store.seedDemo(projectId, entries);
    })();
    pending.set(store, operation);
    operation.catch(() => pending.delete(store));
  }
  await pending.get(store);
}
