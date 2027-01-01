import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

const registry = [];

// Stores skip automatic hydration so the first client render matches the
// server HTML. <StoreHydrator /> rehydrates them after mount.
export function createPersistedStore(name, initializer, partialize) {
  const store = create(
    persist(initializer, {
      name,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      ...(partialize && { partialize }),
    }),
  );
  registry.push(store);
  return store;
}

export const useHydration = create(() => ({ hydrated: false }));

export function hydrateStores() {
  if (useHydration.getState().hydrated) return false;
  registry.forEach((store) => store.persist.rehydrate());
  useHydration.setState({ hydrated: true });
  return true;
}
