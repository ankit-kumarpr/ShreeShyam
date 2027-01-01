import { STORAGE_KEYS } from "@/constants/commerce";
import { createPersistedStore } from "./persist";

// Guest browsing preferences. Sign-in state lives in authStore.
export const useSessionStore = createPersistedStore(STORAGE_KEYS.session, (set) => ({
  recentSearches: [],
  addSearch: (q) =>
    set((s) => ({ recentSearches: [q, ...s.recentSearches.filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 5) })),
  clearSearches: () => set({ recentSearches: [] }),
}));
