import { readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

// 只读审计：图鉴编码实验仅在内存中进行，不修改或删除任何原文件。
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const files = [];
async function walk(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.isSymbolicLink()) continue;
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) await walk(file);
    else if (entry.isFile()) files.push({ path: path.relative(root, file).replaceAll('\\', '/'), bytes: (await stat(file)).size });
  }
}
await walk(root);
const groups = new Map();
for (const file of files) {
  const top = file.path.split('/')[0];
  groups.set(top, (groups.get(top) ?? 0) + file.bytes);
}
const size = (bytes) => ({ bytes, MiB: +(bytes / 1048576).toFixed(2) });
const sum = (prefix) => files.filter((file) => file.path.startsWith(prefix)).reduce((total, file) => total + file.bytes, 0);
const pngFiles = files.filter((file) => /^public\/assets\/compendium\/.*\.png$/.test(file.path));
const webpFiles = files.filter((file) => /^public\/assets\/compendium\/.*\.webp$/.test(file.path));
const candidates = [
  { name: '280px WebP quality 80', width: 280, quality: 80, bytes: 0 },
  { name: '224px WebP quality 75', width: 224, quality: 75, bytes: 0 },
];
for (const [index, file] of pngFiles.entries()) {
  for (const candidate of candidates) {
    const output = await sharp(path.join(root, file.path)).resize(candidate.width, candidate.width, { fit: 'inside', withoutEnlargement: true }).webp({ quality: candidate.quality }).toBuffer();
    candidate.bytes += output.length;
  }
  if ((index + 1) % 150 === 0) console.error(`图鉴内存编码分析 ${index + 1}/${pngFiles.length}`);
}
console.log(JSON.stringify({
  total: size(files.reduce((total, file) => total + file.bytes, 0)),
  directories: [...groups.entries()].sort((a, b) => b[1] - a[1]).map(([directory, bytes]) => ({ directory, ...size(bytes) })),
  runtime: size(sum('index.html') + sum('css/') + sum('js/') + sum('data/') + sum('public/assets/')),
  assets: ['public/assets/maps/', 'public/assets/compendium/', 'data/', 'public/data/', 'scripts/.cache/', 'dist/'].map((directory) => ({ directory, ...size(sum(directory)) })),
  largestFiles: [...files].sort((a, b) => b.bytes - a.bytes).slice(0, 15),
  filesOver100MiB: files.filter((file) => file.bytes >= 100 * 1048576),
  compendium: {
    webp: { count: webpFiles.length, ...size(webpFiles.reduce((total, file) => total + file.bytes, 0)) },
    remainingPng: { count: pngFiles.length, ...size(pngFiles.reduce((total, file) => total + file.bytes, 0)) },
    candidates: pngFiles.length ? candidates.map(({ name, bytes }) => ({ name, ...size(bytes) })) : [],
  },
}, null, 2));
