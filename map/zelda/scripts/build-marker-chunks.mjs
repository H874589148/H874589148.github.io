import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GRID_SIZE = 2000;
const WORLD = { minX: -6000, maxX: 6000, minZ: -5000, maxZ: 5000 };

async function writeJson(relativePath, value) {
  const file = path.join(root, 'public', relativePath);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, `${JSON.stringify(value, null, 2)}\n`);
}

function gridIndex(value, minimum, maximum) {
  return Math.min(Math.floor((value - minimum) / GRID_SIZE), Math.floor((maximum - minimum) / GRID_SIZE) - 1);
}

async function buildGame(game) {
  const markers = JSON.parse(await readFile(path.join(root, 'public', 'data', game, 'markers.json'), 'utf8'));
  const quests = markers.filter((marker) => marker.x === null || marker.z === null || !marker.layer);
  const chunks = new Map();
  for (const marker of markers) {
    if (marker.x === null || marker.z === null || !marker.layer) continue;
    const xIndex = gridIndex(marker.x, WORLD.minX, WORLD.maxX);
    const zIndex = gridIndex(marker.z, WORLD.minZ, WORLD.maxZ);
    const id = `${marker.layer}-${xIndex}-${zIndex}`;
    if (!chunks.has(id)) chunks.set(id, { layer: marker.layer, xIndex, zIndex, markers: [] });
    chunks.get(id).markers.push(marker);
  }

  const regions = [...chunks.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([id, chunk]) => {
    const minX = WORLD.minX + chunk.xIndex * GRID_SIZE;
    const minZ = WORLD.minZ + chunk.zIndex * GRID_SIZE;
    return {
      id,
      game,
      layer: chunk.layer,
      minX,
      maxX: minX + GRID_SIZE,
      minZ,
      maxZ: minZ + GRID_SIZE,
      count: chunk.markers.length,
      url: `/data/${game}/regions/${chunk.layer}/${chunk.xIndex}-${chunk.zIndex}.json`,
    };
  });
  await Promise.all([
    writeJson(`data/${game}/quests.json`, quests),
    writeJson(`data/${game}/marker-regions.json`, regions),
    ...[...chunks.entries()].map(([, chunk]) => writeJson(
      `data/${game}/regions/${chunk.layer}/${chunk.xIndex}-${chunk.zIndex}.json`,
      chunk.markers,
    )),
  ]);
  return { mapped: markers.length - quests.length, quests: quests.length, regions: regions.length };
}

for (const game of ['totk', 'botw']) {
  const result = await buildGame(game);
  console.log(`${game}: ${result.mapped} 个地图点位拆为 ${result.regions} 个区域分块，${result.quests} 条无坐标任务独立保存。`);
}
