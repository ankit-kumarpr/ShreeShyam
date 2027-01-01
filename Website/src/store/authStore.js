import { STORAGE_KEYS } from "@/constants/commerce";
import { onSessionExpired } from "@/services/api/customerClient";
import * as authApi from "@/services/authService";
import { useCartStore } from "./cartStore";
import { adoptFromOtherTab, attachCustomer, detachCustomer, flushCustomerSync } from "./customerSync";
import { createPersistedStore } from "./persist";
import { toast } from "./uiStore";
import { useWishlistStore } from "./wishlistStore";

// `user` is a cached profile for instant rendering; tokens live in customerClient.
export const useAuthStore = createPersistedStore(
  STORAGE_KEYS.auth,
  () => ({ user: null, isLoggedIn: false, pendingSetup: null, activatedEmail: "", expired: false, signingOut: false }),
  ({ user, isLoggedIn, pendingSetup }) => ({ user, isLoggedIn, pendingSetup }),
);

const set = useAuthStore.setState;
const get = useAuthStore.getState;

const enter = (user) => {
  // Claim the cart first so other tabs see the same pending merge.
  const synced = attachCustomer(user.id);
  set({ user, isLoggedIn: true, expired: false, activatedEmail: "" });
  return synced;
};

const leave = (extra) => {
  detachCustomer();
  set({ user: null, isLoggedIn: false, ...extra });
};

export async function restoreSession() {
  onSessionExpired(() => {
    if (get().signingOut) return;
    const wasSignedIn = get().isLoggedIn;
    leave({ expired: wasSignedIn });
    if (wasSignedIn) toast("Your session has expired. Please log in again.", { type: "error" });
  });

  // Follow sign-in and sign-out in other tabs.
  window.addEventListener("storage", async (e) => {
    if (e.key === STORAGE_KEYS.cart || e.key === STORAGE_KEYS.wishlist) return adoptFromOtherTab(e.key);
    if (e.key !== STORAGE_KEYS.auth && e.key !== null) return;
    const before = get().user?.id;
    await useAuthStore.persist.rehydrate();
    const after = get().user?.id;
    if (before === after) return;
    if (after) {
      await Promise.all([useCartStore.persist.rehydrate(), useWishlistStore.persist.rehydrate()]);
      attachCustomer(after, { claimGuest: false });
    } else {
      detachCustomer();
    }
  });

  if (!authApi.hasSession()) {
    leave();
    return;
  }
  try {
    enter(await authApi.fetchProfile());
  } catch (error) {
    if (error.status === 401 || error.status === 403) leave();
    // Offline: keep the cached customer.
    else if (get().user) attachCustomer(get().user.id);
  }
}

export async function signIn(credentials) {
  const user = await authApi.login(credentials);
  set({ pendingSetup: null });
  const synced = await enter(user);
  return { user, synced };
}

export async function signUp(values) {
  const pendingSetup = await authApi.register(values);
  set({ pendingSetup, expired: false });
  return pendingSetup;
}

export async function finishPasswordSetup(values) {
  const { pendingSetup } = get();
  if (!pendingSetup) throw Object.assign(new Error("Please register again to set your password."), { code: "SETUP_TOKEN_INVALID" });
  try {
    const user = await authApi.setPassword(pendingSetup.setupToken, values);
    set({ pendingSetup: null, activatedEmail: user.email });
    return user;
  } catch (error) {
    if (error.code === "SETUP_TOKEN_INVALID") set({ pendingSetup: null });
    throw error;
  }
}

export async function signOut() {
  set({ signingOut: true });
  try {
    await flushCustomerSync();
    await authApi.logout();
  } finally {
    leave({ signingOut: false, expired: false });
  }
}

export const saveProfile = async (values) => set({ user: await authApi.updateProfile(values) });
export const saveAvatar = async (file) => set({ user: await authApi.uploadAvatar(file) });
