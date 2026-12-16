import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const categories = ['skyviewTower', 'cave', 'dispenser', 'techLab', 'village', 'shop', 'chasm'];

const shopNames = {
  ShopBougu: 'Armor Shop', ShopColor: 'Dye Shop', ShopJewel: 'Jewelry Shop',
  ShopYadoya: 'Inn', ShopYorozu: 'General Store', Drink: 'Drink Stand',
  Battery: 'Crystal Exchange', Star: 'Star Fragment Exchange', Sword: 'Swordsmith',
};
const shopIcons = {
  ShopBougu: 'shopArmor', ShopColor: 'shopDye', ShopJewel: 'shopJewel',
  ShopYadoya: 'shopInn', ShopYorozu: 'shopGeneral', Drink: 'drink',
  Battery: 'battery', Star: 'star', Sword: 'sword',
};

export const LOCATION_ICON_FILES = {
  tower: 'tower.svg', oldTower: 'mapicon_tower.svg', cave: 'cave.png', chasm: 'chasm.png',
  dispenser: 'dispenser.svg', lab: 'mapicon_labo.svg', village: 'mapicon_village.svg',
  stable: 'mapicon_hatago.svg', shopArmor: 'mapicon_shop_bougu.svg',
  shopDye: 'mapicon_shop_color.svg', shopJewel: 'mapicon_shop_jewel.svg',
  shopInn: 'mapicon_shop_yadoya.svg', shopGeneral: 'mapicon_shop_yorozu.svg',
  drink: 'drink.svg', battery: 'battery.svg', star: 'star.svg', sword: 'sword.svg',
};

function slug(value) {
  return String(value).replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();
}

function gridRegion(marker) {
  return marker.map_name?.match(/[A-J]-[1-8]$/)?.[0] ?? 'surface';
}

function makePoint(game, category, marker, index, text) {
  const rawId = Array.isArray(marker.MessageID) ? marker.MessageID[0] : marker.MessageID ?? marker.id ?? marker.hash_id ?? `${marker.SaveFlag}-${marker.Icon}`;
  const messageId = typeof marker.MessageID === 'string' ? marker.MessageID : undefined;
  const nameEn = text[messageId] ?? marker.name ?? shopNames[marker.Icon] ?? rawId;
  const layer = category === 'dispenser' && marker.map_name?.startsWith('Sky') ? 'sky' : 'surface';
  const descriptions = {
    skyviewTower: game === 'totk' ? '鸟望台位置由 ZeldaMods 对象地图核验。' : '希卡塔位置由 ZeldaMods 对象地图核验。',
    cave: '洞窟入口位置；同一洞窟的多个入口分别标记，不包含水井。',
    dispenser: '左纳乌装置制造机位置；可用装置种类以游戏内为准。',
    techLab: '古代研究所位置由 ZeldaMods 对象地图核验。',
    village: marker.Icon === 'Hatago' ? '驿站位置由 ZeldaMods 对象地图核验。' : '村庄位置由 ZeldaMods 对象地图核验。',
    shop: '商店或服务设施位置；营业内容以游戏内为准。',
    chasm: '通往地底的深穴入口位置。',
  };
  return {
    id: `${game}-${category}-${layer}-${slug(rawId)}-${index + 1}`,
    game, category, layer, name: nameEn, nameEn,
    x: marker.Translate.X, y: marker.Translate.Y, z: marker.Translate.Z,
    region: gridRegion(marker), regionZh: '地面', dlc: false, seedWeight: 1,
    description: descriptions[category],
    messageId, icon: category === 'skyviewTower' ? (game === 'totk' ? 'tower' : 'oldTower')
      : category === 'village' ? (marker.Icon === 'Hatago' ? 'stable' : 'village')
        : category === 'shop' ? shopIcons[marker.Icon] : category === 'techLab' ? 'lab' : category,
    source: game === 'totk' ? 'zeldamods-objmap-totk' : 'zeldamods-objmap-botw',
    verification: 'verified', localizationStatus: 'pending',
  };
}

export function buildLocationMarkers(staticData, text, game) {
  const groups = [
    ['skyviewTower', staticData.markers.Tower ?? []],
    ['techLab', staticData.markers.Labo ?? []],
    ['village', (staticData.markers.Place ?? []).filter((marker) => ['Village', 'Hatago'].includes(marker.Icon))],
    ['shop', staticData.markers.Shop ?? []],
    ['cave', (staticData.markers.Cave ?? []).filter((marker) => marker.Icon === 'Cave')],
    ['chasm', staticData.markers.Chasm ?? []],
    ['dispenser', staticData.markers.Dispensers ?? []],
  ];
  return groups.flatMap(([category, markers]) => markers.map((marker, index) => makePoint(game, category, marker, index, text)));
}

export async function downloadLocationIcons() {
  const output = path.join(root, 'public', 'assets', 'icons');
  await mkdir(output, { recursive: true });
  await Promise.all(Object.entries(LOCATION_ICON_FILES).map(async ([key, filename]) => {
    const response = await fetch(`https://raw.githubusercontent.com/zeldamods/objmap-totk/main/public/icons/${filename}`, { signal: AbortSignal.timeout(45000) });
    if (!response.ok) throw new Error(`图标下载失败 ${filename}: ${response.status}`);
    await writeFile(path.join(output, filename), Buffer.from(await response.arrayBuffer()));
  }));
}

async function refreshFromCache() {
  const manifest = JSON.parse(await readFile(path.join(root, 'public/data/manifest.json'), 'utf8'));
  for (const game of ['totk', 'botw']) {
    const [staticData, text, existing] = await Promise.all([
      readFile(path.join(root, `scripts/.cache/${game}-static.json`), 'utf8').then(JSON.parse),
      readFile(path.join(root, `scripts/.cache/${game}-location-text.json`), 'utf8').then(JSON.parse),
      readFile(path.join(root, `public/data/${game}/markers.json`), 'utf8').then(JSON.parse),
    ]);
    const additions = buildLocationMarkers(staticData, text, game);
    const markers = [...existing.filter((marker) => !categories.includes(marker.category)), ...additions];
    await writeFile(path.join(root, `public/data/${game}/markers.json`), `${JSON.stringify(markers, null, 2)}\n`);
    manifest.games[game].markers = markers.length;
    manifest.games[game].mappedMarkers = markers.filter((marker) => marker.x !== null).length;
    manifest.games[game].commonLocationMarkers = Object.fromEntries(categories.map((category) => [category, additions.filter((marker) => marker.category === category).length]));
  }
  const sourcesFile = path.join(root, 'public/data/sources.json');
  const sources = JSON.parse(await readFile(sourcesFile, 'utf8'));
  for (const id of ['zeldamods-objmap-totk', 'zeldamods-objmap-botw']) {
    const source = sources.find((entry) => entry.id === id);
    if (source) {
      source.usage = id === 'totk' ? '三层瓦片、对象坐标、地名、神庙、呀哈哈与七类设施位置／图标' : '地面瓦片、对象坐标、地名、神庙、呀哈哈与四类设施位置';
      source.modification = '统一数据 schema；设施点位按对象类型生成，使用对象地图原始 SVG／PNG。原仓库署名：Yoshi.noir 绘制 UI 图标，洞窟与深穴图标来自 Zelda Dungeon；并非任天堂官方提取素材。';
    }
  }
  await writeFile(sourcesFile, `${JSON.stringify(sources, null, 2)}\n`);
  await writeFile(path.join(root, 'public/data/manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  await downloadLocationIcons();
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  await refreshFromCache();
  console.log('七类设施点位与原对象地图图标已更新。');
}
