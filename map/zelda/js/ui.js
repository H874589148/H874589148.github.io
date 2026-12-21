/* DOM 输出统一转义，外链仅允许 HTTP(S)；原生对话框负责焦点隔离。 */
(function (root) {
  'use strict';
  const $ = (selector, parent = document) => parent.querySelector(selector);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const button = (label, action, id = '', cls = 'pad-button') => `<button type="button" class="${cls}" data-act="${action}" data-id="${esc(id)}">${label}</button>`;
  const external = (url, label) => /^https?:\/\//i.test(url || '') ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label || url)} ↗</a>` : esc(label || url);
  const toggle = (label, key, checked, disabled = false) => `<label class="plain-toggle"><span>${esc(label)}</span><input type="checkbox" data-toggle="${key}" ${checked ? 'checked' : ''} ${disabled ? 'disabled' : ''}></label>`;
  const translation = evidence => {
    if (!evidence || !Object.keys(evidence).length) return '';
    const names = { name: '名称', description: '说明', subtitle: '副标题', puzzleType: '解谜类型', regionZh: '区域', commonLocations: '常见地点', drops: '掉落物', relatedQuests: '关联任务' };
    const kinds = { 'game-text': '游戏中文文本（社区转储）', 'project-translation': '自行翻译／补充（非官方，待复核）', project: '项目编辑文字' };
    return `<details class="translation-note"><summary>中文对照来源 · 翻译依据</summary><dl>${Object.entries(evidence).map(([field, data]) => `<div><dt>${esc(names[field] || field)}</dt><dd>${(Array.isArray(data) ? data : [data]).map(e => `${esc(kinds[e.kind] || e.kind)}<small>${esc([e.textId, e.qualifier, e.source].filter(Boolean).join(' · '))}</small>`).join('')}</dd></div>`).join('')}</dl><a href="#/sources">文本来源、版本与权利说明 ↗</a></details>`;
  };
  function restoreFocus(previous, fallback) {
    if (!previous || previous.isConnected || previous === document.body) return;
    const scope = dialog || document;
    const selector = previous.dataset.quest ? `[data-quest="${CSS.escape(previous.dataset.quest)}"]` : previous.dataset.act ? `[data-act="${CSS.escape(previous.dataset.act)}"][data-id="${CSS.escape(previous.dataset.id || '')}"]` : '';
    const replacement = (selector && $(selector, scope)) || (fallback && $(fallback, scope));
    replacement?.focus({ preventScroll: true });
  }
  let dialog, closeHandler, revision = 0;
  function close(notify = true) {
    if (!dialog) return;
    const handler = closeHandler, old = dialog;
    closeHandler = null; dialog = null; revision++;
    old.close(); old.remove();
    if (notify) handler?.();
  }
  function open(title, body, onClose, wide = false) {
    close(false);
    const current = document.createElement('dialog');
    current.className = `app-dialog${wide ? ' wide' : ''}`;
    current.setAttribute('aria-labelledby', 'dialog-title');
    current.innerHTML = `<header class="panel-heading"><div><span class="eyebrow">PURAH PAD · LOCAL ARCHIVE</span><h2 id="dialog-title">${esc(title)}</h2></div><button type="button" class="icon-button" data-act="close-dialog" aria-label="关闭对话框">×</button></header><div class="dialog-content">${body}</div>`;
    document.body.append(current); dialog = current; closeHandler = onClose;
    current.addEventListener('cancel', e => { e.preventDefault(); close(); });
    current.addEventListener('click', e => { if (e.target === current) { const r = current.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close(); } });
    current.showModal();
    return { element: current, revision: ++revision };
  }
  root.ZeldaUI = { $, esc, button, external, toggle, translation, restoreFocus, open, close, isOpen: () => !!dialog, current: () => dialog, revision: () => revision };
})(globalThis);
