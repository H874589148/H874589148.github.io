import { mkdir, writeFile, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fullBase = process.argv.includes('--full-base');
const force = process.argv.includes('--force');
const jobs = [];
const targets = [
  { game: 'totk', layer: 'surface', sourceLayer: 'Ground', extension: 'webp', base: 'https://objmap-totk.zeldamods.org/game_files/map/Ground/maptex' },
  { game: 'totk', layer: 'sky', sourceLayer: 'Sky', extension: 'webp', base: 'https://objmap-totk.zeldamods.org/game_files/map/Sky/maptex' },
  { game: 'totk', layer: 'depths', sourceLayer: 'Depths', extension: 'webp', base: 'https://objmap-totk.zeldamods.org/game_files/map/Depths/maptex' },
  { game: 'botw', layer: 'surface', sourceLayer: 'Ground', extension: 'png', base: 'https://objmap.zeldamods.org/game_files/maptex' },
];

async function exists(file) {
  try { await access(file); return true; } catch { return false; }
}

async function mapLimit(items, limit, callback) {
  let cursor = 0;
  let completed = 0;
  async function worker() {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      await callback(items[index], index);
      completed += 1;
      if (completed % 50 === 0) console.log(`瓦片 ${completed}/${items.length}`);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
}

function rangesForZoom(zoom) {
  const scale = 2 ** (zoom - 3);
  return { xMax: Math.ceil(6 * scale) - 1, yMax: Math.ceil(5 * scale) - 1 };
}

function addTile(target, z, x, y, preview = false) {
  jobs.push({ ...target, z, x, y, preview });
}

for (const target of targets) {
  const maxBaseZoom = fullBase ? 5 : 4;
  for (let z = 2; z <= maxBaseZoom; z += 1) {
    const { xMax, yMax } = rangesForZoom(z);
    for (let x = 0; x <= xMax; x += 1) {
      for (let y = 0; y <= yMax; y += 1) addTile(target, z, x, y, z === 3);
    }
  }
  if (target.game === 'totk') {
    // Native-resolution vertical sample around central Hyrule. The preview remains visible elsewhere.
    const sampleRanges = fullBase ? [] : [
      { z: 5, x0: 8, x1: 15, y0: 6, y1: 13 },
      { z: 6, x0: 17, x1: 30, y0: 13, y1: 26 },
      { z: 7, x0: 35, x1: 60, y0: 27, y1: 52 },
    ];
    for (const range of sampleRanges) {
      for (let x = range.x0; x <= range.x1; x += 1) {
        for (let y = range.y0; y <= range.y1; y += 1) addTile(target, range.z, x, y);
      }
    }
  }
}

async function downloadTile(job) {
  const output = path.join(root, 'public', 'assets', 'maps', job.game, job.layer, String(job.z), String(job.x), `${job.y}.webp`);
  if (!force && await exists(output)) return;
  const url = `${job.base}/${job.z}/${job.x}/${job.y}.${job.extension}`;
  let response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(30000) });
  } catch {
    return;
  }
  if (response.status === 404) return;
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length < 100) return;
  await mkdir(path.dirname(output), { recursive: true });
  await sharp(buffer).webp({ quality: 90, effort: 4 }).toFile(output);
}

async function buildPreview(target) {
  const width = 1536;
  const height = 1280;
  const composites = [];
  for (let x = 0; x < 6; x += 1) {
    for (let y = 0; y < 5; y += 1) {
      const file = path.join(root, 'public', 'assets', 'maps', target.game, target.layer, '3', String(x), `${y}.webp`);
      if (await exists(file)) composites.push({ input: file, left: x * 256, top: y * 256 });
    }
  }
  const output = path.join(root, 'public', 'assets', 'maps', target.game, target.layer, 'preview.webp');
  await mkdir(path.dirname(output), { recursive: true });
  await sharp({ create: { width, height, channels: 4, background: { r: 19, g: 29, b: 28, alpha: 1 } } })
    .composite(composites).webp({ quality: 88 }).toFile(output);
  console.log(`预览 ${target.game}/${target.layer}: ${composites.length} 块`);
}

console.log(`准备 ${jobs.length} 个瓦片任务${fullBase ? '（完整 z2-z5 底图）' : '（基础底图＋中央海拉鲁高清样例）'}…`);
await mapLimit(jobs, 12, downloadTile);
await Promise.all(targets.map(buildPreview));
await writeFile(path.join(root, 'public', 'assets', 'maps', 'manifest.json'), `${JSON.stringify({
  schemaVersion: 1,
  generatedAt: new Date().toISOString(),
  tileSize: 256,
  worldSize: [24000, 20000],
  nativeZoom: 7,
  baseZoomRange: [2, fullBase ? 5 : 4],
  sample: fullBase ? null : { game: 'totk', region: 'central-hyrule', zoomRange: [5, 7] },
  note: '未下载的高倍瓦片不会生成伪造细节；底层真实预览保持可见。',
}, null, 2)}\n`);
console.log('真实地图瓦片与预览已写入 public/assets/maps。');
