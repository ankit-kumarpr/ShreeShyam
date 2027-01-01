// One-off helper to collect source images for the storefront.
import fs from 'fs';
import sharp from 'sharp';
const H = { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130 Safari/537.36' } };
const dir = '.asset-src/extra';
fs.mkdirSync(dir, { recursive: true });
const get = (u) => fetch(u, { ...H, signal: AbortSignal.timeout(25000) });
const pages = process.argv.slice(2);
const jobs = [];
await Promise.all(pages.map(async (p) => {
  try {
    const [cat, n = '8'] = p.split(':');
    const h = await (await get(`https://pngimg.com/images/${cat}`)).text();
    const urls = [...new Set([...h.matchAll(/https:\/\/pngimg\.com\/uploads\/[^"' ]+?\/small\/[^"' ]+?\.png/g)].map((m) => m[0]))].slice(0, +n);
    console.log(cat, urls.length);
    for (const u of urls) jobs.push(u);
  } catch (e) { console.log(p, e.message); }
}));
const files = [];
await Promise.all(jobs.map(async (u) => {
  try {
    const r = await get(u);
    if (!r.ok) return;
    const name = u.split('/').pop();
    fs.writeFileSync(`${dir}/${name}`, Buffer.from(await r.arrayBuffer()));
    files.push(name);
  } catch {}
}));
files.sort();
fs.appendFileSync('.asset-src/urls.txt', jobs.join('\n') + '\n');
const S = 150, C = 9, comps = [];
for (let i = 0; i < files.length; i++) {
  const x = (i % C) * S, y = Math.floor(i / C) * (S + 18);
  try {
    comps.push({ input: await sharp(`${dir}/${files[i]}`).resize(S - 8, S - 8, { fit: 'contain', background: '#0000' }).toBuffer(), left: x + 4, top: y + 4 });
    comps.push({ input: Buffer.from(`<svg width="${S}" height="18"><text x="3" y="13" font-size="12">${files[i].replace('.png', '')}</text></svg>`), left: x, top: y + S });
  } catch {}
}
if (files.length) await sharp({ create: { width: S * C, height: Math.ceil(files.length / C) * (S + 18), channels: 3, background: '#e9e3d6' } }).composite(comps).png().toFile('.asset-src/sheet.png');
