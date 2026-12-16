import { readFile, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];
const notes = [];

async function json(relativePath) {
  try {
    return JSON.parse(await readFile(path.join(root, relativePath), 'utf8'));
  } catch (error) {
    errors.push(`${relativePath}: ${error.message}`);
    return null;
  }
}

function check(condition, message) {
  if (!condition) errors.push(message);
}

function countBy(items, key) {
  return items.reduce((result, item) => {
    const value = typeof key === 'function' ? key(item) : item[key];
    result[value] = (result[value] ?? 0) + 1;
    return result;
  }, {});
}

const [
  totk, botw, totkCompendium, botwCompendium, sources, manifest,
  totkRegions, botwRegions, totkQuests, botwQuests, totkLocations, botwLocations, characters,
] = await Promise.all([
  json('public/data/totk/markers.json'), json('public/data/botw/markers.json'),
  json('public/data/totk/compendium.json'), json('public/data/botw/compendium.json'),
  json('public/data/sources.json'), json('public/data/manifest.json'),
  json('public/data/totk/marker-regions.json'), json('public/data/botw/marker-regions.json'),
  json('public/data/totk/quests.json'), json('public/data/botw/quests.json'),
  json('public/data/totk/locations.json'), json('public/data/botw/locations.json'), json('public/data/characters.json'),
]);

for (const [game, markers] of [['totk', totk], ['botw', botw]]) {
  if (!markers) continue;
  check(Array.isArray(markers), `${game} markers 不是数组`);
  const ids = new Set();
  for (const marker of markers) {
    check(marker.id && !ids.has(marker.id), `${game} 存在空 ID 或重复 ID: ${marker.id}`);
    ids.add(marker.id);
    check(marker.game === game, `${marker.id} 游戏字段错误`);
    check(marker.name && marker.nameEn, `${marker.id} 缺少名称`);
    check(marker.source, `${marker.id} 缺少来源`);
    check(marker.verification, `${marker.id} 缺少核验状态`);
    const hasPosition = marker.x !== null || marker.y !== null || marker.z !== null;
    check(!hasPosition || [marker.x, marker.y, marker.z].every(Number.isFinite), `${marker.id} 坐标不完整`);
    if (hasPosition) {
      check(Math.abs(marker.x) <= 6000 && Math.abs(marker.z) <= 5000, `${marker.id} 超出地图坐标范围`);
      check(['surface', 'sky', 'depths'].includes(marker.layer), `${marker.id} 层级错误`);
    } else {
      check(marker.verification.includes('pending'), `${marker.id} 无坐标却未标待核验`);
    }
    if (marker.category === 'korok') check([1, 2].includes(marker.seedWeight), `${marker.id} 果实权重错误`);
  }
}

for (const [game, markers, regions, quests] of [
  ['totk', totk, totkRegions, totkQuests], ['botw', botw, botwRegions, botwQuests],
]) {
  if (!markers || !regions || !quests) continue;
  const chunked = [...quests];
  const regionIds = new Set();
  for (const region of regions) {
    check(region.id && !regionIds.has(region.id), `${game} 区域分块 ID 重复: ${region.id}`);
    regionIds.add(region.id);
    const chunk = await json(`public${region.url}`);
    if (!chunk) continue;
    check(chunk.length === region.count, `${game}/${region.id} 分块计数与清单不一致`);
    for (const marker of chunk) {
      check(marker.layer === region.layer, `${marker.id} 与分块层级不一致`);
      check(marker.x >= region.minX && marker.x <= region.maxX && marker.z >= region.minZ && marker.z <= region.maxZ, `${marker.id} 不在所属地理分块内`);
      chunked.push(marker);
    }
  }
  const chunkedIds = new Set(chunked.map((marker) => marker.id));
  check(chunkedIds.size === chunked.length, `${game} 无坐标任务与区域分块之间存在重复 ID`);
  check(chunked.length === markers.length, `${game} 分块总数 ${chunked.length} 与完整清单 ${markers.length} 不一致`);
  check(markers.every((marker) => chunkedIds.has(marker.id)), `${game} 分块数据缺少完整清单中的点位`);
  const originals = new Map(markers.map((marker) => [marker.id, JSON.stringify(marker)]));
  check(chunked.every((marker) => JSON.stringify(marker) === originals.get(marker.id)), `${game} 分块字段未与完整清单同步`);
}

