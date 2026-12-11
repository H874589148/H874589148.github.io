/* 仿真结果规范收集：字段联动、实时格式化预览与 Word / Markdown / LaTeX 三格式复制 */
(function () {
    'use strict';

    var STORE_KEY = 'ee-sim-log';
    var PARASITIC_TYPES = ['R+C+CC', 'R+C', 'R', 'C+CC', 'No R/C'];
    var CATEGORIES = ['common', 'amp', 'ldo', 'power', 'ams', 'custom'];
    var CATEGORY_NAMES = { amp: 'AMP', ldo: 'LDO', power: 'PowerStage', ams: 'AMS', custom: '自定义' };
    var CURRENT_TYPES = { ZTC: 'ZTC（零温度系数）', PTAT: 'PTAT（正比于绝对温度）', POLY: 'POLY（多项式补偿）' };
    var CUSTOM_ITEMS_MAX = 30;
    var COLORS = {
        auto: { css: '--color-text', hex: '000000' },
        blue: { css: '--color-primary', hex: '3a5a8c' },
        red: { css: '--color-accent', hex: 'c0583a' },
        gray: { css: '--color-text-secondary', hex: '5a5a5a' }
    };
    var DEFAULTS = {
        simPath: '', simType: 'tt', cornerCount: '49', mcCount: '100', mcCountCustom: '',
        mcMode: 'global', voltPreset: '1.62–1.98 V', voltCustom: '',
        tempPreset: '-50–160 °C', tempCustom: '', simMode: '前仿', parasiticType: '',
        category: 'common', cmVolt: '', currentType: 'ZTC',
        loadCurrent: '', loadCap: '', paraR: '', paraL: '',
        powerUpRate: '1 V/µs', powerUpRateCustom: '',
        powerDownRate: '1 V/µs', powerDownRateCustom: '',
        netlistType: 'RTL网表', netlistTypeCustom: '', interfacePath: '',
        configType: '理想时钟', configTypeCustom: '',
        otpConfig: 'NA', otpConfigCustom: ''
    };
    var OPTIONS = {
        simType: ['tt', 'corner', 'mc'],
        mcCount: ['30', '50', '100', '200', '500', '1000', '2000', '5000', '__custom__'],
        mcMode: ['global', 'local'],
        voltPreset: ['1.62–1.98 V', '1.7–1.9 V', '1.65–1.95 V', '1.08–1.32 V', '2.97–3.63 V', '4.5–5.5 V', '4.5 V, 5 V, 5.5 V', '1.8 V', '3.3 V', '__custom__'],
        tempPreset: ['-50–160 °C', '-40–150 °C', '-40–125 °C', '-40–85 °C', '-20–85 °C', '0–70 °C', '25 °C', '27 °C', '125 °C', '__custom__'],
        simMode: ['前仿', '后仿'], parasiticType: [''].concat(PARASITIC_TYPES),
        currentType: ['ZTC', 'PTAT', 'POLY'],
        powerUpRate: ['1 V/µs', '1 V/ms', '__custom__'],
        powerDownRate: ['1 V/µs', '1 V/ms', '__custom__'],
        netlistType: ['RTL网表', '门级网表', '后仿网表', '__custom__'],
        configType: ['理想时钟', '真实时钟', '无时钟', '__custom__'],
        otpConfig: ['Read EFUSE', '不Read EFUSE', 'NA', '__custom__']
    };
    function objectOrEmpty(value) {
        return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
    }
    function normalizeFormat(format) {
        format = objectOrEmpty(format);
        var result = {};
        ['label', 'value'].forEach(function (group) {
            var value = objectOrEmpty(format[group]);
            result[group] = {
                bold: typeof value.bold === 'boolean' ? value.bold : group === 'label',
                italic: typeof value.italic === 'boolean' ? value.italic : group === 'value',
                color: typeof value.color === 'string' && Object.prototype.hasOwnProperty.call(COLORS, value.color) ? value.color : 'auto'
            };
        });
        return result;
    }
    function normalizeState(state) {
        state = objectOrEmpty(state);
        var result = {};
        Object.keys(DEFAULTS).forEach(function (key) {
            var value = state[key];
            result[key] = typeof value === 'string' && (!OPTIONS[key] || OPTIONS[key].indexOf(value) !== -1)
                ? value : DEFAULTS[key];
        });
        /* category 不在 OPTIONS（对应隐藏输入而非 select），单独白名单校验 */
        if (CATEGORIES.indexOf(result.category) === -1) result.category = DEFAULTS.category;
        result.itemsByCategory = normalizeItemsByCategory(state.itemsByCategory, state.customItems);
        result.format = normalizeFormat(state.format);
        return result;
    }
    /* 自定义条目：仅接受对象数组，去控制字符并截断，上限 CUSTOM_ITEMS_MAX 条 */
    function normalizeItems(items) {
        if (!Array.isArray(items)) return [];
        var result = [];
        for (var i = 0; i < items.length && result.length < CUSTOM_ITEMS_MAX; i++) {
            var item = items[i];
            if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
            var label = typeof item.label === 'string' ? item.label : '';
            var value = typeof item.value === 'string' ? item.value : '';
            result.push({
                label: label.replace(/[\x00-\x1f\x7f]/g, '').slice(0, 60),
                value: value.replace(/[\x00-\x1f\x7f]/g, '').slice(0, 200)
            });
        }
        return result;
    }
    /* 新结构按分类保存；旧版 customItems 仅迁移到“自定义”分类。 */
    function normalizeItemsByCategory(itemsByCategory, legacyCustomItems) {
        var source = objectOrEmpty(itemsByCategory), result = {};
        CATEGORIES.forEach(function (category) {
            var items = source[category];
            if (category === 'custom' && !Array.isArray(items) && Array.isArray(legacyCustomItems)) {
                items = legacyCustomItems;
            }
            result[category] = normalizeItems(items);
        });
        return result;
    }
    function parseState(raw) {
        try { return normalizeState(JSON.parse(raw)); }
        catch (e) { return normalizeState({}); }
    }

    /* ---------- 字段组装 ---------- */
    function field(label, value) { return { label: label, value: String(value == null ? '' : value).trim() }; }
    function presetValue(state, key) {
        return state[key] === '__custom__' ? state[key + 'Custom'] : state[key];
    }

    function buildFields(state) {
        var s = normalizeState(state), t = s.simType;
        var f = [field('仿真路径', s.simPath)];
        if (t === 'corner') {
            f.push(field('仿真类型', 'Corner 扫描（PVT）'));
            f.push(field('Corner 个数', s.cornerCount));
        } else if (t === 'mc') {
            f.push(field('仿真类型', 'Monte Carlo'));
            f.push(field('MC 个数', s.mcCount === '__custom__' ? s.mcCountCustom : s.mcCount));
            f.push(field('MC 模式', s.mcMode === 'global' ? 'global（工艺）' : 'local（失配）'));
        } else {
            f.push(field('仿真类型', '仅 tt（单点）'));
        }
        f.push(field('电压', s.voltPreset === '__custom__' ? s.voltCustom : s.voltPreset));
        f.push(field('温度', s.tempPreset === '__custom__' ? s.tempCustom : s.tempPreset));
        f.push(field('仿真方式', s.simMode));
        if (s.simMode === '后仿') f.push(field('寄生提参', s.parasiticType || '（待选择）'));
        /* 模块类别专有字段：common 不追加模块名；附加条目仅条目名非空的行进输出 */
        if (s.category === 'amp') {
            f.push(field('电路模块', CATEGORY_NAMES.amp));
            f.push(field('共模输入电压', s.cmVolt));
            f.push(field('电流类型', CURRENT_TYPES[s.currentType] || s.currentType));
        } else if (s.category === 'ldo') {
            f.push(field('电路模块', CATEGORY_NAMES.ldo));
            f.push(field('负载电流', s.loadCurrent));
            f.push(field('负载电容', s.loadCap));
        } else if (s.category === 'power') {
            f.push(field('电路模块', CATEGORY_NAMES.power));
            f.push(field('寄生电阻', s.paraR));
            f.push(field('寄生电感', s.paraL));
        } else if (s.category === 'ams') {
            f.push(field('电路模块', CATEGORY_NAMES.ams));
            f.push(field('上电速度', presetValue(s, 'powerUpRate')));
            f.push(field('下电速度', presetValue(s, 'powerDownRate')));
            f.push(field('数字网表类型', presetValue(s, 'netlistType')));
            f.push(field('Interface 配置', s.interfacePath));
            f.push(field('Config 配置', presetValue(s, 'configType')));
            f.push(field('OTP 配置', presetValue(s, 'otpConfig')));
        } else if (s.category === 'custom') {
            f.push(field('电路模块', CATEGORY_NAMES.custom));
        }
        s.itemsByCategory[s.category].forEach(function (item) {
            if (item.label.trim()) f.push(field(item.label, item.value));
        });
        return f;
    }

    /* ---------- 转义 ---------- */
    function escapeHtml(s) {
        return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }
    /* 单次映射不会再次转义生成命令的花括号。 */
    function latexEscape(s) {
        var escaped = { '\\': '\\textbackslash{}', '~': '\\textasciitilde{}', '^': '\\textasciicircum{}' };
        return s.replace(/[\\#$%&_{}~^]/g, function (ch) { return escaped[ch] || '\\' + ch; });
    }
    function mdEscape(s) { return s.replace(/[\\`*_{}\[\]()#+\-.!|<>~&]/g, '\\$&'); }

    /* ---------- 三种格式（同一字段模型输出） ---------- */
    var FONTS = {
        label: "'SimHei','Heiti SC','Microsoft YaHei',sans-serif",
        value: "'KaiTi','STKaiti','DFKai-SB',serif"
    };
    function htmlStyle(group, format, target) {
        var style = format[group], color = COLORS[style.color];
        return 'font-family:' + FONTS[group] + ';font-weight:' + (style.bold ? 'bold' : 'normal')
            + ';font-style:' + (style.italic ? 'italic' : 'normal') + ';color:'
            + (target === 'preview' ? 'var(' + color.css + ')' : '#' + color.hex) + ';';
    }
    function buildHtml(fields, format, target) {
        format = normalizeFormat(format);
        var rows = fields.map(function (f) {
            return '<p style="margin:0 0 6pt 0;line-height:1.9;">'
                + '<span class="simlog-label" style="' + htmlStyle('label', format, target) + '">'
                + escapeHtml(f.label) + '：</span>'
                + '<span class="simlog-value" style="' + htmlStyle('value', format, target) + '">'
                + escapeHtml(f.value || '（待填写）') + '</span></p>';
        });
        return '<div style="font-size:11pt;font-weight:normal;font-style:normal;">' + rows.join('') + '</div>';
    }

    function buildPlain(fields) {
        return fields.map(function (f) { return f.label + '：' + (f.value || '（待填写）'); }).join('\n');
    }

    function mdStyled(text, style) {
        var marks = (style.bold ? '**' : '') + (style.italic ? '*' : '');
        return marks + mdEscape(text) + marks;
    }
    function buildMd(fields, format) {
        format = normalizeFormat(format);
        return fields.map(function (f) {
            return '- ' + mdStyled(f.label, format.label) + '：' + mdStyled(f.value || '（待填写）', format.value);
        }).join('\n');
    }

    function latexStyled(text, style, group, useColor) {
        var result = latexEscape(text);
        if (style.italic) result = '\\textit{' + result + '}';
        if (style.bold) result = '\\textbf{' + result + '}';
        if (useColor) result = '\\textcolor[HTML]{' + COLORS[style.color].hex + '}{' + result + '}';
        return '{\\normalfont\\normalcolor' + (group === 'label' ? '\\heiti ' : '\\kaishu ') + result + '}';
    }
    function buildLatex(fields, format) {
        format = normalizeFormat(format);
        var useColor = format.label.color !== 'auto' || format.value.color !== 'auto';
        var items = fields.map(function (f) {
            return '  \\item ' + latexStyled(f.label, format.label, 'label', useColor) + '：'
                + latexStyled(f.value || '（待填写）', format.value, 'value', useColor);
        });
        return '% 使用 XeLaTeX / ctexart，或加载 ctex 宏包（默认黑色正文）\n'
            + (useColor ? '% 需在导言区加载 \\usepackage{xcolor}\n' : '')
            + '\\begin{itemize}\n' + items.join('\n') + '\n\\end{itemize}';
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = {
            PARASITIC_TYPES: PARASITIC_TYPES, CATEGORIES: CATEGORIES, CATEGORY_NAMES: CATEGORY_NAMES,
            CURRENT_TYPES: CURRENT_TYPES, CUSTOM_ITEMS_MAX: CUSTOM_ITEMS_MAX,
            COLORS: COLORS, DEFAULTS: DEFAULTS, OPTIONS: OPTIONS,
            normalizeFormat: normalizeFormat, normalizeState: normalizeState, normalizeItems: normalizeItems,
            normalizeItemsByCategory: normalizeItemsByCategory,
            parseState: parseState,
            buildFields: buildFields, buildHtml: buildHtml, buildPlain: buildPlain, buildMd: buildMd,
            buildLatex: buildLatex, escapeHtml: escapeHtml, mdEscape: mdEscape, latexEscape: latexEscape
        };
    }
    if (typeof document === 'undefined') return;

    var $ = function (id) { return document.getElementById(id); };
    var els = {}, formats = {}, outputs = {};
    var customRows = [], itemsByCategory = normalizeItemsByCategory(null, null);
    var currentItemsCategory = 'common';
    Object.keys(DEFAULTS).forEach(function (key) { els[key] = $(key); });
    ['label', 'value'].forEach(function (group) {
        formats[group] = { bold: $(group + 'Bold'), italic: $(group + 'Italic'), color: $(group + 'Color') };
    });

    /* ---------- 联动显隐 ---------- */
    function syncVisibility() {
        var t = els.simType.value, isMc = t === 'mc';
        $('cornerCountWrap').style.display = t === 'corner' ? '' : 'none';
        $('mcCountWrap').style.display = isMc ? '' : 'none';
        $('mcModeWrap').style.display = isMc ? '' : 'none';
        $('mcCountCustomWrap').style.display = isMc && els.mcCount.value === '__custom__' ? '' : 'none';
        $('voltCustomWrap').style.display = els.voltPreset.value === '__custom__' ? '' : 'none';
        $('tempCustomWrap').style.display = els.tempPreset.value === '__custom__' ? '' : 'none';
        ['powerUpRate', 'powerDownRate', 'netlistType', 'configType', 'otpConfig'].forEach(function (key) {
            $(key + 'CustomWrap').style.display = els[key].value === '__custom__' ? '' : 'none';
        });
        var isPost = els.simMode.value === '后仿';
        $('parasiticTypeWrap').hidden = !isPost;
        els.parasiticType.disabled = !isPost;
        /* 模块类别：仅显示当前类别的专有字段，其余隐藏但保留数据 */
        var cat = els.category.value;
        $('catAmpWrap').style.display = cat === 'amp' ? '' : 'none';
        $('catLdoWrap').style.display = cat === 'ldo' ? '' : 'none';
        $('catPowerWrap').style.display = cat === 'power' ? '' : 'none';
        $('catAmsWrap').style.display = cat === 'ams' ? '' : 'none';
        CATEGORIES.forEach(function (c) {
            $('catBtn-' + c).setAttribute('aria-pressed', String(c === cat));
        });
    }

    /* ---------- 自定义条目行（DOM 创建 + 容器事件委托） ---------- */
    function addCustomRow(label, value) {
        var row = document.createElement('div');
        row.className = 'custom-row';
        var labelInput = document.createElement('input');
        labelInput.type = 'text';
        labelInput.className = 'custom-label';
        labelInput.placeholder = '条目名（如：环路带宽）';
        labelInput.value = label || '';
        labelInput.setAttribute('aria-label', '自定义条目名');
        labelInput.maxLength = 60;
        var valueInput = document.createElement('input');
        valueInput.type = 'text';
        valueInput.className = 'custom-value';
        valueInput.placeholder = '内容（如：10 MHz）';
        valueInput.value = value || '';
        valueInput.setAttribute('aria-label', '自定义条目内容');
        valueInput.maxLength = 200;
        var delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'btn cat-btn custom-del';
        delBtn.textContent = '删除';
        row.appendChild(labelInput);
        row.appendChild(valueInput);
        row.appendChild(delBtn);
        $('customList').appendChild(row);
        customRows.push({ row: row, labelInput: labelInput, valueInput: valueInput, delBtn: delBtn });
    }
    function clearCustomRows() {
        var list = $('customList');
        customRows.forEach(function (r) { list.removeChild(r.row); });
        customRows = [];
    }
    function captureCustomRows() {
        itemsByCategory[currentItemsCategory] = customRows.map(function (r) {
            return { label: r.labelInput.value, value: r.valueInput.value };
        });
    }
    function loadCustomRows(category) {
        currentItemsCategory = category;
        clearCustomRows();
        (itemsByCategory[category] || []).forEach(function (item) { addCustomRow(item.label, item.value); });
    }
    function syncItemLimit() {
        var atLimit = customRows.length >= CUSTOM_ITEMS_MAX;
        $('customAddBtn').disabled = atLimit;
        $('customItemsLimit').textContent = atLimit ? '当前模板已达到 ' + CUSTOM_ITEMS_MAX + ' 条上限，删除条目后可继续添加。' : '';
    }
    function readState() {
        var state = { format: {} };
        Object.keys(els).forEach(function (key) { state[key] = els[key].value; });
        captureCustomRows();
        state.itemsByCategory = itemsByCategory;
        Object.keys(formats).forEach(function (group) {
            state.format[group] = {
                bold: formats[group].bold.checked, italic: formats[group].italic.checked,
                color: formats[group].color.value
            };
        });
        return normalizeState(state);
    }
    function applyFormat(format) {
        format = normalizeFormat(format);
        Object.keys(formats).forEach(function (group) {
            formats[group].bold.checked = format[group].bold;
            formats[group].italic.checked = format[group].italic;
            formats[group].color.value = format[group].color;
        });
    }

    /* ---------- 渲染与持久化 ---------- */
    function render() {
        syncVisibility();
        var state = readState(), fields = buildFields(state);
        syncItemLimit();
        outputs.html = buildHtml(fields, state.format, 'word');
        outputs.plain = buildPlain(fields);
        outputs.md = buildMd(fields, state.format);
        outputs.latex = buildLatex(fields, state.format);
        $('simlogPreview').innerHTML = buildHtml(fields, state.format, 'preview');
        saveState(state);
    }

    function saveState(state) {
        try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* 隐私模式等场景忽略 */ }
    }

    function loadState() {
        var state;
        try { state = parseState(localStorage.getItem(STORE_KEY)); } catch (e) { state = normalizeState({}); }
        Object.keys(els).forEach(function (key) { els[key].value = state[key]; });
        applyFormat(state.format);
        itemsByCategory = state.itemsByCategory;
        loadCustomRows(state.category);
    }

    /* ---------- 复制 ---------- */
    function flash(btn, text) {
        var orig = btn.textContent;
        btn.textContent = text || '已复制';
        btn.disabled = true;
        setTimeout(function () { btn.textContent = orig; btn.disabled = false; }, 2000);
    }

    /* execCommand 兜底：富文本经离屏 contenteditable 容器，纯文本经离屏 textarea */
    function copyViaExec(html, plain, btn) {
        var holder, ta, sel, savedRanges = [], copied = false;
        var focused = document.activeElement;
        function onCopy(event) {
            if (!event.clipboardData) return;
            event.clipboardData.setData('text/plain', plain);
            if (html) event.clipboardData.setData('text/html', html);
            event.preventDefault();
        }
        try {
            if (html) {
                holder = $('copyHolder');
                holder.innerHTML = html;
                holder.setAttribute('contenteditable', 'true');
                var range = document.createRange();
                range.selectNodeContents(holder);
                sel = window.getSelection();
                for (var i = 0; i < sel.rangeCount; i++) savedRanges.push(sel.getRangeAt(i).cloneRange());
                sel.removeAllRanges();
                sel.addRange(range);
            } else {
                ta = document.createElement('textarea');
                ta.value = plain;
                ta.style.position = 'fixed';
                ta.style.left = '-9999px';
                document.body.appendChild(ta);
                ta.select();
            }
            document.addEventListener('copy', onCopy);
            copied = document.execCommand('copy');
        } catch (e) {
            copied = false;
        } finally {
            document.removeEventListener('copy', onCopy);
            if (sel) {
                sel.removeAllRanges();
                savedRanges.forEach(function (range) { sel.addRange(range); });
            }
            if (holder) { holder.removeAttribute('contenteditable'); holder.innerHTML = ''; }
            if (ta && ta.parentNode) ta.parentNode.removeChild(ta);
            if (focused && focused.focus) focused.focus({ preventScroll: true });
        }
        flash(btn, copied ? '已复制' : '复制失败');
    }

    /* Word 格式：text/html + text/plain 双 flavor，失败回退 execCommand */
    function copyWord() {
        var btn = $('copyWordBtn');
        var html = outputs.html, plain = outputs.plain;
        var fail = function () { copyViaExec(html, plain, btn); };
        if (navigator.clipboard && window.ClipboardItem) {
            try {
                var item = new ClipboardItem({
                    'text/html': new Blob([html], { type: 'text/html' }),
                    'text/plain': new Blob([plain], { type: 'text/plain' })
                });
                navigator.clipboard.write([item]).then(function () { flash(btn); }, fail);
            } catch (e) {
                fail();
            }
        } else {
            fail();
        }
    }

    function copyText(text, btnId) {
        var btn = $(btnId);
        var fail = function () { copyViaExec('', text, btn); };
        if (navigator.clipboard && navigator.clipboard.writeText) {
            try { navigator.clipboard.writeText(text).then(function () { flash(btn); }, fail); }
            catch (e) { fail(); }
        } else {
            fail();
        }
    }

    /* ---------- 初始化 ---------- */
    function init() {
        loadState();
        Object.keys(els).forEach(function (k) {
            els[k].addEventListener('change', render);
            els[k].addEventListener('input', render);
        });
        Object.keys(formats).forEach(function (group) {
            Object.keys(formats[group]).forEach(function (key) {
                formats[group][key].addEventListener('change', render);
            });
        });
        /* 分类按钮：先保存旧分类附加行，再载入目标分类；各模板数据独立保留 */
        CATEGORIES.forEach(function (c) {
            $('catBtn-' + c).addEventListener('click', function () {
                captureCustomRows();
                els.category.value = c;
                loadCustomRows(c);
                render();
            });
        });
        /* 附加条目：容器委托 input（实时收集）与 click（删除当前分类行） */
        $('customList').addEventListener('input', render);
        $('customList').addEventListener('click', function (e) {
            var idx = -1;
            for (var i = 0; i < customRows.length; i++) {
                if (customRows[i].delBtn === e.target) { idx = i; break; }
            }
            if (idx === -1) return;
            $('customList').removeChild(customRows[idx].row);
            customRows.splice(idx, 1);
            render();
        });
        $('customAddBtn').addEventListener('click', function () {
            if (customRows.length >= CUSTOM_ITEMS_MAX) return;
            addCustomRow('', '');
            render();
        });
        $('resetFormatBtn').addEventListener('click', function () { applyFormat(null); render(); });
        /* Corner 个数：悬停滚轮直接步进（无需先聚焦），并阻止页面随滚轮滚动 */
        $('cornerCount').addEventListener('wheel', function (e) {
            e.preventDefault();
            var v = parseInt(this.value, 10);
            if (isNaN(v)) v = 0;
            v += (e.deltaY < 0 ? 1 : -1);
            if (v < 1) v = 1;
            this.value = v;
            render();
        }, { passive: false });
        $('copyWordBtn').addEventListener('click', copyWord);
        $('copyMdBtn').addEventListener('click', function () { copyText(outputs.md, 'copyMdBtn'); });
        $('copyLatexBtn').addEventListener('click', function () { copyText(outputs.latex, 'copyLatexBtn'); });
        render();
    }

    init();
})();
