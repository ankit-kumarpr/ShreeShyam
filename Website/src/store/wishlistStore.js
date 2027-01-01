import { STORAGE_KEYS } from "@/constants/commerce";
import { createPersistedStore } from "./persist";

export const useWishlistStore = createPersistedStore(STORAGE_KEYS.wishlist, (set, get) => ({
  ids: [],
  owner: null,
  pendingMerge: [],
  toggle: (id) => {
    const saved = get().ids.includes(id);
    set((s) => ({ ids: saved ? s.ids.filter((x) => x !== id) : [id, ...s.ids] }));
    return !saved;
  },
  remove: (id) => set((s) => ({ ids: s.ids.filter((x) => x !== id) })),
  removeMany: (ids) => set((s) => ({ ids: s.ids.filter((x) => !ids.includes(x)) })),
  clear: () => set({ ids: [] }),
}));
