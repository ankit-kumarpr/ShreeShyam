import { ENDPOINTS } from "@/constants/api";
import { locationParams } from "@/utils/catalog";
import { customerApi } from "./api/customerClient";

const { cart, wishlist } = ENDPOINTS;
const at = (location) => ({ params: locationParams(location) });

export const cartApi = {
  get: (location) => customerApi.get(cart.root, at(location)),
  merge: (items, mergeId, location) => customerApi.post(cart.merge, { items, mergeId }, at(location)),
  add: (productId, variantId, quantity, location) => customerApi.post(cart.items, { productId, variantId, quantity }, at(location)),
  update: (itemId, quantity, location) => customerApi.patch(cart.item(itemId), { quantity }, at(location)),
  remove: (itemId, location) => customerApi.remove(cart.item(itemId), at(location)),
  clear: (location) => customerApi.remove(cart.root, at(location)),
};

const { addresses, address } = ENDPOINTS;
export const addressApi = {
  list: () => customerApi.get(addresses),
  create: (body) => customerApi.post(addresses, body),
  update: (id, body) => customerApi.patch(address(id), body),
  remove: (id) => customerApi.remove(address(id)),
  setDefault: (id) => customerApi.patch(`${address(id)}/default`),
};

export const wishlistApi = {
  get: () => customerApi.get(wishlist.root),
  merge: (productIds) => customerApi.post(wishlist.merge, { productIds }),
  add: (productId) => customerApi.post(wishlist.items, { productId }),
  remove: (productId) => customerApi.remove(wishlist.item(productId)),
  clear: () => customerApi.remove(wishlist.root),
};
