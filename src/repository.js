import { parseQuantity } from './domain.js';

export const STORAGE_PREFIX = 'vidlanze-workspaces:v1:';
export const seedProjects = [{
  id: 'gaming-editor',
  title: '¡Buscamos EDITOR DE VIDEO especializado en GAMING!',
  editor: 'duvian henao',
  unitPriceCents: '1200',
  status: 'completed',
  createdAt: '2026-12-01T12:00:00.000Z',
  deliveryDate: '2026-12-03',
  investedCents: '6000',
  brief: 'Edición de videos especializados en gaming.',
}];

function validProject(project) {
  return project && typeof project.id === 'string' && project.id.length > 0 &&
    typeof project.title === 'string' && project.title.trim().length > 0 &&
    typeof project.editor === 'string' && project.editor.trim().length > 0 &&
    typeof project.unitPriceCents === 'string' && /^\d+$/.test(project.unitPriceCents) && BigInt(project.unitPriceCents) > 0n &&
    ['briefing', 'editing', 'review', 'completed'].includes(project.status) &&
    typeof project.createdAt === 'string' && !Number.isNaN(Date.parse(project.createdAt)) &&
    typeof project.brief === 'string' &&
    typeof project.investedCents === 'string' && /^\d+$/.test(project.investedCents) &&
    (project.deliveryDate === null || (typeof project.deliveryDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(project.deliveryDate)));
}

/** Replace this adapter with the application's authenticated API at integration. */
export function createRepository(storage) {
  const read = (key) => {
    const text = storage.getItem(STORAGE_PREFIX + key);
    return text === null ? null : JSON.parse(text);
  };
  return {
    listProjects() {
      const data = read('projects');
      if (data === null) return structuredClone(seedProjects);
      if (!Array.isArray(data) || !data.every(validProject) || new Set(data.map(p => p.id)).size !== data.length) {
        throw new Error('Los proyectos guardados no tienen un formato válido.');
      }
      return data;
    },
    saveProjects(projects) {
      if (!Array.isArray(projects) || !projects.every(validProject) || new Set(projects.map(p => p.id)).size !== projects.length) throw new Error('Proyecto inválido.');
      storage.setItem(STORAGE_PREFIX + 'projects', JSON.stringify(projects));
    },
    getQuantity(projectId) {
      const saved = read(`quantity:${projectId}`);
      if (saved === null) return '1';
      const quantity = parseQuantity(saved);
      if (quantity === null) throw new Error('La cantidad guardada no es válida.');
      return quantity;
    },
    saveQuantity(projectId, value) {
      const quantity = parseQuantity(value);
      if (!quantity) throw new Error('Cantidad inválida.');
      storage.setItem(STORAGE_PREFIX + `quantity:${projectId}`, JSON.stringify(quantity));
      return quantity;
    },
  };
}
