import { create } from "zustand";
import { PRODUCT_TTL_MS } from "@/constants/api";
import { fetchProductsByIds } from "@/services/productService";
import { locationParams } from "@/utils/catalog";

// Browser-side product cache keyed by id, scoped to one delivery location.
// Lookups made in the same tick are merged into a single request.
export const useProductStore = create(() => ({ scope: null, byId: {}, missing: {}, failed: {} }));

export const scopeOf = (location) => {
  const { lat, lng } = locationParams(location);
  return lat ? `${lat},${lng}` : "none";
};

let queue = new Set();
let pending = new Set();
let loadedAt = new Map();
let current = null;

function enterScope(location) {
  const scope = scopeOf(location);
  if (scope === current) return scope;
  current = scope;
  queue = new Set();
  pending = new Set();
  loadedAt = new Map();
  useProductStore.setState({ scope, byId: {}, missing: {}, failed: {} });
  return scope;
}

export function forgetProducts() {
  loadedAt = new Map();
}

export function rememberProducts(products, location) {
  enterScope(location);
  if (!products.length) return;
  const now = Date.now();
  const patch = {};
  for (const p of products) {
    patch[p.id] = p;
    loadedAt.set(p.id, now);
  }
  useProductStore.setState((s) => ({ byId: { ...s.byId, ...patch } }));
}

async function flush(scope, location) {
  if (scope !== current) return;
  const ids = [...queue];
  queue = new Set();
  if (!ids.length) return;
  try {
    const products = await fetchProductsByIds(ids, { location });
    if (scope !== current) return;
    rememberProducts(products, location);
    const found = new Set(products.map((p) => p.id));
    const gone = ids.filter((id) => !found.has(id));
    if (gone.length) {
      gone.forEach((id) => loadedAt.set(id, Date.now()));
      useProductStore.setState((s) => ({ missing: { ...s.missing, ...Object.fromEntries(gone.map((id) => [id, true])) } }));
    }
  } catch {
    if (scope !== current) return;
    useProductStore.setState((s) => ({ failed: { ...s.failed, ...Object.fromEntries(ids.map((id) => [id, true])) } }));
  } finally {
    if (scope === current) ids.forEach((id) => pending.delete(id));
  }
}

export function loadProducts(ids, location) {
  const scope = enterScope(location);
  const now = Date.now();
  const fresh = ids.filter((id) => !pending.has(id) && !(now - (loadedAt.get(id) || 0) < PRODUCT_TTL_MS));
  if (!fresh.length) return;

  const { failed } = useProductStore.getState();
  if (fresh.some((id) => failed[id])) {
    const next = { ...failed };
    fresh.forEach((id) => delete next[id]);
    useProductStore.setState({ failed: next });
  }

  const scheduled = queue.size > 0;
  for (const id of fresh) {
    queue.add(id);
    pending.add(id);
  }
  if (!scheduled) setTimeout(() => flush(scope, location), 10);
}
