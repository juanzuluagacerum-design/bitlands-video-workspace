import test from 'node:test';
import assert from 'node:assert/strict';
import { formatMoney, matchRoute, parseQuantity, parseRate, projectUrl, totalCents } from '../src/domain.js';
import { createRepository, seedProjects, STORAGE_PREFIX } from '../src/repository.js';

test('12 USD per video: 1 = 12, 2 = 24, 1000 = 12000', () => {
  assert.equal(formatMoney(totalCents('1', '1200')), '$12.00');
  assert.equal(formatMoney(totalCents('2', '1200')), '$24.00');
  assert.equal(formatMoney(totalCents('1000', '1200')), '$12,000.00');
});

test('large quantities remain exact beyond the Number safe-integer limit', () => {
  assert.equal(totalCents('9007199254740993', '1200'), '10808639105689191600');
  assert.equal(formatMoney('10808639105689191600'), '$108,086,391,056,891,916.00');
  const huge = '1' + '0'.repeat(200);
  assert.equal(totalCents(huge, '1200'), '12' + '0'.repeat(202));
});

test('cents are exact for fractional editor rates', () => {
  assert.equal(parseRate('12.35'), '1235');
  assert.equal(parseRate('12,35'), '1235');
  assert.equal(formatMoney(totalCents('1000', '1235')), '$12,350.00');
  assert.equal(formatMoney(totalCents('3', '10')), '$0.30');
});

test('quantity validation rejects empty, zero, negative, fractional and exponential input', () => {
  for (const value of ['', ' ', '0', '-1', '1.5', '1,5', '1e3', 'Infinity', 'NaN', 'abc', '1,000', null, 1000]) assert.equal(parseQuantity(value), null, String(value));
  assert.equal(parseQuantity('0002'), '2');
  assert.equal(parseQuantity(' 1000 '), '1000');
});

test('rate validation does not silently round or accept an invalid tariff', () => {
  for (const value of ['', '0', '-12', '1.234', '1e3', 'Infinity', null]) assert.equal(parseRate(value), null, String(value));
  assert.equal(parseRate('0.01'), '1');
  assert.equal(parseRate('12.5'), '1250');
  assert.throws(() => totalCents('0', '1200'), RangeError);
  assert.throws(() => totalCents('1', '-1200'), RangeError);
});

test('each project has a URL and unknown paths are not silently routed to a project', () => {
  assert.deepEqual(matchRoute('/dashboard/projects'), { page: 'projects' });
  assert.deepEqual(matchRoute('/'), { page: 'projects' });
  assert.deepEqual(matchRoute(projectUrl('gaming-editor')), { page: 'workspace', id: 'gaming-editor' });
  assert.deepEqual(matchRoute(projectUrl('another-project')), { page: 'workspace', id: 'another-project' });
  assert.deepEqual(matchRoute('/dashboard/projects/%E0%A4%A'), { page: 'not-found' });
  assert.deepEqual(matchRoute('/dashboard/projects/foo/bar'), { page: 'not-found' });
});

function memoryStorage() {
  const values = new Map();
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
}

test('editing project A does not change project B and survives a fresh repository instance', () => {
  const storage = memoryStorage();
  const repo = createRepository(storage);
  repo.saveQuantity('project-a', '1000');
  assert.equal(repo.getQuantity('project-b'), '1');
  repo.saveQuantity('project-b', '7');
  const reloaded = createRepository(storage);
  assert.equal(reloaded.getQuantity('project-a'), '1000');
  assert.equal(reloaded.getQuantity('project-b'), '7');
  assert.throws(() => repo.saveQuantity('project-a', '0'));
  assert.equal(reloaded.getQuantity('project-a'), '1000');
});

test('new projects keep their separate editor tariff after reload', () => {
  const storage = memoryStorage();
  const repo = createRepository(storage);
  repo.saveProjects([...seedProjects, { ...seedProjects[0], id: 'other', title: 'Otro proyecto', unitPriceCents: '2550' }]);
  const projects = createRepository(storage).listProjects();
  assert.equal(projects.length, 2);
  assert.equal(totalCents('2', projects[0].unitPriceCents), '2400');
  assert.equal(totalCents('2', projects[1].unitPriceCents), '5100');
});

test('corrupted storage is reported, not silently overwritten', () => {
  const storage = memoryStorage();
  storage.setItem(STORAGE_PREFIX + 'projects', '{bad json');
  const repo = createRepository(storage);
  assert.throws(() => repo.listProjects());
  assert.equal(storage.getItem(STORAGE_PREFIX + 'projects'), '{bad json');
  storage.setItem(STORAGE_PREFIX + 'quantity:gaming-editor', '"-1"');
  assert.throws(() => repo.getQuantity('gaming-editor'));
});

test('storage access failures propagate for a visible error in the UI', () => {
  const repo = createRepository({ getItem() { throw new Error('blocked'); }, setItem() { throw new Error('quota'); } });
  assert.throws(() => repo.getQuantity('a'), /blocked/);
  assert.throws(() => repo.saveQuantity('a', '1000'), /quota/);
});

test('duplicate project IDs and invalid project records are rejected', () => {
  const repo = createRepository(memoryStorage());
  assert.throws(() => repo.saveProjects([...seedProjects, ...seedProjects]));
  assert.throws(() => repo.saveProjects([{ ...seedProjects[0], unitPriceCents: '-1' }]));
});

test('the repository never mutates the reference project', () => {
  const repo = createRepository(memoryStorage());
  repo.listProjects()[0].title = 'Changed';
  assert.equal(repo.listProjects()[0].title, seedProjects[0].title);
});
