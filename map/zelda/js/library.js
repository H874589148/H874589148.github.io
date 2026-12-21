/* 人物、图鉴、来源与全局搜索；资料均按需读取。 */
(function (root) {
  'use strict';
  const C = root.ZeldaCore, D = root.ZeldaData, U = root.ZeldaUI, { $, esc: e, button: b } = U;
  root.createZeldaLibrary = A => {
    let entries = [], characters = [], category = 'all', query = '', visibleCount = 60, currentCharacter, searchItems = [], searchResults = [];
    const labels = C.compendiumCategories;
    const portrait = (c, large = false) => `<span class="character-portrait ${large ? 'large' : ''}" aria-hidden="true"><i>${e(c.name[0])}</i><b></b></span>`;
    async function mount(page, params) {
      const revision = A.revision, game = A.state.game;
      query = ''; category = 'all'; visibleCount = 60;
      const title = page === '/characters' ? '主要人物' : page === '/compendium' ? '海拉鲁图鉴' : '来源与权利说明';
      A.main.innerHTML = `<section class="library-page"><header class="library-hero"><div><span class="eyebrow">HYRULE FIELD ARCHIVE</span><h1>${title}</h1><p>${A.gameName()}调查档案 · 本地资料 · 中文优先，保留来源与事实边界。</p></div>${page !== '/sources' ? `<label class="library-search"><span>⌕</span><input data-input="library" type="search" aria-label="搜索${title}" placeholder="${page === '/characters' ? '搜索人物、身份或简介' : '搜索名称、编号或常见地点'}"></label>` : ''}</header><div id="library-body"><p class="empty-state">正在读取本地资料…</p></div></section>`;
      try {
        if (page === '/compendium') {
          const result = await D.load(`${game}/compendium`); if (revision !== A.revision) return;
          entries = result;
          $('#library-body').innerHTML = '<div class="compendium-toolbar"><div class="category-tabs" aria-label="图鉴分类"></div><div id="library-dlc"></div></div><div class="result-summary"></div><div class="compendium-grid"></div><div id="library-more"></div>';
          renderEntries();
        } else if (page === '/characters') {
          const result = await D.load('characters'); if (revision !== A.revision) return;
          characters = result.filter(c => c.game === game);
          $('#library-body').innerHTML = '<div class="spoiler-banner"></div><div class="character-grid"></div><p class="data-notice">人物简介为项目原创摘要；未使用来源不明的立绘。游戏角色权利归原权利方。</p>';
          renderCharacters();
        } else {
          const [sources, manifest] = await Promise.all([D.load('sources'), D.load('manifest')]); if (revision !== A.revision) return;
          $('#library-body').innerHTML = `<div class="fan-work-notice"><strong>非官方、非商业粉丝作品</strong><p>与任天堂无隶属关系，未经任天堂背书。社区代码许可证不能替代游戏图片、文本和角色的授权；公开再分发前需自行确认权利。外部来源链接仅在主动打开时联网。</p></div><div class="source-list">${sources.map((s, i) => `<article class="source-card"><span class="source-index">${String(i + 1).padStart(2, '0')}</span><div class="source-body"><span class="eyebrow">${e(s.author)}</span><h2>${e(s.title)}</h2>${U.external(s.url)}<p>${e(s.usage)}</p><dl>${[['许可／权利', s.license], ['修改方式', s.modification], ['本地资料', s.localFiles], ['获取时间', s.retrievedAt]].map(([k, v]) => `<div><dt>${k}</dt><dd>${e(v)}</dd></div>`).join('')}</dl></div></article>`).join('')}</div><section class="source-limitations"><h2>已知数据边界</h2><ul>${manifest.knownLimitations.map(l => `<li>${e(l)}</li>`).join('')}<li>本地双击需要完整运行目录；线上访问不自动提供 PWA 离线缓存。</li></ul></section>`;
        }
        if (revision === A.revision) await detailFromRoute(page, params);
      } catch (error) { if (revision === A.revision) $('#library-body').innerHTML = `<p class="error-state">${e(error.message)}</p>${b('重新读取', 'reload-page')}`; }
    }
    function renderEntries() {
      if (!$('.compendium-grid')) return;
      const focused = document.activeElement;
      const enabled = entries.filter(m => !m.dlc || A.state.dlc[A.state.game]);
      $('.category-tabs').innerHTML = Object.entries({ all: '全部', ...labels }).map(([key, label]) => b(`${label} <b>${key === 'all' ? enabled.length : enabled.filter(m => m.category === key).length}</b>`, 'category', key, category === key ? 'active' : '')).join('');
      $('#library-dlc').innerHTML = A.state.game === 'botw' ? U.toggle('包含 4 条 DLC', 'dlc', A.state.dlc.botw) : '';
      const filtered = enabled.filter(m => (category === 'all' || m.category === category) && C.text(`${m.name} ${m.nameEn} ${m.entryId} ${m.commonLocations.join(' ')} ${(m.commonLocationsEn || []).join(' ')}`).includes(C.text(query)));
      const shown = filtered.slice(0, visibleCount);
      $('.result-summary').textContent = `找到 ${filtered.length} 条 · 当前显示 ${shown.length} 条`;
      $('.compendium-grid').innerHTML = shown.map(m => `<button class="compendium-card" data-act="entry" data-id="${e(m.id)}"><span class="compendium-image"><i>${e(labels[m.category][0])}</i><img src="${e(D.asset(m.image))}" alt="${e(m.name)}" loading="lazy" decoding="async">${m.dlc ? '<b>DLC</b>' : ''}</span><span class="entry-number">编号 ${String(m.entryId).padStart(3, '0')}</span><h2>${e(m.name)}</h2><small class="entry-english">${e(m.nameEn)}</small><p>${e(labels[m.category])} · ${e(m.commonLocations[0])}</p></button>`).join('') || '<p class="empty-state">没有符合条件的条目。</p>';
      $('#library-more').innerHTML = visibleCount < filtered.length ? b('再显示 60 条', 'more', '', 'load-more pad-button') : '';
      U.restoreFocus(focused, '[data-input="library"]');
    }
    function renderCharacters() {
      if (!$('.character-grid')) return;
      const focused = document.activeElement;
      $('.spoiler-banner').innerHTML = `剧透保护 <strong>${A.state.spoilersHidden ? '已开启' : '已关闭'}</strong>${b(A.state.spoilersHidden ? '显示剧透内容' : '重新隐藏', 'spoilers')}`;
      $('.character-grid').innerHTML = characters.filter(c => C.text(`${c.name} ${c.role} ${c.summary}`).includes(C.text(query))).map(c => `<button class="character-card" data-act="character" data-id="${e(c.id)}">${portrait(c)}<span class="eyebrow">${e(c.role)}</span><h2>${e(c.name)}</h2><p>${e(c.summary)}</p><span class="character-footer">关联任务 ${c.relatedQuests.length}<b>查看档案 ›</b></span></button>`).join('') || '<p class="empty-state">没有符合条件的人物。</p>';
      U.restoreFocus(focused, '[data-input="library"]');
    }
    function entryDetail(m) {
      U.open(m.name, `<article class="compendium-detail"><div class="compendium-detail-image"><img src="${e(D.asset(m.image))}" alt="${e(m.name)}"></div><span class="eyebrow">${e(labels[m.category])} · 编号 ${m.entryId}${m.dlc ? ' · DLC' : ''}</span><p class="english-name">${e(m.nameEn)}</p><p>${e(m.description)}</p><details class="english-reference"><summary>展开英文说明对照</summary><p lang="en">${e(m.descriptionEn)}</p></details><dl>${[['常见地点', m.commonLocations.join('、'), (m.commonLocationsEn || []).join(' / ')], ['掉落物', m.drops.join('、') || '无／不适用', (m.dropsEn || []).join(' / ')], ['资料来源', m.source, '']].map(([k, v, en]) => `<div><dt>${k}</dt><dd>${e(v)}<small class="english-name">${e(en)}</small></dd></div>`).join('')}</dl>${U.translation(m.localization)}<a class="pad-button" href="#/sources">查看素材与权利说明 ↗</a></article>`, A.clearRouteParams);
    }
    function characterDetail(c) {
      currentCharacter = c;
      U.open(c.name, `<article class="character-detail"><div class="character-detail-heading">${portrait(c, true)}<div><span class="eyebrow">${e(c.role)}</span><p>${e(c.summary)}</p></div></div><section class="spoiler-section"><h3>关键剧情档案</h3><div id="character-spoiler"></div></section><section><h3>关联任务</h3><div class="quest-links">${c.relatedQuests.map((q, i) => b(`${e(c.relatedQuestsZh?.[i] || q)}<small>${e(q)}</small><span>›</span>`, 'related-quest', String(i), '')).join('')}</div><p class="data-notice">任务接受地点尚未逐条复核；跳转只显示清单与来源。</p></section></article>`, A.clearRouteParams);
      renderSpoiler();
    }
    function renderSpoiler() {
      const n = $('#character-spoiler'); if (!n || !currentCharacter) return;
      const focused = document.activeElement;
      n.innerHTML = A.state.spoilersHidden ? `<p>此段包含剧情剧透。</p>${b('显示剧透内容', 'spoilers')}` : `<p>${e(currentCharacter.spoiler)}</p>${b('重新隐藏', 'spoilers')}`;
      U.restoreFocus(focused);
    }
    async function detailFromRoute(page, params) {
      const id = params.get(page === '/compendium' ? 'entry' : 'character');
      if (!id) return;
      const item = (page === '/compendium' ? entries : characters).find(m => m.id === id);
      if (!item) { A.notice('未找到此档案，请检查链接和当前游戏。'); return; }
      if (page === '/compendium') entryDetail(item); else characterDetail(item);
    }
    async function search() {
      const dialog = U.open('全局搜索', `<div class="global-search"><label class="search-field"><span>⌕</span><input data-input="global-search" type="search" aria-label="全局搜索关键词" placeholder="搜索名称、编号、区域或任务…"><kbd>Esc</kbd></label><p class="search-scope">当前检索：${A.gameName()} · 中文、英文和编号近似搜索</p><div class="search-results"><p class="empty-state">正在建立当前游戏索引…</p></div></div>`, null, true);
      $('[data-input="global-search"]').focus(); searchItems = []; searchResults = [];
      const game = A.state.game;
      try {
        const [data, compendium, people] = await Promise.all([D.regions(game), D.load(`${game}/compendium`), D.load('characters')]);
        if (dialog.revision !== U.revision() || game !== A.state.game) return;
        searchItems = [...D.markers(data).filter(m => !m.dlc || A.state.dlc[game]).map(value => ({ kind: 'marker', value })), ...compendium.filter(m => !m.dlc || A.state.dlc[game]).map(value => ({ kind: 'entry', value })), ...people.filter(c => c.game === game).map(value => ({ kind: 'character', value }))];
        renderSearch($('[data-input="global-search"]').value);
      } catch (error) { if (dialog.revision === U.revision()) $('.search-results').innerHTML = `<p class="error-state">${e(error.message)}</p>${b('重试', 'search')}`; }
    }
    function renderSearch(term) {
      if (!$('.search-results')) return;
      searchResults = C.search(searchItems, term);
      $('.search-results').innerHTML = searchResults.map((r, i) => `<button data-act="search-result" data-id="${i}"><span class="search-kind">${{ marker: '地图／任务', entry: '图鉴', character: '人物' }[r.kind]}</span><strong>${e(r.value.name)} <small class="english-name">${e(r.value.nameEn)}</small></strong><small>${e(r.value.regionZh || r.value.role || `编号 ${r.value.entryId}`)}</small>${r.value.localizationStatus && r.value.localizationStatus !== 'reviewed' ? '<i>含自行翻译／待复核</i>' : ''}<b>›</b></button>`).join('') || '<p class="empty-state">没有找到匹配条目。可尝试英文、区域或编号。</p>';
    }
    Object.assign(A.actions, {
      category: id => { if (id !== 'all' && !Object.hasOwn(labels, id)) return; category = id; visibleCount = 60; renderEntries(); }, more: () => { visibleCount += 60; renderEntries(); },
      entry: id => A.navigate('/compendium', { entry: id }), character: id => A.navigate('/characters', { character: id }),
      spoilers: () => { A.state.spoilersHidden = !A.state.spoilersHidden; A.save(); renderCharacters(); renderSpoiler(); },
      'related-quest': async id => {
        const c = currentCharacter, quest = c?.relatedQuests[Number(id)]; if (!quest) return;
        const revision = U.revision(), data = await D.game(c.game); if (revision !== U.revision()) return;
        const marker = data.quests.find(m => C.text(m.nameEn) === C.text(quest));
        A.navigate('/', marker ? { marker: marker.id } : { search: quest });
      },
      search,
      'search-result': id => { const result = searchResults[Number(id)]; if (!result) return; A.navigate(result.kind === 'marker' ? '/' : result.kind === 'entry' ? '/compendium' : '/characters', { [result.kind]: result.value.id }); }
    });
    return { mount, detailFromRoute, refresh() { renderEntries(); renderCharacters(); renderSpoiler(); }, input(key, term) { if (key === 'global-search') renderSearch(term); else { query = term; visibleCount = 60; renderEntries(); renderCharacters(); } } };
  };
})(globalThis);
