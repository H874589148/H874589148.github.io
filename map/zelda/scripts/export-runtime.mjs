// 仅更新资料时运行；提交生成的经典脚本后，网页无需构建。
import { readdir, readFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const checking = process.argv.includes('--check');
const catalog = { files: {}, tiles: {} };
let count = 0;
async function walk(dir) {
  const result = [];
  for (const entry of (await readdir(dir, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) result.push(...await walk(file));
    else result.push(file);
  }
  return result;
}
async function output(relative, content) {
  const file = path.join(root, relative);
  if (checking) {
    let actual;
    try { actual = await readFile(file, 'utf8'); } catch { throw new Error(`缺少运行资料：${relative}`); }
    if (actual !== content) throw new Error(`运行资料与权威数据不同步：${relative}`);
  } else {
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, content);
  }
  count++;
}
const dataRoot = path.join(root, 'public/data');
for (const file of await walk(dataRoot)) {
  if (!file.endsWith('.json') || path.basename(file) === 'markers.json') continue;
  const key = path.relative(dataRoot, file).replaceAll('\\', '/').replace(/\.json$/, '');
  const value = JSON.parse(await readFile(file, 'utf8'));
  catalog.files[key] = `data/${key}.js`;
  const json = JSON.stringify(value).replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  await output(catalog.files[key], `/* 本地资料；由 scripts/export-runtime.mjs 同步。 */\nZeldaData.register(${JSON.stringify(key)},${json});\n`);
}
const mapsRoot = path.join(root, 'public/assets/maps');
for (const file of await walk(mapsRoot)) {
  const relative = path.relative(mapsRoot, file).replaceAll('\\', '/');
  const match = relative.match(/^(totk|botw)\/(sky|surface|depths)\/(\d+)\/(\d+)\/(\d+)\.webp$/);
  if (!match) continue;
  const [, game, layer, zoom, x, y] = match;
  const key = `${game}/${layer}`;
  catalog.tiles[key] ??= {};
  catalog.tiles[key][`${zoom}/${x}/${y}`] = true;
}
await output('data/catalog.js', `/* 本地资源白名单与实际瓦片覆盖。 */\nZeldaData.setCatalog(${JSON.stringify(catalog)});\n`);
console.log(`${checking ? '已核对' : '已同步'} ${count} 个运行资料文件；无需在运行或部署时执行此命令。`);
