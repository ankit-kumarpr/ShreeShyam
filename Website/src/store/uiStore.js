import { create } from "zustand";

let toastId = 0;

export const useUiStore = create((set, get) => ({
  toasts: [],
  dialog: null,
  cartPulse: 0,

  notify: (message, { type = "success", action } = {}) => {
    const id = ++toastId;
    set((s) => ({ toasts: [...s.toasts.slice(-2), { id, message, type, action }] }));
    setTimeout(() => get().dismiss(id), 3200);
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  confirm: (options) =>
    new Promise((resolve) => {
      set({
        dialog: {
          ...options,
          resolve: (result) => {
            set({ dialog: null });
            resolve(result);
          },
        },
      });
    }),

  pulseCart: () => set((s) => ({ cartPulse: s.cartPulse + 1 })),
}));

export const toast = (message, options) => useUiStore.getState().notify(message, options);
export const confirmDialog = (options) => useUiStore.getState().confirm(options);
