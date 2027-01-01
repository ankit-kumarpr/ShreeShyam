// Keeps the local cart and wishlist in step with the signed-in customer's account.
// Edits apply locally at once; a short debounce then sends only the difference.
import { create } from "zustand";
import { STORAGE_KEYS } from "@/constants/commerce";
import { cartApi, wishlistApi } from "@/services/customerService";
import { fetchProductsByIds, variantLabel } from "@/services/productService";
import { toImageSrc } from "@/utils/image";
import { lineKey, useCartStore } from "./cartStore";
import { useLocationStore } from "./locationStore";
import { rememberProducts, scopeOf, useProductStore } from "./productStore";
import { toast } from "./uiStore";
import { useWishlistStore } from "./wishlistStore";

export const useSyncStore = create(() => ({ error: false, ready: false }));

const DEBOUNCE_MS = 350;
let generation = 0;

const location = () => useLocationStore.getState().location;
const newMergeId = () => `web-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;

// One resource (cart or wishlist) with a serialized push loop.
function createSyncer({ store, signature, pull, push, apply }) {
  let server = null;
  let timer = null;
  let running = null;
  let applying = false;
  let stale = false;

  const write = (value) => {
    applying = true;
    try { apply(value); } finally { applying = false; }
  };

  const run = (task) => {
    const gen = generation;
    const job = (running || Promise.resolve())
      .then(() => (gen === generation ? task(gen) : undefined))
      .then(() => { if (gen === generation) useSyncStore.setState({ error: false }); })
      .catch((error) => {
        if (gen !== generation) return;
        if (error.status >= 400 && error.status < 500 && error.status !== 401 && error.status !== 429) {
          toast(error.message, { type: "error" });
          return pull().then((fresh) => { if (gen === generation) { server = fresh; stale = false; write(fresh); } }).catch(() => {});
        }
        if (error.status !== 401) useSyncStore.setState({ error: true });
      })
      .finally(() => { if (running === job) running = null; });
    running = job;
    return job;
  };

  const flush = () => {
    clearTimeout(timer);
    timer = null;
    return run(async (gen) => {
      if (!server) {
        const fresh = await pull();
        if (gen !== generation) return;
        server = fresh;
        write(fresh);
        return;
      }
      if (stale) {
        // A failed push may have half-applied, so diff against the real server state.
        const fresh = await pull();
        if (gen !== generation) return;
        server = fresh;
        stale = false;
      }
      const sent = signature(store.getState());
      stale = true;
      const next = await push(server, store.getState());
      if (gen !== generation) return;
      stale = false;
      server = next;
      // Newer local edits win; their own flush is already scheduled.
      if (signature(store.getState()) === sent) write(next);
    });
  };

  store.subscribe((state, prev) => {
    if (applying || !state.owner || state.owner !== prev.owner) return;
    if (signature(state) === signature(prev)) return;
    clearTimeout(timer);
    timer = setTimeout(flush, DEBOUNCE_MS);
  });

  const load = () => run(async (gen) => {
      const fresh = await pull();
      if (gen !== generation) return;
      server = fresh;
      stale = false;
      if (!timer) write(fresh);
  });

  return {
    flush,
    load,
    refresh: () => (timer ? flush() : running ? running.then(load) : load()),
    // Mirrors what another tab saved without pushing it again.
    async adopt() {
      if (timer || running) return;
      applying = true;
      try { await store.persist.rehydrate(); } finally { applying = false; }
      if (store.getState().owner && server) stale = true;
    },
    settle: () => (timer ? flush() : running || Promise.resolve()),
    reset: () => { clearTimeout(timer); timer = null; running = null; server = null; stale = false; },
  };
}

// ---- Cart ----

// The cart API knows about stock held by this customer's own unpaid order.
function withLineStock(product, line) {
  if (product.availability || line.available === undefined) return product;
  const stock = line.available ? line.stock : 0;
  return { ...product, variants: product.variants.map((v) => (v.id === line.variantId ? { ...v, stock } : v)) };
}

export const cartSignature = (s) => s.items.map((i) => `${i.key}=${i.qty}`).sort().join("|");

function fallbackProduct(line) {
  const variant = {
    id: line.variantId,
    label: variantLabel({ name: line.variantName, quantity: line.packQuantity, unit: line.unit }),
    price: line.price,
    mrp: line.mrp,
    stock: line.available ? line.stock : 0,
    maxQty: line.maxQuantity || 10,
    image: null,
  };
  return {
    id: line.productId, slug: "", name: line.name, brand: line.brand, categoryId: "", categoryName: line.brand || "",
    image: toImageSrc(line.image, 400), gallery: [], attributes: [], variants: [variant],
    defaultVariant: variant.id, stock: variant.stock, availability: null,
  };
}

// Resolves every cart product in one batched request.
async function withProducts(cart) {
  const where = location();
  const cached = useProductStore.getState();
  const known = cached.scope === scopeOf(where) ? cached.byId : {};
  const missing = cart.items.map((i) => i.productId).filter((id) => !known[id]);
  const fetched = missing.length ? await fetchProductsByIds(missing, { location: where }) : [];
  if (fetched.length) rememberProducts(fetched, where);
  const byId = { ...known, ...Object.fromEntries(fetched.map((p) => [p.id, p])) };
  return {
    bill: { totals: cart.totals, charges: cart.charges, signature: cart.items.map((i) => `${lineKey(i.productId, i.variantId)}=${i.quantity}`).sort().join("|") },
    lines: cart.items.map((line) => ({
      key: lineKey(line.productId, line.variantId),
      itemId: line.itemId,
      productId: line.productId,
      variantId: line.variantId,
      qty: line.quantity,
      product: withLineStock(byId[line.productId] || fallbackProduct(line), line),
    })),
  };
}

const cartSync = createSyncer({
  store: useCartStore,
  signature: cartSignature,
  async pull() {
    const { pendingMerge } = useCartStore.getState();
    if (!pendingMerge) return withProducts(await cartApi.get(location()));
    const cart = await cartApi.merge(pendingMerge.items, pendingMerge.mergeId, location());
    useCartStore.setState({ pendingMerge: null });
    const skipped = cart.summary?.skipped?.length || 0;
    if (skipped) toast(`${skipped} cart ${skipped === 1 ? "item is" : "items are"} no longer available`, { type: "error" });
    return withProducts(cart);
  },
  async push(server, { items }) {
    const where = location();
    const remote = new Map(server.lines.map((l) => [l.key, l]));
    const local = new Map(items.map((i) => [i.key, i]));
    let cart = null;

    if (!items.length && remote.size) return withProducts(await cartApi.clear(where));
    for (const line of remote.values()) {
      if (!local.has(line.key)) cart = await cartApi.remove(line.itemId, where);
    }
    for (const item of items) {
      const line = remote.get(item.key);
      if (!line) cart = await cartApi.add(item.productId, item.variantId, item.qty, where);
      else if (line.qty !== item.qty) cart = await cartApi.update(line.itemId, item.qty, where);
    }
    return cart ? withProducts(cart) : server;
  },
  apply: ({ lines, bill }) => useCartStore.setState({ items: lines, bill }),
});

// ---- Wishlist ----

const wishlistSync = createSyncer({
  store: useWishlistStore,
  signature: (s) => [...s.ids].sort().join(","),
  async pull() {
    const { pendingMerge } = useWishlistStore.getState();
    if (!pendingMerge?.length) return (await wishlistApi.get()).productIds;
    const { productIds } = await wishlistApi.merge(pendingMerge);
    useWishlistStore.setState({ pendingMerge: [] });
    return productIds;
  },
  async push(server, { ids }) {
    const remote = new Set(server);
    const local = new Set(ids);
    const added = ids.filter((id) => !remote.has(id));
    const removed = server.filter((id) => !local.has(id));
    if (!added.length && !removed.length) return server;
    if (!ids.length) return (await wishlistApi.clear()).productIds;

    let result;
    if (added.length === 1) result = await wishlistApi.add(added[0]);
    else if (added.length) result = await wishlistApi.merge(added);
    for (const id of removed) result = await wishlistApi.remove(id);
    return result.productIds;
  },
  // The API stores oldest first; the site shows newest first.
  apply: (ids) => useWishlistStore.setState({ ids: [...ids].reverse() }),
});

// ---- Lifecycle ----

export function attachCustomer(owner, { claimGuest = true } = {}) {
  const cart = useCartStore.getState();
  const wish = useWishlistStore.getState();
  if ((cart.owner && cart.owner !== owner) || (wish.owner && wish.owner !== owner)) detachCustomer();

  if (!useCartStore.getState().owner) {
    const items = cart.owner || !claimGuest ? [] : cart.items.map((i) => ({ productId: i.productId, variantId: i.variantId, quantity: i.qty }));
    useCartStore.setState({ owner, pendingMerge: items.length ? { mergeId: newMergeId(), items } : null });
  }
  if (!useWishlistStore.getState().owner) {
    useWishlistStore.setState({ owner, pendingMerge: wish.owner || !claimGuest ? [] : [...wish.ids].reverse() });
  }
  const gen = generation;
  return Promise.all([cartSync.load(), wishlistSync.load()]).then(() => {
    if (gen === generation) useSyncStore.setState({ ready: true });
    return !useSyncStore.getState().error;
  });
}

export function detachCustomer() {
  generation += 1;
  cartSync.reset();
  wishlistSync.reset();
  useSyncStore.setState({ error: false, ready: false });
  if (useCartStore.getState().owner) useCartStore.setState({ owner: null, pendingMerge: null, items: [], couponCode: null, bill: null });
  if (useWishlistStore.getState().owner) useWishlistStore.setState({ owner: null, pendingMerge: [], ids: [] });
}

export const adoptFromOtherTab = (key) => (key === STORAGE_KEYS.cart ? cartSync : wishlistSync).adopt();

export const flushCustomerSync = () => Promise.all([cartSync.settle(), wishlistSync.settle()]);
// Pushes pending edits and reports whether the server cart matches.
export async function settleCart() {
  await cartSync.settle();
  if (useSyncStore.getState().error) await cartSync.flush();
  return !useSyncStore.getState().error;
}

// Pending local edits are pushed first; that push already returns the fresh cart.
export const reloadCart = () => cartSync.refresh();

export const retryCustomerSync = () => Promise.all([cartSync.flush(), wishlistSync.flush()]);
