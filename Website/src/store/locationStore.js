import { STORAGE_KEYS } from "@/constants/commerce";
import { createPersistedStore } from "./persist";

export const useLocationStore = createPersistedStore(
  STORAGE_KEYS.location,
  (set) => ({
    location: null,
    pickerOpen: false,
    setLocation: (location) => set({ location, pickerOpen: false }),
    openPicker: () => set({ pickerOpen: true }),
    closePicker: () => set({ pickerOpen: false }),
  }),
  ({ location }) => ({ location }),
);

export const openLocationPicker = () => useLocationStore.getState().openPicker();
