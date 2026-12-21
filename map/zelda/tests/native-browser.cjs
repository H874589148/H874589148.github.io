'use strict';
// 可选浏览器回归。使用维护目录安装的 Playwright，不是网页依赖。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { createRequire } = require('node:module');
const { createServer } = require('./static-server.cjs');
const root = path.resolve(__dirname, '..'), workspace = path.resolve(root, '../..');
const output = path.join(workspace, '_tmp', 'zelda-accept');
fs.mkdirSync(output, { recursive: true });
process.env.TEMP = process.env.TMP = output;
process.env.PLAYWRIGHT_BROWSERS_PATH = path.join(output, 'browsers');
const { chromium } = createRequire(path.join(root, 'scripts/package.json'))('playwright');
const chrome = process.env.ZELDA_CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const edge = process.env.ZELDA_EDGE || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const server = createServer();
const failures = [];
async function run(name, executablePath, url, mobile = false, offline = false) {
  const context = await chromium.launchPersistentContext(path.join(output, `profile-${name}-${Date.now()}`), { executablePath, headless: true, viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 }, isMobile: mobile, hasTouch: mobile, acceptDownloads: true, downloadsPath: output });
  const page = context.pages()[0]; page.setDefaultTimeout(12000);
  const errors = [], requests = [], failed = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => requests.push(request.url()));
  page.on('response', response => { if (response.status() >= 400 && !response.url().endsWith('favicon.ico')) failed.push(response.url()); });
  if (offline) await context.setOffline(true);
  const click = async action => {
    const modal = page.locator(`dialog[open] [data-act="${action}"]:visible`);
    await ((await modal.count()) ? modal.first() : page.locator(`[data-act="${action}"]:visible`).first()).click();
  };
  const ready = () => page.waitForFunction(() => Number(document.querySelector('.marker-canvas')?.dataset.markerCount) > 0 && !document.querySelector('.current-region')?.textContent.includes('补齐'));
  try {
    if (name === 'chrome-http' && fs.existsSync(path.join(workspace, '_tmp/zelda-original/dist/index.html'))) {
      const baseline = await context.newPage();
      await baseline.goto(new URL('/_tmp/zelda-original/dist/index.html', url).href);
      await baseline.locator('.leaflet-tile-loaded').first().waitFor(); await baseline.waitForTimeout(500);
      await baseline.screenshot({ path: path.join(output, 'baseline-desktop.png') });
      await baseline.setViewportSize({ width: 390, height: 844 }); await baseline.waitForTimeout(200);
      await baseline.screenshot({ path: path.join(output, 'baseline-mobile.png') }); await baseline.close();
    }
    await page.goto(url); await ready();
    assert.ok(!requests.some(u => /\/compendium\.js|\/characters\.js|\/markers\.(json|js)/.test(u)), '首屏不得读取图鉴、人物和全量点位');
    assert.ok(await page.locator('.native-preview').evaluate(n => n.complete && n.naturalWidth > 0));
    await page.screenshot({ path: path.join(output, `${name}-map.png`) });
    if (!mobile) {
      await page.locator('.map-stage').focus();
      const before = await page.locator('.coordinates').textContent();
      await page.keyboard.press('ArrowRight'); await page.waitForTimeout(150);
      assert.notEqual(await page.locator('.coordinates').textContent(), before);
      await page.keyboard.press('1'); await ready(); assert.equal(await page.locator('[data-act="layer"][data-id="sky"]').getAttribute('aria-pressed'), 'true');
      await page.keyboard.press('2'); await ready();
      const coords = await page.locator('.coordinates').textContent();
      await page.mouse.move(650, 430); await page.mouse.down(); await page.mouse.move(750, 460, { steps: 10 }); await page.mouse.up(); await page.waitForTimeout(200);
      assert.equal((await page.locator('.coordinates').textContent()).split('缩放')[1], coords.split('缩放')[1], '拖动不得触发点击缩放');
    }
    await page.locator('[data-act="game"][data-id="botw"]').click(); await ready();
    assert.ok(await page.locator('[data-act="layer"][data-id="sky"]').isDisabled());
    await page.locator('[data-act="game"][data-id="totk"]').click(); await ready();
    const mixed = await page.evaluate(async () => {
      const a = await ZeldaData.regions('totk', 'surface', { west: -1000, east: 0, south: -1000, north: 0 });
      const b = await ZeldaData.regions('botw', 'surface', { west: -1000, east: 0, south: -1000, north: 0 });
      return [ZeldaData.markers(a).every(m => m.game === 'totk'), ZeldaData.markers(b).every(m => m.game === 'botw')];
    });
    assert.deepEqual(mixed, [true, true]);
    const korok = await page.evaluate(async () => ZeldaData.markers(await ZeldaData.regions('totk', 'surface')).find(m => m.category === 'korok' && m.seedWeight === 2).id);
    await page.goto(url + '#/?marker=' + korok); await page.locator('.marker-detail:not([hidden])').waitFor(); await ready();
    await click('close-marker');
    const stage = await page.locator('.map-stage').boundingBox();
    await page.mouse.click(stage.x + stage.width / 2, stage.y + stage.height / 2);
    await page.waitForFunction(id => JSON.parse(localStorage.getItem('zelda-pad:v1:state'))?.discovered.totk.includes(id), korok);
    await click('undo');
    await page.waitForFunction(id => !JSON.parse(localStorage.getItem('zelda-pad:v1:state'))?.discovered.totk.includes(id), korok);
    await click('reset-view'); await ready();
    if (await page.locator('.tile-warning').isVisible()) await click('hide-warning');
    if (await page.locator('#notice').isVisible()) await click('hide-notice');
    if (!(await page.locator('.filter-panel').isVisible())) await click('filters');
    for (const key of ['skyviewTower', 'cave', 'dispenser', 'techLab', 'village', 'shop', 'chasm']) {
      await page.locator(`.filter-row:has([data-filter="${key}"])`).click();
      assert.ok(await page.locator(`[data-filter="${key}"]`).isChecked());
    }
    await page.locator('[data-toggle="allMarkersHidden"]').check();
    await page.waitForFunction(() => document.querySelector('.marker-canvas').dataset.markerCount === '0');
    await page.locator('[data-toggle="allMarkersHidden"]').uncheck();
    await click('quests'); await page.locator('.quest-list .quest-item').first().waitFor();
    await page.locator('[data-input="quest"]').fill('塞尔达');
    assert.ok(await page.locator('.quest-item').count() > 0);
    const questId = await page.locator('[data-quest]').first().getAttribute('data-quest');
    await page.locator('[data-quest]').first().check({ force: true });
    await page.waitForTimeout(250);
    assert.ok(await page.evaluate(id => JSON.parse(localStorage.getItem('zelda-pad:v1:state')).discovered.totk.includes(id), questId));
    await click('hide-quests');
    if (await page.locator('#notice').isVisible()) await click('hide-notice');
    await click('search'); await page.locator('[data-input="global-search"]').fill('Horse');
    await page.locator('.search-results [data-act="search-result"]').first().waitFor();
    await page.locator('.search-results [data-act="search-result"]').first().click();
    await page.locator('dialog .compendium-detail').waitFor();
    assert.ok((await page.locator('dialog').textContent()).includes('Horse'));
    await click('close-dialog');
    await page.screenshot({ path: path.join(output, `${name}-compendium.png`) });
    await page.locator('[data-input="library"]').fill('');
    assert.equal(await page.locator('.compendium-card').count(), 60);
    await click('more'); assert.equal(await page.locator('.compendium-card').count(), 120);
    await page.locator('[data-act="category"][data-id="monsters"]').click();
    assert.ok((await page.locator('.result-summary').textContent()).includes('110'));
    await page.goto(url + '#/characters?character=totk-character-link');
    await page.locator('dialog .character-detail').waitFor();
    assert.ok((await page.locator('#character-spoiler').textContent()).includes('此段包含'));
    await click('spoilers'); assert.ok(!(await page.locator('#character-spoiler').textContent()).includes('此段包含'));
    assert.equal(await page.evaluate(() => document.activeElement.dataset.act), 'spoilers');
    await page.screenshot({ path: path.join(output, `${name}-character.png`) });
    await click('related-quest'); await page.locator('.marker-detail:not([hidden])').waitFor();
    await page.goto(url + '#/sources'); await page.locator('.source-card').first().waitFor(); assert.equal(await page.locator('.source-card').count(), 10);
    await click('settings');
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('zelda-pad:v1:state')).spoilersHidden === false);
    const beforeInvalid = await page.evaluate(() => localStorage.getItem('zelda-pad:v1:state'));
    await page.locator('#backup-file').setInputFiles({ name: 'invalid.json', mimeType: 'application/json', buffer: Buffer.from('{broken') });
    await page.waitForFunction(() => document.querySelector('#backup-message')?.textContent.includes('导入失败'));
    assert.equal(await page.evaluate(() => localStorage.getItem('zelda-pad:v1:state')), beforeInvalid);
    const download = page.waitForEvent('download'); await click('export');
    const saved = await download; await saved.saveAs(path.join(output, `${name}-backup.json`));
    const backup = JSON.parse(fs.readFileSync(path.join(output, `${name}-backup.json`), 'utf8')); assert.ok(backup.discovered.totk.includes(questId));
    await page.locator('#backup-file').setInputFiles({ name: 'restore.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
    await page.waitForFunction(() => document.querySelector('#backup-message')?.textContent.includes('备份已导入'));
    page.once('dialog', d => d.accept()); await page.locator('[data-act="reset-progress"][data-id="botw"]').click();
    await page.waitForTimeout(250);
    assert.ok(await page.evaluate(id => JSON.parse(localStorage.getItem('zelda-pad:v1:state')).discovered.totk.includes(id), questId));
    await click('close-dialog');
    await page.goto(url + '#/compendium?entry=botw-compendium-creatures-1');
    await page.locator('.compendium-detail').waitFor(); await page.reload(); await page.locator('.compendium-detail').waitFor();
    if (mobile) {
      await click('close-dialog'); await page.setViewportSize({ width: 844, height: 390 });
      await page.screenshot({ path: path.join(output, `${name}-landscape.png`) });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      assert.ok(await page.locator('.mobile-nav').isVisible(), '手机横屏仍可切换页面');
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(url + '#/'); await ready();
      const session = await context.newCDPSession(page);
      const zoomBefore = await page.locator('.coordinates').textContent();
      await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 190, y: 390, id: 1 }, { x: 270, y: 390, id: 2 }] });
      for (let i = 1; i <= 8; i++) await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 190 - i * 4, y: 390, id: 1 }, { x: 270 + i * 4, y: 390, id: 2 }] });
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await ready();
      assert.notEqual(await page.locator('.coordinates').textContent(), zoomBefore, '真实触控事件必须触发捏合');
      assert.equal(await page.locator('.marker-detail').isVisible(), false, '捏合结束不得误开详情');
      await click('filters');
      const handle = await page.locator('.filter-panel [data-drawer-handle]').boundingBox();
      await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 190, y: handle.y + 10, id: 1 }] });
      await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 190, y: handle.y + 115, id: 1 }] });
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await page.waitForFunction(() => document.querySelector('.filter-panel').hidden);
      await session.detach();
    }
    const legacy = url.replace(/index\.html$/, 'dist/index.html') + '?migration=1#/compendium?entry=botw-compendium-creatures-1';
    await page.goto(legacy); await page.locator('.compendium-detail').waitFor();
    assert.ok(page.url().includes('index.html?migration=1#/compendium?entry=botw-compendium-creatures-1'));
    assert.ok(!page.url().includes('/dist/'), '旧入口应转向正式入口');
    await page.goto(url + '#/sources'); await page.locator('.source-card').first().waitFor();
    await page.goBack(); await page.locator('.compendium-detail').waitFor();
    await page.goForward(); await page.locator('.source-card').first().waitFor();
    if (name === 'chrome-http') {
      const old = await page.evaluate(() => {
        const value = ZeldaCore.defaults(); value.discovered.totk = ['totk-legacy']; value.discovered.botw = ['botw-legacy'];
        value.filters.totk.shop = true; value.views.totk.center = [200, -300]; value.views.totk.zoom = 4;
        localStorage.setItem(ZeldaCore.STORAGE_KEY, JSON.stringify(value)); return value;
      });
      await page.goto(url + '#/'); await page.reload(); await ready();
      assert.ok((await page.locator('.coordinates').textContent()).includes('X -300'));
      assert.ok(await page.locator('[data-filter="shop"]').isChecked());
      await click('settings');
      await page.locator('#backup-file').setInputFiles({ name: 'too-large.json', mimeType: 'application/json', buffer: Buffer.alloc(2 * 1024 * 1024 + 1, ' ') });
      await page.waitForFunction(() => document.querySelector('#backup-message')?.textContent.includes('2 MiB'));
      assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem(ZeldaCore.STORAGE_KEY))), old);
      await click('close-dialog');
      let blocked = 0;
      await page.route('**/data/totk/quests.js', r => { blocked++; return r.abort(); });
      await page.reload(); await page.locator('.map-load-error:not([hidden])').waitFor();
      assert.ok((await page.locator('.map-load-error').textContent()).includes('data/totk/quests.js'));
      await page.unroute('**/data/totk/quests.js'); await click('retry-map'); await ready(); assert.ok(blocked > 0);
      await page.route('**/data/totk/regions/sky/*.js', async r => { await new Promise(resolve => setTimeout(resolve, 350)); await r.continue(); });
      await page.locator('[data-act="layer"][data-id="sky"]').click(); await page.waitForTimeout(150);
      await page.locator('[data-act="layer"][data-id="depths"]').click(); await page.waitForTimeout(500);
      await page.waitForFunction(() => !document.querySelector('.current-region').textContent.includes('补齐'));
      assert.ok((await page.locator('.native-preview').getAttribute('src')).includes('/depths/'));
      assert.equal(await page.locator('[data-act="layer"][data-id="depths"]').getAttribute('aria-pressed'), 'true');
      await page.unrouteAll({ behavior: 'wait' });
      await click('reset-view'); await ready();
      let tileBlocked = false;
      await page.route('**/assets/maps/totk/surface/3/*/*.webp', r => { tileBlocked = true; return r.abort(); });
      await page.reload(); await ready();
      await page.waitForFunction(() => !!document.querySelector('.native-tiles img[data-failed]'));
      assert.ok(tileBlocked); assert.ok(await page.locator('.native-tiles img').evaluateAll(list => list.some(n => n.complete && n.naturalWidth > 0)));
      await page.unroute('**/assets/maps/totk/surface/3/*/*.webp'); await click('retry-map');
      await page.waitForFunction(() => !document.querySelector('.native-tiles img[data-failed]'));
      await context.addInitScript(() => { Storage.prototype.setItem = () => { throw new DOMException('测试存储限额', 'QuotaExceededError'); }; });
      await page.reload(); await ready(); await click('zoom-in');
      await page.waitForFunction(() => document.querySelector('#notice')?.textContent.includes('仅在当前页面有效'));
      await click('settings');
      const memoryDownload = page.waitForEvent('download'); await click('export');
      await (await memoryDownload).saveAs(path.join(output, 'memory-only-backup.json'));
      assert.equal(JSON.parse(fs.readFileSync(path.join(output, 'memory-only-backup.json'), 'utf8')).views.totk.zoom, 4);
    }
    assert.deepEqual(errors, []); assert.deepEqual(failed, []);
    assert.ok(!requests.some(u => /^https?:/.test(u) && !u.startsWith('http://127.0.0.1:')), '不能自动请求外站');
    console.log(`通过：${name}，${requests.length} 次本地资源读取，无外站请求和脚本异常`);
  } catch (error) {
    await page.screenshot({ path: path.join(output, `${name}-failure.png`) }).catch(() => {});
    console.error(`失败：${name}`, error, errors); failures.push(name);
  } finally { await context.close(); }
}
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const http = `http://127.0.0.1:${server.address().port}`;
  const portable = path.join(output, `独立运行目录 ${Date.now()}`);
  for (const name of ['index.html', 'css', 'js', 'data', 'public/assets', 'dist/index.html']) {
    const target = path.join(portable, name); fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.cpSync(path.join(root, name), target, { recursive: true });
  }
  const file = pathToFileURL(path.join(portable, 'index.html')).href;
  try {
    const filter = process.env.ZELDA_CASE;
    const cases = [['chrome-file', chrome, file, false, true], ['edge-file', edge, file, false, true], ['chrome-http', chrome, `${http}/map/zelda/index.html`], ['mobile-subpath', chrome, `${http}/test-repo/map/zelda/index.html`, true]];
    for (const args of cases) if (!filter || args[0] === filter) await run(...args);
  } finally { server.close(); }
  if (failures.length) process.exitCode = 1;
})().catch(error => { console.error(error); server.close(); process.exitCode = 1; });
