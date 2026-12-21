/* 地图页面控件、任务与点位详情。 */
(function (root) {
  'use strict';
  const C = root.ZeldaCore, D = root.ZeldaData, U = root.ZeldaUI;
  const { $, esc: e, button: b } = U;
  root.createZeldaMapPage = A => {
    let selected = null, dataset, locations = [], questItems = [], questTerm = '', questCategory = 'all';
    const paths = ['M5 21h23c4 0 5-6 1-7-1-5-8-6-11-2-3-2-7 0-7 3-6-2-9 4-6 6ZM3 25h21v3H3zM23 7h7v2h-7z', 'M2 29 13 4l7 14 4-9 10 20H2Zm7-8h9l-5-10-4 10Zm12 2h7l-4-8-3 8Z', 'M3 7h30l-5 10-3 12-4-13-3 16-5-17-4 9-3-10Z'];
    const handle = '<div class="drawer-handle" data-drawer-handle><span></span></div>';
    function heading(title, close) { return `${handle}<header class="panel-heading"><div><span class="eyebrow">FIELD SURVEY</span><h2>${title}</h2></div><button class="icon-button" type="button" data-act="${close}" aria-label="关闭${title}">×</button></header>`; }
    function mount() {
      selected = null; dataset = null; questItems = []; locations = [];
      A.main.innerHTML = `<section class="map-page" aria-label="互动地图">
        <div class="map-stage native-map" tabindex="0" role="region" aria-label="海拉鲁地图，方向键平移，加减键缩放"></div>
        <nav class="layer-rail" aria-label="地图层级与缩放"><div class="layer-stack">${['sky', 'surface', 'depths'].map((id, i) => `<button type="button" data-act="layer" data-id="${id}"><span class="layer-glyph" aria-hidden="true"><svg viewBox="0 0 36 36"><path d="${paths[i]}" fill="currentColor" fill-rule="evenodd"/></svg></span><strong>${['空中', '地面', '地底'][i]}</strong><small>${id.toUpperCase()}</small></button>`).join('')}</div><div class="zoom-stack"><button data-act="zoom-in" aria-label="放大地图">＋</button><button data-act="zoom-out" aria-label="缩小地图">−</button><button data-act="reset-view" aria-label="复位地图">⌂</button></div></nav>
        <button class="filter-fab pad-button" data-act="filters" aria-expanded="false">筛选 ☷</button>
        <aside class="filter-panel" hidden></aside><aside class="quest-drawer" hidden></aside>
        <details class="region-tray"><summary>视野内地名</summary><div></div></details>
        <article class="marker-detail" hidden aria-live="polite"></article>
        <div class="map-load-error" hidden role="alert"></div><div class="tile-warning" hidden role="status"></div>
        <footer class="map-statusbar"><div class="current-region"></div><div class="coordinates"></div><div class="korok-stats" aria-label="当前视野呀哈哈统计"></div><div class="control-hint">拖动平移 · 滚轮缩放 · <button class="inline-help" data-act="help">? 帮助</button><a href="#/sources">来源</a></div></footer>
      </section>`;
      A.map = new root.ZeldaMap($('.map-stage'), A.state, {
        change: A.save,
        select: marker => marker.category === 'korok' ? A.toggleMarker(marker) : details(marker),
        status,
        loaded: data => { dataset = data; $('.map-load-error').hidden = true; },
        warning: message => { const n = $('.tile-warning'); if (!n) return; n.hidden = false; n.innerHTML = `${e(message)} ${b('重新读取', 'retry-map')} ${b('关闭', 'hide-warning')}`; },
        error: message => { const n = $('.map-load-error'); if (n) { n.hidden = false; n.innerHTML = `<p>${e(message)}</p>${b('重新读取', 'retry-map')}`; } }
      });
      filters(); $('.filter-panel').hidden = innerWidth < 960; controls();
    }
    function controls() {
      if (!A.map) return;
      document.querySelectorAll('[data-act="layer"]').forEach(n => { n.disabled = A.state.game === 'botw' && n.dataset.id !== 'surface'; n.classList.toggle('active', n.dataset.id === A.map.view.layer); n.setAttribute('aria-pressed', n.dataset.id === A.map.view.layer); });
      $('[data-act="filters"]').setAttribute('aria-expanded', !$('.filter-panel').hidden);
    }
    function filters() {
      const n = $('.filter-panel'); if (!n) return;
      const state = A.state, game = state.game;
      const unsupported = game === 'botw' ? ['dragonTear', 'sideAdventure', 'cave', 'dispenser', 'chasm'] : [];
      n.innerHTML = `${heading('调查标记', 'hide-filters')}<div class="filter-scroll"><section class="filter-section"><h3>类别与设施</h3>${Object.entries(C.categories).map(([key, label]) => `<label class="filter-row"><span class="filter-icon">${C.icons[key] ? `<img src="${e(D.asset(`/assets/icons/${C.icons[key]}`))}" width="24" height="24" alt="">` : e(label[0])}</span><span><strong>${e(label)}</strong><small>${unsupported.includes(key) ? '本作无此分类' : key === 'korok' ? '地点与果实分别统计' : '独立显示／隐藏'}</small></span><input type="checkbox" data-filter="${key}" ${state.filters[game][key] ? 'checked' : ''} ${unsupported.includes(key) ? 'disabled' : ''}><i></i></label>`).join('')}</section><section class="filter-section"><h3>发现状态</h3><div class="segmented">${['all', 'undiscovered', 'discovered'].map((key, i) => b(['全部', '未发现', '已发现'][i], 'discovery', key, state.discoveryFilter === key ? 'active' : '')).join('')}</div>${U.toggle('隐藏全部地图标记', 'allMarkersHidden', state.allMarkersHidden)}${U.toggle('包含旷野之息 DLC', 'dlc', state.dlc[game], game !== 'botw')}</section><button class="quest-list-button" data-act="quests"><span>任务清单与完成进度</span><small>无可靠坐标的任务不生成地图位置</small><b>›</b></button><section class="filter-section">${b('设置与进度备份', 'settings')}${b('操作帮助', 'help')}<a href="#/sources">来源与权利说明 ↗</a></section></div>`;
    }
    function status(s) {
      if (!$('.map-statusbar')) return;
      $('.current-region').innerHTML = `<span class="status-pulse"></span><strong>${e(s.region)}</strong><small>${e(s.unit)}${s.loading ? ' · 补齐视野数据…' : s.error ? ' · 统计不完整' : ''}</small>`;
      $('.coordinates').textContent = `X ${s.x.toFixed(0)} · Z ${(-s.z).toFixed(0)} · 缩放 ${s.zoom.toFixed(1)}`;
      const t = s.stats;
      $('.korok-stats').innerHTML = `<span><small>地点</small><b>${t.discoveredLocations}</b> / ${t.locations}</span><span><small>果实</small><b>${t.discoveredSeeds}</b> / ${t.seeds}</span><span class="remaining"><small>未发现</small>${t.undiscoveredLocations} 地 · ${t.undiscoveredSeeds} 果</span>`;
      locations = s.labels;
      const html = locations.map(l => b(`${e(l.name)}<small>${e(l.nameEn)}</small>`, 'location', l.id, '')).join('');
      const tray = $('.region-tray > div'); if (tray.innerHTML !== html) tray.innerHTML = html;
    }
    function details(marker) {
      selected = marker;
      const n = $('.marker-detail'); if (!n) return;
      n.hidden = false; $('.quest-drawer').hidden = true;
      const done = A.state.discovered[marker.game].includes(marker.id);
      n.innerHTML = `<button class="detail-close icon-button" data-act="close-marker" aria-label="关闭点位详情">×</button><span class="eyebrow">${e(C.categories[marker.category])}${marker.dlc ? ' · DLC' : ''}</span><h2>${e(marker.name)}</h2><p class="english-name">${e(marker.nameEn)}</p><p class="marker-subtitle">${e(marker.subtitle)} <small>${e(marker.subtitleEn)}</small></p><p>${e(marker.description)}</p><p class="english-name">${e(marker.descriptionEn)}</p>${marker.puzzleType ? `<p>解谜类型：${e(marker.puzzleType)} · ${e(marker.puzzleTypeEn)}</p>` : ''}<dl><div><dt>区域</dt><dd>${e(marker.regionZh)}<small>${e(marker.region)}</small></dd></div><div><dt>坐标</dt><dd>${marker.x === null ? '暂无可靠坐标，不显示推测位置' : `X ${marker.x.toFixed(1)} · Z ${marker.z.toFixed(1)}`}</dd></div>${marker.category === 'korok' ? `<div><dt>果实</dt><dd>${marker.seedWeight} 颗</dd></div>` : ''}<div><dt>资料来源</dt><dd>${e(marker.source)}</dd></div></dl><div class="verification-tags"><span class="${marker.verification?.includes('pending') ? 'pending' : ''}">${marker.verification?.includes('pending') ? '部分资料待核验' : '已有来源核验'}</span>${marker.localizationStatus !== 'reviewed' ? '<span class="pending">含自行翻译／待复核</span>' : ''}</div>${U.translation(marker.localization)}<div class="detail-actions">${b(done ? '✓ 已完成／发现' : '标记完成／发现', 'toggle-selected', '', 'pad-button primary')}${marker.x !== null ? b('定位', 'locate-selected') : ''}${marker.guideUrl ? U.external(marker.guideUrl, '攻略与来源') : ''}</div>`;
    }
    async function quests(term = '') {
      const n = $('.quest-drawer'); if (!n) return;
      const revision = A.revision; questTerm = term; questCategory = 'all'; closeDetails(); n.hidden = false; $('.filter-panel').hidden = true; controls();
      n.innerHTML = `${heading('任务清单', 'hide-quests')}<p class="empty-state">正在读取任务…</p>`;
      try {
        dataset = await D.game(A.state.game);
        if (revision !== A.revision || !n.isConnected) return;
        questItems = dataset.quests;
        n.innerHTML = `${heading('任务清单', 'hide-quests')}<div class="quest-tools"><input type="search" data-input="quest" aria-label="搜索任务" placeholder="搜索任务" value="${e(term)}"><select data-input="quest-category" aria-label="任务分类"><option value="all">全部分类</option>${['mainQuest', 'sideAdventure', 'sideQuest', 'shrineQuest'].map(c => `<option value="${c}">${e(C.categories[c])}</option>`).join('')}</select></div><p class="data-notice">任务接受地点未逐条核验，不在地图生成伪造坐标。</p><div class="quest-count"></div><div class="quest-list"></div>`;
        renderQuests();
      } catch (error) { if (n.isConnected) n.innerHTML = `${heading('任务清单', 'hide-quests')}<p class="error-state">${e(error.message)}</p>${b('重试', 'quests')}`; }
    }
    function renderQuests() {
      if (!$('.quest-list')) return;
      const focused = document.activeElement;
      const state = A.state, found = new Set(state.discovered[state.game]);
      const items = questItems.filter(m => (!m.dlc || state.dlc[state.game]) && (questCategory === 'all' || m.category === questCategory) && C.text(`${m.name} ${m.nameEn}`).includes(C.text(questTerm)) && (state.discoveryFilter === 'all' || (state.discoveryFilter === 'discovered') === found.has(m.id)));
      $('.quest-count').textContent = `${items.length} 条任务 · 已完成 ${items.filter(m => found.has(m.id)).length} 条`;
      $('.quest-list').innerHTML = items.map(m => `<article class="quest-item ${found.has(m.id) ? 'completed' : ''}"><label aria-label="标记${e(m.name)}完成"><input type="checkbox" data-quest="${e(m.id)}" ${found.has(m.id) ? 'checked' : ''}><span>✓</span></label><button data-act="quest-detail" data-id="${e(m.id)}"><small>${e(C.categories[m.category])}${m.dlc ? ' · DLC' : ''}</small><strong>${e(m.name)}</strong><span>${e(m.nameEn)}</span></button></article>`).join('') || '<p class="empty-state">没有符合条件的任务。</p>';
      U.restoreFocus(focused, '[data-input="quest"]');
    }
    function closeDetails() { selected = null; const n = $('.marker-detail'); if (n) n.hidden = true; }
    function refresh() {
      A.map?.drawSoon();
      document.querySelectorAll('[data-act="discovery"]').forEach(n => n.classList.toggle('active', n.dataset.id === A.state.discoveryFilter));
      const toggle = $('[data-act="toggle-selected"]');
      if (selected && toggle) toggle.textContent = A.state.discovered[selected.game].includes(selected.id) ? '✓ 已完成／发现' : '标记完成／发现';
      renderQuests(); controls();
    }
    Object.assign(A.actions, {
      'zoom-in': () => A.map?.zoom(A.map.view.zoom + 1), 'zoom-out': () => A.map?.zoom(A.map.view.zoom - 1),
      'reset-view': () => { if (!A.map) return; Object.assign(A.map.view, { center: [0, 0], zoom: 3, layer: 'surface' }); A.map.configure(); controls(); A.save(); },
      layer: id => { if (!A.map || !['sky', 'surface', 'depths'].includes(id) || A.state.game === 'botw' && id !== 'surface') return; A.map.view.layer = id; A.map.configure(); controls(); A.save(); },
      filters: () => { $('.filter-panel').hidden = !$('.filter-panel').hidden; $('.quest-drawer').hidden = true; controls(); },
      'hide-filters': () => { $('.filter-panel').hidden = true; controls(); },
      'hide-quests': () => { $('.quest-drawer').hidden = true; },
      quests: () => quests(),
      discovery: id => { if (!['all', 'undiscovered', 'discovered'].includes(id)) return; A.state.discoveryFilter = id; A.save(); refresh(); },
      'close-marker': () => { closeDetails(); A.clearRouteParams(); },
      'toggle-selected': () => { if (selected) A.toggleMarker(selected); },
      'locate-selected': () => { if (selected && selected.x !== null) A.map?.focus(selected.x, selected.z); },
      'quest-detail': id => { const m = questItems.find(q => q.id === id); if (m) details(m); },
      location: id => { const l = locations.find(l => l.id === id); if (l) A.map.focus(l.x, l.z); },
      'retry-map': () => { if (!A.map) return; $('.tile-warning').hidden = true; A.map.retry(); }, 'hide-warning': () => { $('.tile-warning').hidden = true; }
    });
    return { mount, refresh, details, closeDetails, quests, controls, filters, renderQuests, quest(id) { return questItems.find(m => m.id === id); }, input(key, value) { if (key === 'quest') questTerm = value; else questCategory = value; renderQuests(); }, locate(marker) { if (marker.layer && marker.x !== null) { if (A.map.view.layer !== marker.layer) { A.map.view.layer = marker.layer; A.map.configure(); } A.map.focus(marker.x, marker.z); controls(); } details(marker); } };
  };
})(globalThis);
