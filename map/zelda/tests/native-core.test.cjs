'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const context = vm.createContext({ console });
vm.runInContext(fs.readFileSync(path.join(root, 'js/core.js'), 'utf8'), context);
const C = context.ZeldaCore;
const json = relative => JSON.parse(fs.readFileSync(path.join(root, 'public/data', relative), 'utf8'));
const plain = value => JSON.parse(JSON.stringify(value));
test('五点校准、多缩放反投影及旧存档中心顺序', () => {
  for (const [x, z] of [[0, 0], [-780, 1660], [-3100, -2700], [3900, -2600], [1700, 3300]]) {
    const point = C.project(x, z, 3);
    assert.equal(point.x, (x + 6000) / 8); assert.equal(point.y, (z + 5000) / 8);
    for (const zoom of [2, 3, 4.5, 7, 10]) {
      const p = C.project(x, z, zoom), w = C.unproject(p.x, p.y, zoom);
      assert.ok(Math.abs(w.x - x) < 1e-8 && Math.abs(w.z - z) < 1e-8);
    }
  }
  assert.equal(C.unit(0, 0), 'F-5');
});
test('存储默认值、旧筛选补齐、去重与两作隔离', () => {
  const old = plain(C.defaults());
  old.discovered.totk = ['totk-1', 'totk-1']; old.discovered.botw = ['botw-2'];
  delete old.filters.totk.shop; old.views.botw.layer = 'depths';
  const state = C.normalize(old);
  assert.deepEqual(plain(state.discovered), { totk: ['totk-1'], botw: ['botw-2'] });
  assert.equal(state.filters.totk.shop, false); assert.equal(state.views.botw.layer, 'surface');
  assert.equal(state.schemaVersion, 1); assert.equal(C.STORAGE_KEY, 'zelda-pad:v1:state');
});
test('无效备份拒绝；原型键不流入输出', () => {
  for (const change of [s => s.schemaVersion = 2, s => s.game = 'bad', s => s.views.totk.zoom = Infinity, s => s.views.totk.center = [0, NaN], s => s.discovered.botw = {}, s => s.discovered.totk = null, s => s.filters.totk.shop = 'true']) {
    const state = C.defaults(); change(state); assert.throws(() => C.normalize(state));
  }
  const input = JSON.parse(JSON.stringify(C.defaults()).replace('"schemaVersion":1', '"__proto__":{"polluted":true},"schemaVersion":1'));
  assert.equal(Object.hasOwn(C.normalize(input), '__proto__'), false);
});
test('空间分块边界、地点和果实统计独立于渲染筛选', () => {
  for (const game of C.games) {
    const all = json(`${game}/markers.json`), index = C.grid(all);
    let koroks = [];
    for (const layer of ['sky', 'surface', 'depths']) koroks.push(...index.query(layer, { west: -6000, east: 6000, south: -5000, north: 5000 }));
    const s = C.stats(koroks, new Set());
    assert.equal(s.locations, 900); assert.equal(s.seeds, game === 'totk' ? 1000 : 900);
    const bounds = { west: -2000, east: 2000, south: -2000, north: 2000 };
    const expected = all.filter(m => m.layer === 'surface' && C.inside(m, bounds));
    assert.deepEqual(plain(index.query('surface', bounds).map(m => m.id).sort()), expected.map(m => m.id).sort());
  }
});
test('点位数量、分块并集、中文与全部图鉴图片引用', () => {
  let compendium = 0;
  for (const [game, count] of [['totk', 1669], ['botw', 1266]]) {
    const all = json(`${game}/markers.json`), regions = json(`${game}/marker-regions.json`), quests = json(`${game}/quests.json`);
    assert.equal(all.length, count);
    const chunks = regions.flatMap(r => json(r.url.replace('/data/', ''))), ids = [...quests, ...chunks].map(m => m.id);
    assert.equal(new Set(ids).size, all.length); assert.deepEqual(ids.sort(), all.map(m => m.id).sort());
    assert.ok(all.every(m => /[\u3400-\u9fff]/.test(m.name)));
    for (const item of json(`${game}/compendium.json`)) {
      assert.ok(fs.existsSync(path.join(root, 'public', item.image))); assert.ok(item.image.endsWith('.webp')); compendium++;
    }
  }
  assert.equal(compendium, 898);
});
test('中英编号、区域与近似名称搜索保持可用', () => {
  const items = [{ kind: 'entry', value: { name: '马', nameEn: 'Horse', entryId: 1, commonLocations: ['海拉鲁平原'] } }, { kind: 'marker', value: { name: '初始神庙', category: 'shrine', regionZh: '海拉鲁' } }];
  for (const term of ['马', 'horse', '1', '海拉鲁平原', 'Hrose']) assert.equal(C.search(items, term)[0].value.entryId, 1);
  assert.equal(C.search(items, '')[0].kind, 'marker');
});
test('运行脚本与源 JSON 一致，瓦片清单只含真实文件', () => {
  let catalog;
  vm.runInNewContext(fs.readFileSync(path.join(root, 'data/catalog.js'), 'utf8'), { ZeldaData: { setCatalog(value) { catalog = value; } } });
  for (const [key, url] of Object.entries(catalog.files)) {
    let registered;
    vm.runInNewContext(fs.readFileSync(path.join(root, url), 'utf8'), { ZeldaData: { register(id, value) { assert.equal(id, key); registered = value; } } });
    assert.deepEqual(plain(registered), json(`${key}.json`));
  }
  for (const [group, tiles] of Object.entries(catalog.tiles)) for (const key of Object.keys(tiles)) assert.ok(fs.existsSync(path.join(root, 'public/assets/maps', group, `${key}.webp`)));
});
