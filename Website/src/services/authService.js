import { CATALOG_PLATFORM, ENDPOINTS } from "@/constants/api";
import { post } from "./api/client";
import { customerApi, getTokens, setTokens } from "./api/customerClient";

const { auth } = ENDPOINTS;
const normalizeEmail = (email) => email.trim().toLowerCase();
const send = (url, body) => post(url, { ...body, platform: CATALOG_PLATFORM }).then((res) => res.data);

export async function register({ name, phone, email }) {
  const { customer, setupToken } = await send(auth.register, { name: name.trim(), phone: phone.trim(), email: normalizeEmail(email) });
  return { setupToken, customerId: customer.customerId, name: customer.name, email: customer.email };
}

export const setPassword = (setupToken, { password, confirmPassword }) =>
  send(auth.setPassword, { setupToken, password, confirmPassword }).then((d) => d.customer);

export async function login({ email, password }) {
  const session = await send(auth.login, { email: normalizeEmail(email), password });
  setTokens(session);
  return session.customer;
}

export async function logout() {
  try {
    if (getTokens()) await customerApi.post(auth.logout);
  } catch {
    // Signing out locally still succeeds when the server is unreachable.
  } finally {
    setTokens(null);
  }
}

export const hasSession = () => Boolean(getTokens()?.refreshToken);
export const fetchProfile = () => customerApi.get(auth.me);
export const updateProfile = ({ name, phone }) => customerApi.patch(auth.me, { name: name.trim(), phone: phone.trim() });

export function uploadAvatar(file) {
  const form = new FormData();
  form.append("avatar", file);
  return customerApi.post(auth.avatar, form);
}
