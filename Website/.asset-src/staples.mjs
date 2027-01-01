import fs from "fs";
import sharp from "sharp";

const SRC = ".asset-src";
const OUT = "public/images";

async function cutout(file, width) {
  let buf = await sharp(`${SRC}/${file}`).ensureAlpha().png().toBuffer();
  const { data, info } = await sharp(buf).raw().toBuffer({ resolveWithObject: true });
  for (let i = 3; i < data.length; i += 4) if (data[i] < 24) data[i] = 0;
  buf = await sharp(data, { raw: info }).trim({ background: "#00000000", threshold: 8 }).png().toBuffer();
  if (width) buf = await sharp(buf).resize(width, width, { fit: "inside" }).png().toBuffer();
  const raw = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 3; i < raw.data.length; i += 4) raw.data[i] = raw.data[i] < 180 ? 0 : 255;
  return sharp(raw.data, { raw: raw.info }).png().toBuffer();
}

async function place(file, width, left, top, rotate = 0) {
  let buf = await cutout(file, width);
  if (rotate) buf = await sharp(buf).rotate(rotate, { background: "#00000000" }).png().toBuffer();
  return { input: buf, left, top };
}

async function banner(name, layers) {
  const canvas = sharp({ create: { width: 1000, height: 860, channels: 4, background: "#00000000" } });
  const img = await canvas.composite(layers).png().toBuffer();
  const trimmed = await sharp(img).trim({ background: "#00000000", threshold: 8 }).png().toBuffer();
  await sharp(trimmed).resize(900, 760, { fit: "inside" }).webp({ quality: 86, alphaQuality: 100 }).toFile(`${OUT}/banners/${name}.webp`);
}

async function square(file, dest, size = 640) {
  const buf = await cutout(file);
  const inner = Math.round(size * 0.86);
  const resized = await sharp(buf).resize(inner, inner, { fit: "contain", background: "#00000000" }).png().toBuffer();
  const pad = Math.floor((size - inner) / 2);
  await sharp(resized).extend({ top: pad, bottom: size - inner - pad, left: pad, right: size - inner - pad, background: "#00000000" }).webp({ quality: 88, alphaQuality: 100 }).toFile(dest);
}

fs.mkdirSync(`${OUT}/products`, { recursive: true });
fs.mkdirSync(`${OUT}/decor`, { recursive: true });

await square("Ghee.png", `${OUT}/products/ghee.webp`);
await square("Tea.png", `${OUT}/products/chai.webp`);
await square("Honey.png", `${OUT}/products/honey.webp`);
await square("Basmati_Rice.png", `${OUT}/products/rice.webp`);

await square("Ghee.png", `${OUT}/decor/ghee.webp`, 240);
await square("Tea.png", `${OUT}/decor/chai.webp`, 240);
await square("Honey.png", `${OUT}/decor/honey.webp`, 240);
await square("Milk.png", `${OUT}/decor/milk.webp`, 240);

await banner("staples", [
  await place("Basmati_Rice.png", 390, 20, 250, -8),
  await place("Olive_Oil.png", 250, 300, 300, -6),
  await place("Ghee.png", 360, 300, 20),
  await place("Milk.png", 280, 560, 310, 5),
  await place("Honey.png", 250, 700, 180, 8),
]);

await banner("chai", [
  await place("Honey.png", 230, 40, 360, -10),
  await place("Tea.png", 500, 230, 80),
  await place("Digestive_Biscuits.png", 250, 680, 380, 10),
  await place("Ghee.png", 200, 700, 40, 8),
]);

await banner("kitchen", [
  await place("Olive_Oil.png", 280, 40, 220, -12),
  await place("Ghee.png", 400, 280, 10),
  await place("Basmati_Rice.png", 340, 600, 240, 8),
  await place("Honey.png", 210, 390, 470),
]);

const preview = [];
for (const [i, name] of ["staples", "chai", "kitchen"].entries()) {
  preview.push({ input: await sharp(`${OUT}/banners/${name}.webp`).resize(360, 300, { fit: "contain", background: "#e3f1cc" }).toBuffer(), left: i * 360, top: 0 });
}
await sharp({ create: { width: 1080, height: 300, channels: 3, background: "#e3f1cc" } }).composite(preview).png().toFile(`${SRC}/staples-preview.png`);
console.log("ok");
