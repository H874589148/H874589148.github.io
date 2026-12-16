import { mkdir, readFile, writeFile, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOTK_QUEST_GROUPS } from './quest-data.mjs';
import { CHARACTERS } from './character-data.mjs';
import sharp from 'sharp';
import { buildLocationMarkers, downloadLocationIcons } from './build-location-markers.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cacheRoot = path.join(root, 'scripts', '.cache');
const dataRoot = path.join(root, 'public', 'data');
const includeImages = !process.argv.includes('--no-images');
const retrievedAt = new Date().toISOString();

const URLS = {
  totkStatic: 'https://raw.githubusercontent.com/zeldamods/objmap-totk/main/public/game_files/map_summary/MainField/static.json',
  totkDungeonText: 'https://raw.githubusercontent.com/zeldamods/objmap-totk/main/public/game_files/text/StaticMsg/Dungeon.json',
  totkLocationText: 'https://raw.githubusercontent.com/zeldamods/objmap-totk/main/public/game_files/text/StaticMsg/LocationMarker.json',
  botwStatic: 'https://objmap.zeldamods.org/game_files/map_summary/MainField/static.json',
  botwDungeonText: 'https://objmap.zeldamods.org/game_files/text/StaticMsg/Dungeon.json',
  botwLocationText: 'https://objmap.zeldamods.org/game_files/text/StaticMsg/LocationMarker.json',
  botwChecklist: 'https://raw.githubusercontent.com/jwodder/botw-checklist/master/checklist.json',
};

async function ensureDir(directory) {
  await mkdir(directory, { recursive: true });
}

async function exists(file) {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}

async function fetchWithRetry(url, attempts = 4) {
  let lastError;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers: { 'user-agent': 'ZeldaPurahPad/1.0 (non-commercial fan map; data audit)' },
        signal: AbortSignal.timeout(45000),
      });
      if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
      return response;
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)));
    }
  }
  throw new Error(`${url}: ${lastError?.message ?? 'request failed'}`);
}

async function fetchCached(url, key) {
  const file = path.join(cacheRoot, `${key}.json`);
  if (await exists(file)) return JSON.parse(await readFile(file, 'utf8'));
  const response = await fetchWithRetry(url);
  const data = await response.json();
  await ensureDir(path.dirname(file));
  await writeFile(file, JSON.stringify(data));
  return data;
}

