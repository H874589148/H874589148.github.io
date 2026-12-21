/* 原生纯计算层：坐标、空间查询、搜索与版本化存档。 */
(function (root) {
  'use strict';
  const games = ['totk', 'botw'];
  const categories = { shrine: '神庙', korok: '克洛格果实', mainQuest: '主剧情挑战', sideAdventure: '情节挑战', sideQuest: '迷你／支线任务', shrineQuest: '神庙挑战', dragonTear: '龙之泪', skyviewTower: '鸟望台／希卡塔', cave: '洞窟入口', dispenser: '左纳乌装置制造机', techLab: '古代研究所', village: '村庄与驿站', shop: '商店与服务设施', chasm: '深穴' };
  const compendiumCategories = { creatures: '生物', monsters: '怪物', materials: '材料', equipment: '装备', treasure: '宝物' };
  const icons = { shrine: 'shrine.svg', korok: 'korok.png', dragonTear: 'tear.svg', tower: 'tower.svg', oldTower: 'mapicon_tower.svg', cave: 'cave.png', chasm: 'chasm.png', dispenser: 'dispenser.svg', lab: 'mapicon_labo.svg', village: 'mapicon_village.svg', stable: 'mapicon_hatago.svg', shopArmor: 'mapicon_shop_bougu.svg', shopDye: 'mapicon_shop_color.svg', shopJewel: 'mapicon_shop_jewel.svg', shopInn: 'mapicon_shop_yadoya.svg', shopGeneral: 'mapicon_shop_yorozu.svg', drink: 'drink.svg', battery: 'battery.svg', star: 'star.svg', sword: 'sword.svg', techLab: 'mapicon_labo.svg', skyviewTower: 'tower.svg', shop: 'mapicon_shop_yorozu.svg' };
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const scale = zoom => 2 ** (zoom - 6);
  const project = (x, z, zoom) => ({ x: (x + 6000) * scale(zoom), y: (z + 5000) * scale(zoom) });
  const unproject = (x, y, zoom) => ({ x: x / scale(zoom) - 6000, z: y / scale(zoom) - 5000 });
  const unit = (x, z) => `${String.fromCharCode(65 + Math.max(0, Math.floor((x + 5000) / 1000)))}-${Math.max(0, Math.floor((z + 4000) / 1000)) + 1}`;
  const intersects = (r, b) => r.minX <= b.east && r.maxX >= b.west && r.minZ <= b.north && r.maxZ >= b.south;
  const inside = (m, b) => Number.isFinite(m.x) && Number.isFinite(m.z) && m.x >= b.west && m.x <= b.east && m.z >= b.south && m.z <= b.north;
  function defaults() {
    const filters = Object.fromEntries(Object.keys(categories).map(k => [k, k === 'shrine' || k === 'korok']));
    return { schemaVersion: 1, game: 'totk', views: { totk: { center: [0, 0], zoom: 3, layer: 'surface' }, botw: { center: [0, 0], zoom: 3, layer: 'surface' } }, filters: { totk: { ...filters }, botw: { ...filters } }, dlc: { totk: false, botw: false }, discoveryFilter: 'all', allMarkersHidden: false, spoilersHidden: true, reducedMotion: false, discovered: { totk: [], botw: [] } };
  }
  function normalize(value) {
    const object = v => v && typeof v === 'object' && !Array.isArray(v);
    const fail = () => { throw new Error('备份格式或版本无效'); };
    if (!object(value) || value.schemaVersion !== 1 || !games.includes(value.game)) fail();
    const result = defaults();
    result.game = value.game;
    for (const key of ['views', 'filters', 'dlc', 'discovered']) if (!object(value[key])) fail();
    for (const key of ['allMarkersHidden', 'spoilersHidden', 'reducedMotion']) {
      if (typeof value[key] !== 'boolean') fail();
      result[key] = value[key];
    }
    if (!['all', 'discovered', 'undiscovered'].includes(value.discoveryFilter)) fail();
    result.discoveryFilter = value.discoveryFilter;
    for (const game of games) {
      const view = value.views[game];
      if (view !== undefined) {
        if (!object(view) || !Array.isArray(view.center) || view.center.length !== 2 || !view.center.every(Number.isFinite) || !Number.isFinite(view.zoom) || view.zoom < 2 || view.zoom > 10 || !['sky', 'surface', 'depths'].includes(view.layer)) fail();
        result.views[game] = { center: [clamp(view.center[0], -5000, 5000), clamp(view.center[1], -6000, 6000)], zoom: view.zoom, layer: game === 'botw' ? 'surface' : view.layer };
      }
      const filters = value.filters[game];
      if (filters !== undefined) {
        if (!object(filters) || Object.values(filters).some(v => typeof v !== 'boolean')) fail();
        for (const key of Object.keys(categories)) if (Object.hasOwn(filters, key)) result.filters[game][key] = filters[key];
      }
      if (value.dlc[game] !== undefined && typeof value.dlc[game] !== 'boolean') fail();
      result.dlc[game] = game === 'botw' && Boolean(value.dlc[game]);
      const ids = value.discovered[game] === undefined ? [] : value.discovered[game];
      if (!Array.isArray(ids) || ids.some(id => typeof id !== 'string' || id.length > 300)) fail();
      result.discovered[game] = [...new Set(ids)];
    }
    return result;
  }
  function stats(markers, discovered) {
    const koroks = markers.filter(m => m.category === 'korok');
    const found = koroks.filter(m => discovered.has(m.id));
    const sum = a => a.reduce((n, m) => n + m.seedWeight, 0);
    return { locations: koroks.length, seeds: sum(koroks), discoveredLocations: found.length, discoveredSeeds: sum(found), undiscoveredLocations: koroks.length - found.length, undiscoveredSeeds: sum(koroks) - sum(found) };
  }
  function grid(markers) {
    const cells = new Map();
    for (const m of markers) {
      if (!Number.isFinite(m.x) || !Number.isFinite(m.z) || !m.layer) continue;
      const key = `${m.layer}/${Math.floor(m.x / 2000)}/${Math.floor(m.z / 2000)}`;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(m);
    }
    return { query(layer, bounds) {
      const result = [];
      const west = Math.max(-6000, bounds.west), east = Math.min(6000, bounds.east);
      const south = Math.max(-5000, bounds.south), north = Math.min(5000, bounds.north);
      for (let x = Math.floor(west / 2000); x <= Math.floor(east / 2000); x++) {
        for (let z = Math.floor(south / 2000); z <= Math.floor(north / 2000); z++) {
          for (const m of cells.get(`${layer}/${x}/${z}`) || []) if (inside(m, bounds)) result.push(m);
        }
      }
      return result;
    } };
  }
  const text = v => String(v ?? '').normalize('NFKC').toLowerCase().replace(/[’‘]/g, "'").trim();
  function distance(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i), previous;
    for (let i = 1; i <= a.length; i++) {
      const next = [i];
      for (let j = 1; j <= b.length; j++) {
        next[j] = Math.min(next[j - 1] + 1, prev[j] + 1, prev[j - 1] + (a[i - 1] !== b[j - 1]));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) next[j] = Math.min(next[j], previous[j - 2] + 1);
      }
      if (Math.min(...next) > max) return max + 1;
      previous = prev; prev = next;
    }
    return prev[b.length];
  }
  function search(items, query, limit = 24) {
    const term = text(query).slice(0, 100);
    if (!term) return items.filter(i => i.value.category === 'shrine').slice(0, 8);
    const tokens = term.split(/\s+/);
    return items.map((item, i) => {
      const m = item.value;
      const names = [m.name, m.nameEn, m.entryId].filter(v => v !== undefined).map(text);
      const fields = [...names, text([m.regionZh, m.region, m.role, ...(m.commonLocations || []), ...(m.commonLocationsEn || [])].join(' '))];
      let score = names.includes(term) ? 0 : names.some(n => n.startsWith(term)) ? 1 : names.some(n => n.includes(term)) ? 2 : tokens.every(t => fields.some(f => f.includes(t))) ? 3 : Infinity;
      if (!Number.isFinite(score) && term.length >= 3 && term.length <= 40) {
        const max = term.length < 6 ? 1 : 2;
        if (names.some(n => n.length <= 60 && distance(n, term, max) <= max)) score = 4;
      }
      return { item, score, i };
    }).filter(r => Number.isFinite(r.score)).sort((a, b) => a.score - b.score || a.i - b.i).slice(0, limit).map(r => r.item);
  }
  root.ZeldaCore = { games, categories, compendiumCategories, icons, clamp, scale, project, unproject, unit, intersects, inside, defaults, normalize, stats, grid, text, search, STORAGE_KEY: 'zelda-pad:v1:state' };
})(globalThis);
