// Only hosts allowed in next.config.mjs can go through next/image.
const CLOUDINARY = /^https:\/\/res\.cloudinary\.com\//;

export function toImageSrc(url, width) {
  if (!url || typeof url !== "string") return null;
  if (url.startsWith("/")) return url;
  if (!CLOUDINARY.test(url)) return null;
  return width ? url.replace("/image/upload/", `/image/upload/f_auto,q_auto,w_${width},c_limit/`) : url;
}
