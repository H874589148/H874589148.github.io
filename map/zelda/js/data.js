/* 经典脚本资料加载器：HTTP 与 file:// 使用相同加载路径。 */
(function (root) {
  'use strict';
  const base = new URL('../', document.currentScript.src);
  const values = new Map(), pending = new Map(), datasets = new Map();
  let catalog = { files: {}, tiles: {} };
  const asset = value => {
    const relative = String(value).replace(/^\/?assets\//, 'public/assets/');
    if (!relative.startsWith('public/assets/') || relative.includes('..') || relative.includes('\\')) throw new Error('无效的本地素材路径');
    return new URL(relative, base).href;
  };
  function register(key, value) {
    const script = document.currentScript;
    if (script?.dataset.expired) return;
    if (!script || script.dataset.key !== key || !Object.hasOwn(catalog.files, key)) throw new Error(`资料注册键不匹配：${key}`);
    values.set(key, value);
  }
  function load(key) {
    if (values.has(key)) return Promise.resolve(values.get(key));
    if (pending.has(key)) return pending.get(key);
    if (!Object.hasOwn(catalog.files, key)) return Promise.reject(new Error(`资料清单缺少：${key}`));
    const url = catalog.files[key];
    if (!/^data\/[\w/-]+\.js$/.test(url)) return Promise.reject(new Error('资料路径不在本地白名单中'));
    const promise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.dataset.key = key;
      script.src = new URL(url, base).href;
      let settled = false;
      const finish = error => {
        if (settled) return;
        settled = true; script.dataset.expired = 'true';
        clearTimeout(timer);
        script.onload = script.onerror = null;
        script.remove();
        if (error) { values.delete(key); reject(error); }
        else resolve(values.get(key));
      };
      const timer = setTimeout(() => finish(new Error(`读取超时：${url}`)), 20000);
      script.onload = () => finish(values.has(key) ? null : new Error(`资料未正确注册：${url}`));
      script.onerror = () => finish(new Error(`无法读取本地资料：${url}。请检查文件完整性后重试。`));
      document.head.append(script);
    }).catch(error => { pending.delete(key); throw error; });
    pending.set(key, promise);
    return promise;
  }
  async function game(id) {
    if (!root.ZeldaCore.games.includes(id)) throw new Error('未知游戏');
    if (datasets.has(id)) return datasets.get(id);
    const task = Promise.all([load(`${id}/quests`), load(`${id}/locations`), load(`${id}/marker-regions`)]).then(([quests, locations, regions]) => ({ game: id, quests, locations, regions, chunks: new Map() })).catch(error => { datasets.delete(id); throw error; });
    datasets.set(id, task);
    return task;
  }
  async function regions(id, layer, bounds) {
    const data = await game(id);
    const needed = data.regions.filter(r => (!layer || r.layer === layer) && (!bounds || root.ZeldaCore.intersects(r, bounds)));
    // 小队列限制脚本请求并发，Promise 按完整游戏路径复用。
    let cursor = 0;
    await Promise.all(Array.from({ length: Math.min(6, needed.length) }, async () => {
      while (cursor < needed.length) {
        const region = needed[cursor++];
        if (data.chunks.has(region.id)) continue;
        const key = region.url.replace(/^\/data\//, '').replace(/\.json$/, '');
        if (!key.startsWith(`${id}/regions/`)) throw new Error('分块游戏不匹配');
        const markers = await load(key);
        if (!Array.isArray(markers) || markers.some(m => m.game !== id || m.layer !== region.layer)) throw new Error(`分块内容不匹配：${key}`);
        data.chunks.set(region.id, markers);
      }
    }));
    return data;
  }
  const markers = data => [...data.quests, ...[...data.chunks.values()].flat()];
  root.ZeldaData = { register, load, game, regions, markers, asset, base, setCatalog(value) { catalog = value; }, tiles(game, layer) { return catalog.tiles[`${game}/${layer}`] || {}; } };
})(globalThis);
