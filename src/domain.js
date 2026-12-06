/** Quantities and cents cross the storage/API boundary as decimal strings.
 * BigInt keeps large orders exact; never convert money or quantity to Number. */
export function parseQuantity(value) {
  if (typeof value !== 'string' || !/^\d+$/.test(value.trim())) return null;
  const quantity = BigInt(value.trim());
  return quantity >= 1n ? quantity.toString() : null;
}

export function parseRate(value) {
  if (typeof value !== 'string' || !/^\d+(?:[.,]\d{1,2})?$/.test(value.trim())) return null;
  const [whole, decimal = ''] = value.trim().replace(',', '.').split('.');
  const cents = BigInt(whole) * 100n + BigInt(decimal.padEnd(2, '0'));
  return cents > 0n ? cents.toString() : null;
}

export function totalCents(quantity, unitPriceCents) {
  const validQuantity = parseQuantity(quantity);
  if (!validQuantity || typeof unitPriceCents !== 'string' || !/^\d+$/.test(unitPriceCents) || BigInt(unitPriceCents) < 1n) {
    throw new RangeError('La cantidad y la tarifa deben ser enteros positivos.');
  }
  return (BigInt(validQuantity) * BigInt(unitPriceCents)).toString();
}

export function formatMoney(cents) {
  const value = BigInt(cents);
  return `$${(value / 100n).toLocaleString('en-US')}.${(value % 100n).toString().padStart(2, '0')}`;
}

export const formatQuantity = (value) => BigInt(value).toLocaleString('es-CO');
export const projectUrl = (id) => `/dashboard/projects/${encodeURIComponent(id)}`;

export function matchRoute(pathname) {
  if (pathname === '/' || /^\/dashboard\/projects\/?$/.test(pathname)) return { page: 'projects' };
  const match = pathname.match(/^\/dashboard\/projects\/([^/]+)\/?$/);
  if (!match) return { page: 'not-found' };
  try { return { page: 'workspace', id: decodeURIComponent(match[1]) }; }
  catch { return { page: 'not-found' }; }
}
