// One-off: convert source cutouts into optimized WebP assets for the storefront.
import fs from 'fs';
import sharp from 'sharp';

const SRC = '.asset-src';
const OUT = 'public/images';
for (const d of ['products', 'banners', 'decor']) fs.mkdirSync(`${OUT}/${d}`, { recursive: true });

const cache = new Map();
async function load(name) {
  if (cache.has(name)) return cache.get(name);
  let buf = await sharp(`${SRC}/${name}.png`).ensureAlpha().resize(1000, 1000, { fit: 'inside', withoutEnlargement: true }).png().toBuffer();
  // drop near-transparent fringe
  const { data, info } = await sharp(buf).raw().toBuffer({ resolveWithObject: true });
  for (let i = 3; i < data.length; i += 4) if (data[i] < 40) data[i] = 0;
  buf = await sharp(data, { raw: info }).png().toBuffer();
  try { buf = await sharp(buf).trim({ background: '#00000000', threshold: 10 }).png().toBuffer(); } catch {}
  cache.set(name, buf);
  return buf;
}

async function layer(name, { x, y, w, h = w, r = 0, flip = false, b = 1, sat = 1.08 }) {
  let img = sharp(await load(name)).resize(Math.round(w), Math.round(h), { fit: 'inside' }).modulate({ brightness: b, saturation: sat });
  if (flip) img = img.flop();
  let buf = await img.png().toBuffer();
  if (r) buf = await sharp(buf).rotate(r, { background: '#00000000' }).png().toBuffer();
  const m = await sharp(buf).metadata();
  return { input: buf, left: Math.round(x - m.width / 2), top: Math.round(y - m.height / 2) };
}

async function shadowOf(l, dy = 10, op = 0.35) {
  const { data, info } = await sharp(l.input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) { data[i] = 40; data[i + 1] = 25; data[i + 2] = 5; data[i + 3] *= op; }
  const pad = 24;
  const input = await sharp(data, { raw: info }).extend({ top: pad, bottom: pad, left: pad, right: pad, background: '#00000000' }).blur(10).png().toBuffer();
  return { input, left: l.left - pad, top: l.top - pad + dy };
}

const canvas = (w, h, layers) => sharp({ create: { width: w, height: h, channels: 4, background: '#00000000' } }).composite(layers).png().toBuffer();

async function compose(w, h, specs, shade = true) {
  // compose on padded canvas to tolerate overflow
  const P = 400;
  const layers = [];
  for (const s of specs) {
    const l = s.input ? s : await layer(s[0], s[1]);
    const shifted = { input: l.input, left: l.left + P, top: l.top + P };
    if (shade && !s.noShadow) layers.push(await shadowOf(shifted));
    layers.push(shifted);
  }
  const big = await canvas(w + 2 * P, h + 2 * P, layers);
  return sharp(big).trim({ background: '#00000000', threshold: 5 }).png().toBuffer();
}

async function saveSquare(buf, file, size, pad = 0.06) {
  const inner = Math.round(size * (1 - pad * 2));
  const r = await sharp(buf).resize(inner, inner, { fit: 'contain', background: '#00000000' }).png().toBuffer();
  const p = Math.floor((size - inner) / 2);
  await sharp(r).extend({ top: p, left: p, bottom: size - inner - p, right: size - inner - p, background: '#00000000' }).webp({ quality: 82, alphaQuality: 90 }).toFile(file);
}

const products = {
  apple: [['apple', { x: 300, y: 230, w: 260, h: 290, r: 6, b: 0.95 }], ['apple', { x: 200, y: 330, w: 260, h: 290, r: -8, flip: true }], ['apple', { x: 390, y: 340, w: 260, h: 290, r: 10 }]],
  banana: 'Banana',
  orange: 'Orange',
  mango: 'Mango',
  tomato: [['Tomato', { x: 300, y: 230, w: 250, b: 0.95, r: 8 }], ['Tomato', { x: 200, y: 340, w: 250, r: -10, flip: true }], ['Tomato', { x: 400, y: 350, w: 250, r: 12 }]],
  potato: 'Potatoes',
  onion: [['Red_Onions', { x: 300, y: 230, w: 250, b: 0.95 }], ['Red_Onions', { x: 200, y: 340, w: 250, r: -10, flip: true }], ['Red_Onions', { x: 400, y: 350, w: 250, r: 10 }]],
  spinach: 'Spinach',
  milk: 'Milk',
  bread: 'Bread',
  butter: 'butter2',
  cheese: 'Cheese',
  chips: 'chips2',
  juice: 'Orange_Juice',
  biscuits: 'Digestive_Biscuits',
  rice: 'rice2',
  oil: 'Olive_Oil',
  shampoo: 'shampoo',
  soap: 'soap',
};

for (const [k, v] of []) {
  const buf = typeof v === 'string' ? await sharp(await load(v)).modulate({ saturation: 1.06 }).png().toBuffer() : await compose(600, 600, v);
  await saveSquare(buf, `${OUT}/products/${k}.webp`, 640, 0.04);
}