if (totk) {
  const koroks = totk.filter((item) => item.category === 'korok');
  check(koroks.length === 900, `TotK 呀哈哈地点为 ${koroks.length}，应为 900`);
  check(koroks.reduce((sum, item) => sum + item.seedWeight, 0) === 1000, 'TotK 果实总数不是 1000');
  check(koroks.filter((item) => item.seedWeight === 2).length === 100, 'TotK 搬运地点应为 100');
  check(totk.filter((item) => item.category === 'shrine').length === 152, 'TotK 神庙不是 152');
  check(totk.filter((item) => item.category === 'dragonTear').length === 12, 'TotK 龙之泪不是 12');
  const facilities = { skyviewTower: 15, cave: 197, dispenser: 30, techLab: 2, village: 26, shop: 46, chasm: 36 };
  for (const [category, count] of Object.entries(facilities)) check(totk.filter((item) => item.category === category).length === count, `TotK ${category} 数量不是 ${count}`);
  check(totk.filter((item) => item.category === 'dispenser' && item.layer === 'sky').length === 25, 'TotK 空中装置制造机不是 25');
  check(totk.filter((item) => item.category === 'dispenser' && item.layer === 'surface').length === 5, 'TotK 地面装置制造机不是 5');
  const quests = countBy(totk.filter((item) => ['mainQuest', 'sideAdventure', 'sideQuest', 'shrineQuest'].includes(item.category)), 'category');
  check(quests.mainQuest === 23, `TotK 主剧情为 ${quests.mainQuest}，应为 23`);
  check(quests.sideAdventure === 60, `TotK 情节挑战为 ${quests.sideAdventure}，应为 60`);
  check(quests.sideQuest === 139, `TotK 迷你挑战为 ${quests.sideQuest}，应为 139`);
  check(quests.shrineQuest === 31, `TotK 神庙挑战为 ${quests.shrineQuest}，应为 31`);
}

if (botw) {
  const koroks = botw.filter((item) => item.category === 'korok');
  check(koroks.length === 900, `BotW 呀哈哈为 ${koroks.length}，应为 900`);
  check(koroks.every((item) => item.seedWeight === 1), 'BotW 每个呀哈哈地点应为 1 果实');
  check(botw.filter((item) => item.category === 'shrine' && !item.dlc).length === 120, 'BotW 本体神庙不是 120');
  check(botw.filter((item) => item.category === 'shrine' && item.dlc).length === 16, 'BotW DLC 神庙不是 16');
  check(botw.filter((item) => item.category === 'dragonTear').length === 0, 'BotW 不应存在龙之泪');
  check(botw.filter((item) => item.category === 'sideQuest').length === 90, 'BotW 支线清单不是 90');
  check(botw.filter((item) => item.category === 'shrineQuest').length === 42, 'BotW 神庙挑战清单不是 42');
  const facilities = { skyviewTower: 15, techLab: 2, village: 24, shop: 37 };
  for (const [category, count] of Object.entries(facilities)) check(botw.filter((item) => item.category === category).length === count, `BotW ${category} 数量不是 ${count}`);
  for (const category of ['cave', 'dispenser', 'chasm']) check(botw.every((item) => item.category !== category), `BotW 不应存在 ${category}`);
}

if (totkCompendium) {
  check(totkCompendium.length === 509, `TotK 图鉴为 ${totkCompendium.length}，应为 509`);
  const categories = countBy(totkCompendium, 'category');
  check(categories.creatures === 92 && categories.monsters === 110 && categories.materials === 126 && categories.equipment === 175 && categories.treasure === 6, `TotK 图鉴分类数量错误: ${JSON.stringify(categories)}`);
}
if (botwCompendium) {
  check(botwCompendium.length === 389, `BotW 图鉴为 ${botwCompendium.length}，应为 389`);
  check(botwCompendium.filter((item) => !item.dlc).length === 385, 'BotW 本体图鉴不是 385');
  check(botwCompendium.filter((item) => item.dlc).length === 4, 'BotW DLC 图鉴不是 4');
}
for (const [game, entries] of [['totk', totkCompendium], ['botw', botwCompendium]]) {
  if (!entries) continue;
  const ids = new Set();
  for (const entry of entries) {
    check(entry.id && !ids.has(entry.id), `${game} 图鉴重复 ID: ${entry.id}`);
    ids.add(entry.id);
    check(entry.source && entry.verification, `${entry.id} 图鉴缺少来源或核验状态`);
    check(entry.localizationStatus === 'pending' || entry.name, `${entry.id} 缺少名称`);
    check(entry.image?.endsWith('.webp'), `${entry.id} 图鉴图片不是 WebP`);
    if (entry.image?.startsWith('/')) {
      try { await access(path.join(root, 'public', entry.image)); } catch { errors.push(`${entry.id} 缺少图鉴图片: ${entry.image}`); }
    }
  }
}

