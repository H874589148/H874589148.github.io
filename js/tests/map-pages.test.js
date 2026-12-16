/* 世界地图静态入口与本地资源完整性检查；真实交互由浏览器烟测覆盖。 */
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { code, base } = require('./handoff-harness');

function localReferences(file) {
    const html = code(file);
    return [...html.matchAll(/\b(?:src|href)="([^"]+)"/g)].map(match => match[1]).filter(ref => {
        return !/^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(ref);
    });
}

function assertLocalReferences(file) {
    for (const ref of localReferences(file)) {
        const target = path.resolve(path.dirname(path.join(base, file)), ref.split(/[?#]/)[0]);
        assert.ok(fs.existsSync(target), `${file} 引用了不存在的 ${ref}`);
    }
}

test('世界选择页按顺序提供两个真实世界与轻量预览', () => {
    const html = code('map/index.html');
    const worlds = [...html.matchAll(/<a class="world-card" href="([^"]+)"/g)].map(match => match[1]);
    assert.deepEqual(worlds, ['zelda/dist/index.html', 'westros/index.html']);
    assert.match(html, /src="zelda\/dist\/assets\/maps\/totk\/surface\/preview\.webp"/);
    assert.match(html, /src="westros\/preview\.webp"/);
    assert.doesNotMatch(html, /敬请期待/);
    assertLocalReferences('map/index.html');
    const preview = fs.statSync(path.join(base, 'map/westros/preview.webp'));
    const original = fs.statSync(path.join(base, 'map/westros/Westros300ppi.jpg'));
    assert.ok(preview.size > 0 && preview.size < original.size / 4);
});

test('维斯特洛查看器引用双原图，并包含返回、切换、缩放和重试控件', () => {
    const html = code('map/westros/index.html');
    const script = code('map/westros/script.js');
    for (const file of ['Westros300ppi.jpg', 'Map_of_westeros_CN.jpg', 'preview.webp']) {
        assert.ok(fs.statSync(path.join(base, 'map/westros', file)).size > 0, file);
    }
    assert.match(html, /href="\.\.\/index\.html"/);
    assert.match(html, /id="originalLink" href="Westros300ppi\.jpg"/);
    assert.deepEqual([...html.matchAll(/data-map="([^"]+)"/g)].map(match => match[1]), ['parchment', 'color']);
    for (const id of ['mapViewport', 'mapImage', 'mapLoading', 'mapError', 'retryButton', 'zoomIn', 'zoomOut', 'resetButton', 'zoomValue']) {
        assert.match(html, new RegExp(`id="${id}"`), id);
    }
    for (const image of ['Westros300ppi.jpg', 'Map_of_westeros_CN.jpg']) assert.ok(script.includes(`src: '${image}'`));
    for (const feature of ["addEventListener('wheel'", "addEventListener('pointerdown'", "addEventListener('keydown'", 'ResizeObserver']) assert.ok(script.includes(feature), feature);
    new vm.Script(script);
    assertLocalReferences('map/westros/index.html');
});

test('首页地图卡片、图标、搜索映射和两页挂件配置完整', () => {
    const home = code('index.html');
    const games = code('games/index.html');
    assert.match(home, /<a href="map\/index\.html" class="nav-card">[\s\S]*?id="icon-map"[\s\S]*?世界地图/);
    assert.match(home, /'icon-map': 'map'/);
    assert.match(home, /'map\/': '[^']*塞尔达[^']*维斯特洛[^']*zelda[^']*westeros/);
    assert.match(code('js/common.js'), /\bmap: '<svg viewBox="0 0 48 48"/);
    assert.match(home, /bottom: 128/);
    assert.match(games, /bottom: 128/);
    assert.match(home, /map: 'map\/index\.html'/);
    assert.match(games, /map: '\.\.\/map\/index\.html'/);
});

test('塞尔达生产入口、hash 路由与相对资源适配已接入', () => {
    const vite = code('map/zelda/vite.config.ts');
    const router = code('map/zelda/src/router.ts');
    const data = code('map/zelda/src/services/data.ts');
    assert.match(vite, /command === 'build' \? '\.\/' : '\/',/);
    assert.match(router, /createWebHashHistory\(\)/);
    assert.match(data, /fetch\(staticUrl\(url\)\)/);
    assert.match(data, /image: staticUrl\(entry\.image\)/);
    assertLocalReferences('map/zelda/dist/index.html');
});