for (const [k, v] of Object.entries({ apple: 'apple', tomato: 'Tomato', leaf: 'Mint', carrot: 'Carrots', lemon: 'Lemon', strawberry: 'Strawberries', basil: 'Basil', kiwi: 'Kiwi' })) {
  await saveSquare(await load(v), `${OUT}/decor/${k}.webp`, 240, 0.02);
}
await sharp(await load('scooter')).resize(700).webp({ quality: 82 }).toFile(`${OUT}/banners/scooter.webp`);

const raw = await sharp(`${SRC}/b36.png`).ensureAlpha().resize(1024, 736, { fit: 'fill' }).modulate({ brightness: 1.15, saturation: 1.0, hue: 8 }).png().toBuffer();
const SQ = 560;
const squash = (b) => sharp(b).resize(1024, SQ, { fit: 'fill' }).png().toBuffer();
const mask = async (d) => squash(await sharp(raw).composite([{ input: Buffer.from(`<svg width="1024" height="736"><path d="${d}" fill="#fff"/></svg>`), blend: 'dest-in' }]).png().toBuffer());
const back = await squash(raw);
const front = await mask('M120 290 Q300 340 470 322 Q560 314 620 304 Q780 294 900 266 L1024 266 L1024 736 L0 736 L0 290 Z');
const handle = await mask('M585 150 L640 140 L660 250 L690 320 L600 330 L590 260 Z');
const OY = 380;
const B = (input) => ({ input, left: 0, top: OY, noShadow: true });
// y relative to rim line (~235 in squashed space)
const at = (n, x, y, w, o = {}) => [n, { x, y: y + OY + 235, w, ...o }];
const save = async (name, items, extra) => {
  const img = await compose(1024, 1000, [B(back), ...items, B(front), B(handle), ...extra]);
  await sharp(img).resize(960, 960, { fit: 'inside' }).webp({ quality: 80 }).toFile(`${OUT}/banners/${name}.webp`);
};

await save('basket', [
  at('Baguette', 360, -230, 420, { r: -40 }),
  at('Spinach', 770, -190, 340, { r: 25, flip: true }),
  at('Carrots', 640, -250, 380, { r: 65 }),
  at('Lettuce', 290, -130, 340),
  at('Broccoli', 500, -200, 300, { r: -10 }),
  at('Red_Pepper', 740, -110, 250, { r: 15 }),
  at('Orange', 400, -110, 270),
  at('apple', 590, -120, 190, { r: 5 }),
  at('Banana', 260, -50, 270, { r: -20 }),
  at('Tomato', 400, -30, 180),
  at('Lemon', 700, -40, 220),
  at('apple', 520, -30, 170, { r: -12, flip: true }),
], [at('apple', 260, 250, 160, { r: -10 }), at('Tomato', 800, 240, 160, { r: 10 }), at('Basil', 880, 290, 160, { r: 20 })]);

await save('dairy', [
  at('Baguette', 340, -230, 440, { r: -42 }),
  at('Milk', 740, -220, 460, { r: 8 }),
  at('Orange_Juice', 520, -220, 440, { r: -4 }),
  at('Basil', 250, -110, 260),
  at('Strawberries', 640, -130, 200),
  at('Bread', 330, -40, 330, { r: -6 }),
  at('Cheese', 560, -40, 290, { r: -8 }),
  at('butter2', 760, -60, 230, { r: 8 }),
], [at('Orange', 260, 250, 210), at('Strawberries', 810, 250, 180)]);

await save('snacks', [
  at('chips2', 350, -200, 420, { r: -12 }),
  at('Orange_Juice', 540, -230, 460, { r: 3 }),
  at('Toffee_Popcorn', 730, -180, 380, { r: 14 }),
  at('Digestive_Biscuits', 370, -40, 340, { r: -6 }),
  at('Strawberries', 580, -50, 200),
  at('Orange', 740, -60, 230),
], [at('Lemon', 260, 260, 190), at('Kiwi', 810, 260, 180)]);

await save('pantry', [
  at('Olive_Oil', 370, -230, 460, { r: -10 }),
  at('Coriander', 560, -220, 360, { r: -70 }),
  at('Oil', 730, -200, 400, { r: 10 }),
  at('Honey', 540, -110, 260),
  at('rice2', 330, -50, 290),
  at('Red_Onions', 650, -50, 180),
  at('Potatoes', 770, -60, 220),
], [at('Tomato', 260, 260, 160), at('Coriander', 820, 270, 220)]);

const care = await compose(800, 700, [
  ['Basil', { x: 260, y: 220, w: 320, r: -20 }],
  ['shampoo', { x: 420, y: 320, w: 540 }],
  ['soap', { x: 300, y: 500, w: 320 }],
  ['Lemon', { x: 590, y: 520, w: 210 }],
]);
await sharp(care).resize(800, 800, { fit: 'inside' }).webp({ quality: 80 }).toFile(`${OUT}/banners/care.webp`);

const prev = [];
const names = ['basket', 'dairy', 'snacks', 'pantry'];
for (let i = 0; i < names.length; i++) prev.push({ input: await sharp(`${OUT}/banners/${names[i]}.webp`).resize(400, 400, { fit: 'contain', background: '#00000000' }).toBuffer(), left: (i % 4) * 400, top: 0 });
await sharp({ create: { width: 1600, height: 400, channels: 3, background: '#e3f1cc' } }).composite(prev).png().toFile(`${SRC}/preview.png`);

