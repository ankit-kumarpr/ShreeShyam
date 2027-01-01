import { useEffect } from "react";
import { create } from "zustand";
import { addressApi } from "@/services/customerService";
import { useAuthStore } from "./authStore";

const initial = { owner: null, items: [], status: "idle", error: "" };
export const useAddressStore = create(() => initial);

const sort = (items) => [...items].sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || new Date(b.createdAt) - new Date(a.createdAt));

export async function loadAddresses(owner) {
  const same = useAddressStore.getState().owner === owner;
  useAddressStore.setState({ ...(same ? {} : initial), owner, status: same ? useAddressStore.getState().status : "loading", error: "" });
  try {
    const items = await addressApi.list();
    if (useAddressStore.getState().owner === owner) useAddressStore.setState({ items, status: "ready" });
  } catch (error) {
    if (useAddressStore.getState().owner === owner) useAddressStore.setState({ status: "error", error: error.message });
  }
}

const upsert = (saved) =>
  useAddressStore.setState((s) => ({
    items: sort([saved, ...s.items.filter((a) => a.id !== saved.id).map((a) => (saved.isDefault ? { ...a, isDefault: false } : a))]),
  }));

export async function saveAddress(id, body) {
  const saved = id ? await addressApi.update(id, body) : await addressApi.create(body);
  upsert(saved);
  return saved;
}

export const setDefaultAddress = async (id) => upsert(await addressApi.setDefault(id));

export async function deleteAddress(id) {
  const { defaultAddressId } = await addressApi.remove(id);
  useAddressStore.setState((s) => ({
    items: sort(s.items.filter((a) => a.id !== id).map((a) => (a.id === defaultAddressId ? { ...a, isDefault: true } : a))),
  }));
}

useAuthStore.subscribe((s) => {
  const { owner } = useAddressStore.getState();
  if (owner && s.user?.id !== owner) useAddressStore.setState(initial);
});

export function useAddresses() {
  const owner = useAuthStore((s) => s.user?.id);
  const store = useAddressStore();
  useEffect(() => {
    if (owner) loadAddresses(owner);
  }, [owner]);
  const mine = store.owner === owner;
  return {
    addresses: mine ? store.items : initial.items,
    loading: !mine || store.status === "loading" || store.status === "idle",
    error: mine && store.status === "error" ? store.error : "",
    retry: () => {
      useAddressStore.setState({ status: "loading" });
      loadAddresses(owner);
    },
  };
}
