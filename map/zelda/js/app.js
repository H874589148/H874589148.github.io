/* 静态应用入口：状态、路由、备份及全局操作。 */
(function (root) {
  'use strict';
  const C = root.ZeldaCore, D = root.ZeldaData, U = root.ZeldaUI, { $, esc: e, button: b } = U;
  const A = { state: C.defaults(), actions: Object.create(null), revision: 0, page: '', main: $('.shell-content'), map: null };
  let storageWarning = '', saveTimer, dirty = false, undo = [], lastMarker, mountedGame, pageReady = false, noticeTimer;
  try { const raw = localStorage.getItem(C.STORAGE_KEY); if (raw) A.state = C.normalize(JSON.parse(raw)); }
  catch { storageWarning = '本地设置无法读取，当前使用默认值。可导入备份；本地文件移动或清理网站数据也可能影响存档。'; }
  A.gameName = () => A.state.game === 'totk' ? '王国之泪' : '旷野之息';
  A.notice = (message, extra = '', persist = false) => {
    const n = $('#notice'); clearTimeout(noticeTimer); n.hidden = false; n.innerHTML = `<span>${e(message)}</span>${extra}<button data-act="hide-notice" aria-label="关闭提示">×</button>`;
    if (!persist) noticeTimer = setTimeout(() => { n.hidden = true; }, 6000);
  };
  function flush() {
    if (!dirty) return;
    dirty = false;
    try { localStorage.setItem(C.STORAGE_KEY, JSON.stringify(A.state)); storageWarning = ''; }
    catch { storageWarning = '浏览器存储不可用或空间不足；本次更改仅在当前页面有效，请导出 JSON 备份。'; A.notice(storageWarning, b('管理备份', 'settings'), true); }
  }
  A.save = () => { dirty = true; clearTimeout(saveTimer); saveTimer = setTimeout(flush, 180); document.documentElement.classList.toggle('reduced-motion', A.state.reducedMotion); };
  A.clearRouteParams = () => {
    if (location.hash.includes('?')) {
      const hash = `#${A.page || '/'}`;
      try { history.replaceState(null, '', hash); } catch { location.hash = hash; }
    }
  };
  A.navigate = (page, params = {}) => {
    U.close(false);
    const search = new URLSearchParams(params).toString(), hash = `#${page}${search ? `?${search}` : ''}`;
    if (location.hash === hash) route(); else location.hash = hash;
  };
  A.toggleMarker = marker => {
    const list = A.state.discovered[marker.game], had = list.includes(marker.id);
    undo.push({ game: marker.game, id: marker.id, had }); if (undo.length > 100) undo.shift();
    A.state.discovered[marker.game] = had ? list.filter(id => id !== marker.id) : [...list, marker.id];
    lastMarker = marker; A.save(); mapPage.refresh();
    A.notice(had ? `已取消：${marker.name}` : `已记录：${marker.name}`, `${b('撤销', 'undo')}${b('详情', 'last-detail')}`);
  };
  const mapPage = root.createZeldaMapPage(A), library = root.createZeldaLibrary(A);
  function header() {
    $('.purah-shell').classList.toggle('is-map', A.page === '/');
    $('.site-footer').hidden = A.page === '/';
    $('.game-context strong').textContent = A.gameName();
    $('.game-context small').textContent = A.state.game === 'totk' ? '天地人三层调查档案' : '地面调查档案 · DLC 可筛选';
    document.querySelectorAll('[data-act="game"]').forEach(n => { n.classList.toggle('active', n.dataset.id === A.state.game); n.setAttribute('aria-pressed', n.dataset.id === A.state.game); });
    document.querySelectorAll('nav a[href^="#/"]').forEach(n => { n.classList.toggle('router-link-active', n.hash === `#${A.page}`); if (n.hash === `#${A.page}`) n.setAttribute('aria-current', 'page'); else n.removeAttribute('aria-current'); });
    document.documentElement.classList.toggle('reduced-motion', A.state.reducedMotion);
  }
  async function route(force = false) {
    const revision = ++A.revision;
    U.close(false);
    const [rawPage, rawQuery = ''] = location.hash.slice(1).split('?');
    const page = ['/', '/characters', '/compendium', '/sources'].includes(rawPage) ? rawPage : '/';
    const params = new URLSearchParams(rawQuery);
    const id = params.get('marker') || params.get('entry') || params.get('character') || '';
    const targetGame = id.startsWith('botw-') ? 'botw' : id.startsWith('totk-') ? 'totk' : A.state.game;
    if (targetGame !== A.state.game) { A.state.game = targetGame; A.save(); }
    const changed = force || A.page !== page || mountedGame !== A.state.game || !pageReady;
    A.page = page; mountedGame = A.state.game; header();
    if (changed) {
      pageReady = false; A.map?.destroy(); A.map = null; A.main.scrollTop = 0;
      if (page === '/') { mapPage.mount(); pageReady = true; }
      else { await library.mount(page, params); if (revision === A.revision) pageReady = true; return; }
    }
    if (revision !== A.revision) return;
    try {
      if (page === '/') {
        if (params.has('marker')) {
          const data = await D.regions(A.state.game);
          if (revision !== A.revision) return;
          const marker = D.markers(data).find(m => m.id === params.get('marker'));
          if (marker) mapPage.locate(marker); else A.notice('未找到此点位。');
        } else if (params.has('search')) await mapPage.quests(params.get('search'));
        else if (!changed) { mapPage.closeDetails(); $('.quest-drawer').hidden = true; }
      } else await library.detailFromRoute(page, params);
    } catch (error) { if (revision === A.revision) A.notice(error.message, b('重试', 'reload-page'), true); }
  }
  function download(raw, name) {
    const url = URL.createObjectURL(new Blob([raw], { type: 'application/json' }));
    const link = document.createElement('a'); link.href = url; link.download = name; document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function settings() {
    U.open('设置与进度备份', `<div class="settings-stack"><section class="settings-section"><h3>显示与阅读</h3>${U.toggle('隐藏人物关键剧情', 'spoilersHidden', A.state.spoilersHidden)}${U.toggle('减少动态效果', 'reducedMotion', A.state.reducedMotion)}</section><section class="settings-section"><h3>本地进度</h3><div class="backup-counts"><span>王国之泪 <b>${A.state.discovered.totk.length}</b> 条记录</span><span>旷野之息 <b>${A.state.discovered.botw.length}</b> 条记录</span></div><p>无账号、无云同步。file:// 与线上存储不互通，本地文件移动后也可能无法读取旧进度；请定期导出。仅读取用户主动选择的备份文件，最大 2 MiB。</p><div class="detail-actions">${b('导出 JSON 备份', 'export', '', 'pad-button primary')}${b('导入备份', 'import')}</div><input id="backup-file" class="visually-hidden" type="file" accept="application/json,.json"></section><section class="settings-section danger-zone"><h3>分游戏重置</h3><div class="detail-actions">${b('重置王国之泪', 'reset-progress', 'totk', 'pad-button danger')}${b('重置旷野之息', 'reset-progress', 'botw', 'pad-button danger')}</div></section><section class="settings-section"><h3>浏览与说明</h3><div class="detail-actions">${b('进入／退出全屏', 'fullscreen')}${b('横屏全屏', 'landscape')}${b('操作帮助', 'help')}<a class="pad-button" href="#/sources">来源与权利说明</a><a class="pad-button" href="../index.html">返回世界选择</a></div></section><p id="backup-message" role="status">${e(storageWarning)}</p></div>`);
  }
  async function importBackup(file) {
    if (!file) return;
    const revision = U.revision();
    try {
      if (file.size > 2 * 1024 * 1024) throw new Error('文件超过 2 MiB 限制');
      const state = C.normalize(JSON.parse(await file.text()));
      if (revision !== U.revision()) return;
      A.state = state; undo = []; A.save(); flush(); await route(true); settings();
      $('#backup-message').textContent = '备份已导入，地图、设置和两作进度已恢复。';
    } catch (error) {
      if (revision === U.revision() && $('#backup-message')) { $('#backup-message').className = 'error-state'; $('#backup-message').textContent = `导入失败：${error.message}。现有进度未被修改。`; }
    } finally { if ($('#backup-file')) $('#backup-file').value = ''; }
  }
  async function fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
      else A.notice('当前浏览器不支持网页全屏，请使用浏览器菜单。');
    } catch { A.notice('浏览器未允许全屏，可使用浏览器菜单或横屏浏览。'); }
  }
  Object.assign(A.actions, {
    'close-dialog': () => U.close(), 'hide-notice': () => { $('#notice').hidden = true; },
    'reload-page': () => route(true),
    game: id => { if (!C.games.includes(id) || id === A.state.game) return; A.state.game = id; A.save(); A.clearRouteParams(); route(true); },
    undo: () => {
      const change = undo.pop(); if (!change) return;
      const ids = A.state.discovered[change.game].filter(id => id !== change.id); if (change.had) ids.push(change.id);
      A.state.discovered[change.game] = ids; A.save(); mapPage.refresh(); A.notice('已撤销上一次发现状态修改。');
    },
    'last-detail': () => { if (lastMarker) A.navigate('/', { marker: lastMarker.id }); },
    settings, export: () => { download(JSON.stringify({ ...A.state, application: 'zelda-purah-pad', exportedAt: new Date().toISOString() }, null, 2), `zelda-pad-backup-${new Date().toISOString().slice(0, 10)}.json`); $('#backup-message').textContent = '备份文件已生成，包含两作设置与进度。'; },
    import: () => $('#backup-file').click(),
    'reset-progress': id => {
      if (!C.games.includes(id) || !confirm(`确定重置《${id === 'totk' ? '王国之泪' : '旷野之息'}》的发现与任务进度？另一作不受影响。`)) return;
      A.state.discovered[id] = []; undo = undo.filter(m => m.game !== id); A.save(); mapPage.refresh(); settings(); $('#backup-message').textContent = '所选游戏进度已重置，另一作未受影响。';
    },
    fullscreen,
    landscape: async () => {
      if (!document.fullscreenElement) await fullscreen();
      try { if (!screen.orientation?.lock) throw new Error(); await screen.orientation.lock('landscape'); }
      catch { U.open('请旋转设备至横屏', '<p>当前浏览器不允许网页锁定系统方向。请手动旋转设备，全部功能仍可使用。</p>' + b('继续当前布局', 'close-dialog')); }
    },
    help: () => U.open('操作帮助', `<div class="help-grid"><section><h3>互动地图</h3><ul><li>拖动平移；滚轮或双指捏合缩放。</li><li>单击空白放大，点击聚合数字展开。</li><li>单击呀哈哈切换发现状态，可以撤销和查看详情。</li><li>其他点位打开详情；任务可在清单中完成。</li><li>高清覆盖有限，未覆盖区域保留真实底图。</li></ul></section><section><h3>键盘快捷键</h3><dl class="key-list">${[['WASD／方向键', '平移地图'], ['+／−', '缩放地图'], ['1／2／3', '空中／地面／地底'], ['/', '全局搜索'], ['M', '返回地图'], ['F', '全屏'], ['?', '帮助'], ['Esc', '关闭当前面板']].map(([k, v]) => `<div><dt><kbd>${k}</kbd></dt><dd>${v}</dd></div>`).join('')}</dl></section></div><p class="data-notice">本地双击不需要网络；来源外链需要网络。无云同步，请定期导出 JSON 备份。全屏和方向锁定受浏览器限制。</p>`, null, true)
  });
  document.addEventListener('click', event => {
    const node = event.target.closest('[data-act]');
    if (!node || node.disabled || !Object.hasOwn(A.actions, node.dataset.act)) return;
    Promise.resolve().then(() => A.actions[node.dataset.act](node.dataset.id || '', node)).catch(error => A.notice(error.message, '', true));
  });
  document.addEventListener('input', event => {
    const key = event.target.dataset.input; if (!key) return;
    if (key.startsWith('quest')) mapPage.input(key, event.target.value); else library.input(key, event.target.value);
  });
  document.addEventListener('change', event => {
    const n = event.target;
    if (n.id === 'backup-file') { importBackup(n.files?.[0]); return; }
    if (n.dataset.quest) { const m = mapPage.quest(n.dataset.quest); if (m) A.toggleMarker(m); return; }
    if (n.dataset.filter && Object.hasOwn(C.categories, n.dataset.filter)) { A.state.filters[A.state.game][n.dataset.filter] = n.checked; A.save(); A.map?.drawSoon(); return; }
    const key = n.dataset.toggle;
    if (!key) return;
    if (key === 'dlc') A.state.dlc.botw = n.checked;
    else if (['allMarkersHidden', 'spoilersHidden', 'reducedMotion'].includes(key)) A.state[key] = n.checked;
    else return;
    A.save(); A.map?.drawSoon(); library.refresh(); mapPage.renderQuests();
  });
  document.addEventListener('error', event => {
    const image = event.target;
    if (!(image instanceof HTMLImageElement) || !image.closest('.compendium-card, .compendium-detail')) return;
    image.alt = '本地图片缺失，请检查素材'; image.classList.add('image-failed');
  }, true);
  // 抽屉手柄单独捕获触控，避免与地图拖动互相干扰。
  let drawerDrag;
  document.addEventListener('pointerdown', event => { const handle = event.target.closest('[data-drawer-handle]'); if (handle) { handle.setPointerCapture(event.pointerId); drawerDrag = { handle, panel: handle.parentElement, y: event.clientY, id: event.pointerId }; } });
  document.addEventListener('pointermove', event => { if (drawerDrag?.id === event.pointerId) drawerDrag.panel.style.setProperty('--drawer-offset', `${Math.max(0, event.clientY - drawerDrag.y)}px`); });
  const endDrawer = event => { if (drawerDrag?.id !== event.pointerId) return; if (event.type !== 'pointercancel' && event.clientY - drawerDrag.y > 80) drawerDrag.panel.hidden = true; drawerDrag.panel.style.removeProperty('--drawer-offset'); drawerDrag = null; mapPage.controls(); };
  document.addEventListener('pointerup', endDrawer); document.addEventListener('pointercancel', endDrawer);
  document.addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey || U.isOpen()) return;
    const target = event.target;
    if (target.closest('input, textarea, select, [contenteditable="true"]')) return;
    const key = event.key.toLowerCase();
    if (key === '/') { event.preventDefault(); A.actions.search(); }
    else if (key === '?') A.actions.help();
    else if (key === 'f') fullscreen();
    else if (key === 'm') A.navigate('/');
    else if (key === 'escape' && A.map) { mapPage.closeDetails(); $('.quest-drawer').hidden = true; $('.filter-panel').hidden = true; mapPage.controls(); A.clearRouteParams(); }
    else if (A.map && !target.closest('button, a')) {
      const moves = { w: [0, -90], arrowup: [0, -90], s: [0, 90], arrowdown: [0, 90], a: [-90, 0], arrowleft: [-90, 0], d: [90, 0], arrowright: [90, 0] };
      if (moves[key]) { event.preventDefault(); A.map.pan(...moves[key]); }
      else if (['+', '=', '-', '_'].includes(key)) { event.preventDefault(); A.map.zoom(A.map.view.zoom + (['+', '='].includes(key) ? 1 : -1)); }
      else if (['1', '2', '3'].includes(key)) { event.preventDefault(); A.actions.layer(['sky', 'surface', 'depths'][Number(key) - 1]); }
    }
  });
  document.addEventListener('fullscreenchange', () => { const n = $('[data-act="fullscreen"]'); if (n) n.setAttribute('aria-label', document.fullscreenElement ? '退出全屏' : '进入全屏'); });
  window.addEventListener('hashchange', () => route());
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
  route();
  if (storageWarning) A.notice(storageWarning, b('管理备份', 'settings'), true);
})(globalThis);