async function mapLimit(items, limit, callback) {
  const output = new Array(items.length);
  let cursor = 0;
  async function worker() {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      output[index] = await callback(items[index], index);
      if ((index + 1) % 50 === 0) console.log(`  ${index + 1}/${items.length}`);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return output;
}

async function writeJson(relativePath, data) {
  const file = path.join(dataRoot, relativePath);
  await ensureDir(path.dirname(file));
  await writeFile(file, `${JSON.stringify(data, null, 2)}\n`);
}

function slug(value) {
  return value
    .normalize('NFKD')
    .replace(/[’‘]/g, "'")
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();
}

function titleCase(value) {
  return value.replace(/\b\w/g, (letter) => letter.toUpperCase());
}

const REGION_ZH = {
  'Hyrule Field': '海拉鲁平原',
  'Hyrule Ridge': '海拉鲁丘陵',
  'Great Sky Island': '初始空岛',
  'Lanayru Great Spring': '拉聂尔大水源',
  'Lanayru Wetlands': '拉聂尔湿地',
  'Mount Lanayru': '拉聂尔山',
  'East Necluda': '东哈特尔',
  'West Necluda': '西哈特尔',
  'Necluda Sea': '哈特尔海',
  'Faron Grasslands': '费罗尼草原',
  'Faron Sea': '费罗尼海',
  'Gerudo Desert': '格鲁德沙漠',
  'Gerudo Highlands': '格鲁德高地',
  'Hebra Mountains': '海布拉山脉',
  'Tabantha Frontier': '塔邦挞边境',
  'Tabantha Tundra': '塔邦挞雪原',
  'Eldin Canyon': '奥尔汀峡谷',
  'Death Mountain': '死亡之山',
  'Akkala Highlands': '阿卡莱高原',
  'Deep Akkala': '东阿卡莱',
  'Great Hyrule Forest': '海拉鲁大森林',
  'Central Hyrule': '中央海拉鲁',
  Akkala: '阿卡莱',
  Central: '中央海拉鲁',
  'Dueling Peaks': '双子山',
  Eldin: '奥尔汀',
  Faron: '费罗尼',
  Gerudo: '格鲁德',
  'Great Plateau': '初始台地',
  Hateno: '哈特尔',
  Hebra: '海布拉',
  Lake: '湖之塔地区',
  Lanayru: '拉聂尔',
  Ridgeland: '丘陵之塔地区',
  Tabantha: '塔邦挞',
  Wasteland: '荒野之塔地区',
  Woodland: '森林之塔地区',
};

function regionName(region, fallback = '待核验区域') {
  if (!region) return fallback;
  return REGION_ZH[region] ?? region;
}

function point({ game, category, layer, localId, name, nameEn = name, position, region, ...extra }) {
  return {
    id: `${game}-${category}-${layer ?? 'unplaced'}-${slug(region ?? 'unknown')}-${localId}`,
    game,
    category,
    layer,
    name,
    nameEn,
    x: position?.X ?? null,
    y: position?.Y ?? null,
    z: position?.Z ?? null,
    region: region ?? 'unknown',
    regionZh: regionName(region),
    dlc: false,
    seedWeight: 1,
    verification: 'verified',
    localizationStatus: 'pending',
    source: game === 'totk' ? 'zeldamods-objmap-totk' : 'zeldamods-objmap-botw',
    ...extra,
  };
}

function locationLayer(marker, game) {
  if (game === 'botw') return 'surface';
  const id = marker.MessageID ?? '';
  if (id.endsWith('_Sky') || marker.Translate.Y >= 700) return 'sky';
  if (id.endsWith('_Depths') || marker.Translate.Y < -50) return 'depths';
  return 'surface';
}

function showLevel(value) {
  if (typeof value === 'number') return value;
  const levels = String(value ?? '').split(',');
  if (levels.includes('Farthest')) return 1;
  if (levels.includes('Far')) return 2;
  if (levels.includes('Near')) return 4;
  if (levels.includes('Nearest')) return 8;
  return 4;
}

function buildLocations(staticData, text, game) {
  const bigRegionNames = {
    MapRegion_Eldin: '奥尔汀地区', MapRegion_Firone: '费罗尼地区', MapRegion_Gerudo: '格鲁德地区',
    MapRegion_Hateru: '哈特尔地区', MapRegion_Hebura: '海布拉地区', MapRegion_Hyrule: '中央海拉鲁',
    MapRegion_Lanayru: '拉聂尔地区', MapRegion_Necluda: '哈特尔地区', MapRegion_Tabantha: '塔邦挞地区',
    MapRegion_Akkala: '阿卡莱地区', MapRegion_Faron: '费罗尼地区', MapRegion_HyruleField: '海拉鲁平原',
  };
  return staticData.markers.Location.map((marker, index) => {
    const id = marker.MessageID;
    const baseId = id.replace(/_(Sky|Depths)$/, '');
    const nameEn = text[id] ?? text[baseId] ?? id;
    return {
      id: `${game}-location-${slug(id)}-${index}`,
      game,
      messageId: id,
      name: bigRegionNames[baseId] ?? nameEn,
      nameEn,
      x: marker.Translate.X,
      y: marker.Translate.Y,
      z: marker.Translate.Z,
      layer: locationLayer(marker, game),
      showLevel: showLevel(marker.ShowLevel),
      kind: marker.Type ?? 'Location',
      localizationStatus: bigRegionNames[baseId] ? 'reviewed' : 'pending',
    };
  });
}

function buildTotkQuests() {
  return TOTK_QUEST_GROUPS.flatMap(([category, names, guideUrl]) => names.map((name, index) => point({
    game: 'totk', category, layer: null, localId: String(index + 1).padStart(3, '0'), name,
    position: null, region: 'unverified', guideUrl,
    description: '任务名称与分类已按清单核验；接受地点、中文译名及地图坐标待复核。',
    verification: 'checklist-verified-position-pending', source: 'powerpyx-quest-checklist',
  })));
}

function buildBotwQuests(checklist) {
  const groups = [
    ['mainQuest', checklist.main_quests.map((name) => ({ name }))],
    ['mainQuest', checklist.dlc_main_quests.map((name) => ({ name, dlc: true }))],
    ['sideQuest', checklist.side_quests],
  ];
  const shrineQuestNames = [...new Set(checklist.shrines.map((shrine) => shrine.quest).filter(Boolean))];
  groups.push(['shrineQuest', shrineQuestNames.map((name) => ({ name }))]);
  return groups.flatMap(([category, quests]) => quests.map((quest, index) => point({
    game: 'botw', category, layer: null, localId: `${slug(quest.name)}-${index + 1}`, name: quest.name,
    position: null, region: quest.region ?? 'unverified', dlc: Boolean(quest.dlc),
    description: '任务名称与分类来自 CC0 清单；接受地点、中文译名及地图坐标待复核。',
    verification: 'checklist-verified-position-pending', source: 'botw-checklist',
    guideUrl: 'https://github.com/jwodder/botw-checklist',
  })));
}

const BOTW_DLC_COMPENDIUM_NAMES = new Set([
  'one-hit obliterator', 'monk maz koshia', 'igneo talus titan', 'molduking',
]);

async function buildCompendium(game) {
  const entries = await fetchCached(`https://api.hyrule-compendium.com/v3/compendium/all?game=${game}`, `compendium-${game}`);
  const output = entries.data.map((entry) => ({
    id: `${game}-compendium-${entry.category}-${entry.id}`,
    game,
    entryId: entry.id,
    name: titleCase(entry.name),
    nameEn: titleCase(entry.name),
    category: entry.category,
    description: entry.description,
    descriptionEn: entry.description,
    commonLocations: entry.common_locations ?? [],
    drops: entry.drops ?? [],
    dlc: Boolean(entry.dlc) || (game === 'botw' && BOTW_DLC_COMPENDIUM_NAMES.has(entry.name)),
    image: '',
    verification: 'verified',
    localizationStatus: 'pending',
    source: 'hyrule-compendium-api',
  }));
  const imageRoot = path.join(root, 'public', 'assets', 'compendium', game);
  await ensureDir(imageRoot);
  await mapLimit(output, includeImages ? 12 : 1, async (entry) => {
    const filename = `${entry.entryId}.webp`;
    const file = path.join(imageRoot, filename);
    if (includeImages && !(await exists(file))) {
      try {
        const response = await fetchWithRetry(`https://api.hyrule-compendium.com/v3/compendium/entry/${entry.entryId}/image?game=${game}`);
        const buffer = Buffer.from(await response.arrayBuffer());
        if (buffer.length > 100) {
          await sharp(buffer).resize(280, 280, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp({ quality: 80 }).toFile(file);
        }
      } catch (error) {
        console.warn(`图片待处理 ${game}#${entry.entryId}: ${error.message}`);
      }
    }
    if (await exists(file)) entry.image = `/assets/compendium/${game}/${filename}`;
  });
  return output;
}

async function fetchRadarDetails(game, markers) {
  const base = game === 'totk' ? 'https://radar-totk.zeldamods.org' : 'https://radar.zeldamods.org';
  return mapLimit(markers, 14, async (marker) => {
    if (!marker.hash_id) return null;
    const key = `radar-${game}-${String(marker.hash_id).replace(/[^a-zA-Z0-9]/g, '')}`;
    try {
      return await fetchCached(`${base}/obj_by_hash/${marker.hash_id}`, key);
    } catch (error) {
      console.warn(`对象详情待处理 ${marker.id ?? marker.MessageID}: ${error.message}`);
      return null;
    }
  });
}

async function main() {
  console.log('读取 ZeldaMods 与开放图鉴数据…');
  const [totkStatic, totkDungeonText, totkLocationText, botwStatic, botwDungeonText, botwLocationText, botwChecklist] = await Promise.all([
    fetchCached(URLS.totkStatic, 'totk-static'), fetchCached(URLS.totkDungeonText, 'totk-dungeon-text'),
    fetchCached(URLS.totkLocationText, 'totk-location-text'), fetchCached(URLS.botwStatic, 'botw-static'),
    fetchCached(URLS.botwDungeonText, 'botw-dungeon-text'), fetchCached(URLS.botwLocationText, 'botw-location-text'),
    fetchCached(URLS.botwChecklist, 'botw-checklist'),
  ]);

  console.log('核验《王国之泪》呀哈哈与神庙对象…');
  const totkKorokDetails = await fetchRadarDetails('totk', totkStatic.markers.Korok);
  const totkShrineDetails = await fetchRadarDetails('totk', totkStatic.markers.Dungeon);
  const totkKoroks = totkStatic.markers.Korok.map((marker, index) => {
    const detail = totkKorokDetails[index];
    const isFriends = detail?.korok_type === 'Korok Friends';
    return point({
      game: 'totk', category: 'korok', layer: marker.map_name === 'Sky' ? 'sky' : 'surface',
      localId: marker.id, name: `呀哈哈 · ${marker.id}`, nameEn: `Korok ${marker.id}`,
      position: marker.Translate, region: detail?.region ?? marker.map_name,
      seedWeight: isFriends ? 2 : 1,
      puzzleType: detail?.korok_type ?? '待复核',
      description: isFriends ? '帮助克洛格与朋友会合，完成后获得 2 颗果实。' : '克洛格解谜地点；具体解谜类型以对象数据为准。',
      route: isFriends && detail?.pos ? { end: { X: detail.pos[0], Y: detail.pos[1], Z: detail.pos[2] } } : undefined,
      guideUrl: 'https://github.com/zeldamods/objmap-totk',
      verification: detail ? 'verified' : 'position-verified-type-pending',
    });
  });
  const friendCount = totkKoroks.filter((marker) => marker.seedWeight === 2).length;
  const seedTotal = totkKoroks.reduce((sum, marker) => sum + marker.seedWeight, 0);
  if (totkKoroks.length !== 900 || seedTotal !== 1000) {
    throw new Error(`呀哈哈核验失败：${totkKoroks.length} 地点 / ${seedTotal} 果实 / ${friendCount} 搬运点`);
  }

  const totkShrines = totkStatic.markers.Dungeon.map((marker, index) => {
    const detail = totkShrineDetails[index];
    const layer = detail?.fieldarea?.startsWith('Sky') ? 'sky' : 'surface';
    const nameEn = totkDungeonText[marker.MessageID] ?? marker.MessageID;
    return point({
      game: 'totk', category: 'shrine', layer, localId: marker.MessageID,
      name: nameEn, position: marker.Translate, region: detail?.region,
      subtitle: totkDungeonText[`${marker.MessageID}_sub`] ?? '',
      description: totkDungeonText[`${marker.MessageID}_sub`] ?? '神庙位置已由对象地图核验。',
      guideUrl: `https://www.zeldadungeon.net/wiki/${nameEn.replace(/ /g, '_')}`,
    });
  });
  const totkTears = totkStatic.markers.DragonTears.map((marker, index) => point({
    game: 'totk', category: 'dragonTear', layer: 'surface', localId: marker.MessageID,
    name: `龙之泪 ${String(index + 1).padStart(2, '0')}`, nameEn: `Dragon Tear ${index + 1}`,
    position: marker.Translate, region: 'surface',
    description: index === 11 ? '第 12 处龙之泪带有前置解锁条件；请按任务进度调查。' : '固定地表图案中的龙之泪位置。',
    guideUrl: 'https://www.powerpyx.com/zelda-tears-of-the-kingdom-all-dragon-tears-locations/',
  }));
  const totkCommonLocations = buildLocationMarkers(totkStatic, totkLocationText, 'totk');
  const totkMarkers = [...totkShrines, ...totkKoroks, ...totkTears, ...buildTotkQuests(), ...totkCommonLocations];

  console.log('整理《旷野之息》与 DLC 数据…');
  const shrineByName = new Map(botwChecklist.shrines.map((shrine) => [slug(shrine.name), shrine]));
  const botwShrines = botwStatic.markers.Dungeon.map((marker) => {
    const nameEn = botwDungeonText[marker.MessageID] ?? botwLocationText[marker.MessageID] ?? marker.MessageID;
    const checklist = shrineByName.get(slug(nameEn));
    return point({
      game: 'botw', category: 'shrine', layer: 'surface', localId: marker.MessageID,
      name: nameEn, position: marker.Translate, region: checklist?.region ?? 'unverified',
      dlc: Boolean(checklist?.dlc), subtitle: checklist?.trial ?? '',
      description: checklist?.trial ?? '神庙位置已由对象地图核验。',
      guideUrl: `https://www.zeldadungeon.net/wiki/${nameEn.replace(/ /g, '_')}`,
      verification: checklist ? 'verified' : 'position-verified-dlc-pending',
    });
  });
  const botwKoroks = botwStatic.markers.Korok.map((marker) => point({
    game: 'botw', category: 'korok', layer: 'surface', localId: marker.id,
    name: `呀哈哈 · ${marker.id}`, nameEn: `Korok ${marker.id}`, position: marker.Translate,
    region: marker.map_name, description: '克洛格解谜地点；每个地点计 1 颗果实。',
    guideUrl: 'https://github.com/zeldamods/objmap',
  }));
  const botwCommonLocations = buildLocationMarkers(botwStatic, botwLocationText, 'botw');
  const botwMarkers = [...botwShrines, ...botwKoroks, ...buildBotwQuests(botwChecklist), ...botwCommonLocations];

  console.log('下载并本地化两作图鉴图片…');
  const [totkCompendium, botwCompendium] = await Promise.all([buildCompendium('totk'), buildCompendium('botw')]);

  await Promise.all([
    writeJson('totk/markers.json', totkMarkers), writeJson('totk/locations.json', buildLocations(totkStatic, totkLocationText, 'totk')),
    writeJson('totk/compendium.json', totkCompendium), writeJson('botw/markers.json', botwMarkers),
    writeJson('botw/locations.json', buildLocations(botwStatic, botwLocationText, 'botw')),
    writeJson('botw/compendium.json', botwCompendium), writeJson('characters.json', CHARACTERS),
  ]);

  const iconRoot = path.join(root, 'public', 'assets', 'icons');
  await ensureDir(iconRoot);
  const icons = [
    ['https://raw.githubusercontent.com/zeldamods/objmap-totk/main/public/icons/shrine.svg', 'shrine.svg'],
    ['https://raw.githubusercontent.com/zeldamods/objmap-totk/main/public/icons/mapicon_korok.png', 'korok.png'],
    ['https://raw.githubusercontent.com/zeldamods/objmap-totk/main/public/icons/tear.svg', 'tear.svg'],
  ];
  await mapLimit(icons, 3, async ([url, filename]) => {
    const response = await fetchWithRetry(url);
    await writeFile(path.join(iconRoot, filename), Buffer.from(await response.arrayBuffer()));
  });
  await downloadLocationIcons();

  const sources = [
    { id: 'zeldamods-objmap-totk', title: 'ZeldaMods — TotK Object Map', author: 'ZeldaMods 及贡献者', url: 'https://github.com/zeldamods/objmap-totk', license: '代码 GPL-3.0；游戏图像与游戏文本权利仍归任天堂等原权利方', usage: '三层瓦片、对象坐标、地名、神庙、呀哈哈与七类设施位置／图标', localFiles: 'public/assets/maps/totk; public/assets/icons; public/data/totk', modification: '瓦片转为 WebP；统一数据 schema；设施点位按对象类型生成，使用对象地图原始 SVG／PNG。原仓库署名：Yoshi.noir 绘制 UI 图标，洞窟与深穴图标来自 Zelda Dungeon；并非任天堂官方提取素材。', retrievedAt },
    { id: 'zeldamods-objmap-botw', title: 'ZeldaMods — BotW Object Map', author: 'ZeldaMods、MrCheeze 及贡献者', url: 'https://github.com/zeldamods/objmap', license: '代码 GPL-3.0；游戏图像与游戏文本权利仍归任天堂等原权利方', usage: '地面瓦片、900 呀哈哈与 136 神庙坐标、地名及四类设施位置', localFiles: 'public/assets/maps/botw; public/data/botw', modification: '瓦片转为 WebP；统一数据 schema；DLC 标识与 CC0 清单交叉核验', retrievedAt },
    { id: 'hyrule-compendium-api', title: 'Hyrule Compendium API', author: 'Aarav Borthakur 及贡献者', url: 'https://github.com/gadhagod/Hyrule-Compendium-API', license: 'API 代码 MIT；游戏图片与原文归任天堂等原权利方', usage: 'TotK 509 与 BotW 389 图鉴条目及 280×280 图片', localFiles: 'public/data/*/compendium.json; public/assets/compendium', modification: '图片本地化为 280×280 WebP quality 80；统一五类 schema；中文翻译保留来源', retrievedAt },
    { id: 'botw-compendium-dlc-check', title: 'Zelda Wiki — BotW Hyrule Compendium Items', author: 'Zelda Wiki 社区贡献者', url: 'https://zeldawiki.wiki/wiki/Hyrule_Compendium_Items_in_Breath_of_the_Wild', license: '社区文字许可与游戏条目权利分别归原权利方；本站仅核验名称与编号事实', usage: '核验 API 未标记的四个普通模式 DLC 条目：One-Hit Obliterator、Monk Maz Koshia、Igneo Talus Titan、Molduking', localFiles: 'scripts/fetch-data.mjs; public/data/botw/compendium.json', modification: '仅按明确名称名单补充 DLC 布尔标识，不改写 API 原始缓存', retrievedAt },
    { id: 'powerpyx-quest-checklist', title: 'PowerPyx — TotK Quest Checklists', author: 'PowerPyx', url: 'https://www.powerpyx.com/zelda-tears-of-the-kingdom-walkthrough-all-quests/', license: '清单与攻略归 PowerPyx；本站仅记录任务名称事实与原始链接，不复制攻略正文', usage: '23 / 60 / 139 / 31 任务名称和分类核验；不采用其图片或地图', localFiles: 'scripts/quest-data.mjs; public/data/totk/markers.json', modification: '拆分四类稳定 ID；无坐标条目标记待核验', retrievedAt },
    { id: 'botw-checklist', title: 'jwodder/botw-checklist', author: 'jwodder 及贡献者', url: 'https://github.com/jwodder/botw-checklist', license: 'CC0-1.0', usage: 'BotW 任务、神庙名称、区域与 DLC 标识核验', localFiles: 'public/data/botw/markers.json', modification: '转换统一 schema；无坐标任务保留待核验状态', retrievedAt },
    { id: 'editorial', title: '项目编辑整理', author: '海拉鲁调查终端贡献者', url: 'https://www.zeldawiki.wiki/', license: '项目原创中文摘要；人物权利与原始游戏设定归任天堂', usage: '主要人物非剧透简介、剧透摘要与关联任务', localFiles: 'scripts/character-data.mjs; public/data/characters.json', modification: '中文撰写；未使用人物立绘，避免来源不明图片', retrievedAt },
  ];
  await writeJson('sources.json', sources);
  await writeJson('manifest.json', {
    schemaVersion: 1,
    generatedAt: retrievedAt,
    games: {
      totk: { markers: totkMarkers.length, mappedMarkers: totkMarkers.filter((item) => item.x !== null).length, korokLocations: totkKoroks.length, korokSeeds: seedTotal, korokFriendLocations: friendCount, shrines: totkShrines.length, dragonTears: totkTears.length, quests: TOTK_QUEST_GROUPS.map(([category, names]) => ({ category, count: names.length })), commonLocationMarkers: Object.fromEntries(['skyviewTower', 'cave', 'dispenser', 'techLab', 'village', 'shop', 'chasm'].map((category) => [category, totkCommonLocations.filter((item) => item.category === category).length])), compendium: totkCompendium.length },
      botw: { markers: botwMarkers.length, mappedMarkers: botwMarkers.filter((item) => item.x !== null).length, korokLocations: botwKoroks.length, korokSeeds: botwKoroks.length, shrines: botwShrines.filter((item) => !item.dlc).length, dlcShrines: botwShrines.filter((item) => item.dlc).length, quests: botwMarkers.filter((item) => ['mainQuest', 'sideQuest', 'shrineQuest'].includes(item.category)).length, commonLocationMarkers: Object.fromEntries(['skyviewTower', 'cave', 'dispenser', 'techLab', 'village', 'shop', 'chasm'].map((category) => [category, botwCommonLocations.filter((item) => item.category === category).length])), compendium: botwCompendium.filter((item) => !item.dlc).length, dlcCompendium: botwCompendium.filter((item) => item.dlc).length },
    },
    knownLimitations: ['任务接受地点尚未逐条核验，因此任务清单可搜索但不会显示伪造地图坐标。', '游戏英文名、图鉴英文说明与部分地名的中文本地化仍待复核。', '高倍瓦片按脚本配置下载；未下载区域保留真实低清预览，不宣称增加道路细节。'],
  });
  console.log(`完成：TotK ${totkKoroks.length}/${seedTotal}，BotW ${botwKoroks.length}；图鉴 ${totkCompendium.length}/${botwCompendium.length}。`);
}

await main();