for (const relativePath of [
  'public/assets/maps/totk/surface/preview.webp', 'public/assets/maps/totk/sky/preview.webp',
  'public/assets/maps/totk/depths/preview.webp', 'public/assets/maps/botw/surface/preview.webp',
  'public/assets/ui/eye.svg',
  ...['tower.svg', 'mapicon_tower.svg', 'cave.png', 'chasm.png', 'dispenser.svg', 'mapicon_labo.svg', 'mapicon_village.svg', 'mapicon_hatago.svg', 'mapicon_shop_bougu.svg', 'mapicon_shop_color.svg', 'mapicon_shop_jewel.svg', 'mapicon_shop_yadoya.svg', 'mapicon_shop_yorozu.svg', 'drink.svg', 'battery.svg', 'star.svg', 'sword.svg'].map((filename) => `public/assets/icons/${filename}`),
]) {
  try { await access(path.join(root, relativePath)); } catch { errors.push(`缺少真实素材或 UI 资源: ${relativePath}`); }
}

if (sources) {
  const sourceIds = new Set(sources.map((source) => source.id));
  for (const marker of [...(totk ?? []), ...(botw ?? [])]) check(sourceIds.has(marker.source), `${marker.id} 的来源未登记: ${marker.source}`);
  for (const entry of [...(totkCompendium ?? []), ...(botwCompendium ?? [])]) check(sourceIds.has(entry.source), `${entry.id} 的来源未登记: ${entry.source}`);
}

notes.push('任务名称数量与地图坐标完成度分开核验；无坐标任务不会被判定为可定位。');
const hasChinese = (text) => typeof text === 'string' && /[\u3400-\u9fff]/.test(text);
for (const entry of [...(totk ?? []), ...(botw ?? []), ...(totkCompendium ?? []), ...(botwCompendium ?? []), ...(totkLocations ?? []), ...(botwLocations ?? [])]) {
  for (const field of ['name', 'description', 'subtitle', 'puzzleType', 'regionZh']) {
    if (entry[field]) check(hasChinese(entry[field]), `${entry.id}/${field} 缺少中文对照`);
  }
  for (const field of ['commonLocations', 'drops']) {
    if (entry[field]) {
      check(entry[field].every(hasChinese), `${entry.id}/${field} 缺少中文对照`);
      check(entry[`${field}En`]?.length === entry[field].length, `${entry.id}/${field} 英文对照数量不一致`);
    }
  }
  check(['reviewed', 'translated'].includes(entry.localizationStatus), `${entry.id} 翻译状态未完成`);
  check(entry.localization?.name, `${entry.id} 缺少名称翻译来源`);
  for (const evidence of Object.values(entry.localization ?? {}).flat()) {
    check(['game-text', 'project', 'project-translation'].includes(evidence.kind), `${entry.id} 翻译类别无效`);
    check(sources?.some((source) => source.id === evidence.source), `${entry.id} 翻译来源未登记`);
    if (evidence.kind === 'game-text') check(evidence.textId, `${entry.id} 游戏文本缺少原始 ID`);
  }
}
for (const character of characters ?? []) {
  check(character.relatedQuestsZh?.length === character.relatedQuests.length && character.relatedQuestsZh.every(hasChinese), `${character.id} 关联任务中文对照不完整`);
}
notes.push('中文对照覆盖名称、说明、区域、解谜类型、掉落物及关联任务；游戏文本与自行翻译分别记录。');
if (manifest) notes.push(`数据生成时间：${manifest.generatedAt}`);

for (const note of notes) console.log(`提示：${note}`);
if (errors.length) {
  console.error(`数据校验失败（${errors.length} 项）：\n${errors.map((error) => `- ${error}`).join('\n')}`);
  process.exit(1);
}
console.log('数据校验通过：ID、坐标、来源、点位数量及图鉴数量符合当前验收口径。');
