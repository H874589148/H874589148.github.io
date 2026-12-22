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

test('世界选择页按顺序提供三个真实世界与本地预览', () => {
    const html = code('map/index.html');
    const worlds = [...html.matchAll(/<a class="world-card" href="([^"]+)"/g)].map(match => match[1]);
    assert.deepEqual(worlds, ['zelda/index.html', 'westros/index.html', 'harrypotter/index.html']);
    assert.match(html, /src="zelda\/public\/assets\/maps\/totk\/surface\/preview\.webp"/);
    assert.match(html, /src="westros\/preview\.webp"/);
    assert.match(html, /src="harrypotter\/assets\/img\/cover\.jpg"/);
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

test('塞尔达原生入口、hash 路由与本地经典脚本完整', () => {
    const entry = code('map/zelda/index.html');
    const app = code('map/zelda/js/app.js');
    const data = code('map/zelda/js/data.js');
    assert.doesNotMatch(entry, /type="module"|\/src\/main\.ts|https?:\/\//);
    assert.match(entry, /defer src="\.\/js\/app\.js"/);
    assert.match(app, /addEventListener\('hashchange'/);
    assert.match(data, /document\.createElement\('script'\)/);
    assertLocalReferences('map/zelda/index.html');
    assertLocalReferences('map/zelda/dist/index.html');
    const redirect = code('map/zelda/dist/index.html').match(/<script>([\s\S]*?)<\/script>/)[1];
    let destination;
    vm.runInNewContext(redirect, { location: { search: '?from=old', hash: '#/characters?character=totk-character-link', replace(url) { destination = url; } } });
    assert.equal(destination, '../index.html?from=old#/characters?character=totk-character-link');
    assert.doesNotMatch(code('map/zelda/css/style.css'), /@import|url\(\s*['"]?https?:/);
    for (const name of ['core', 'data', 'ui', 'map', 'map-page', 'library', 'app']) {
        const source = code(`map/zelda/js/${name}.js`);
        assert.doesNotMatch(source, /\bfetch\s*\(|\bXMLHttpRequest\b|\bimport\s*\(/);
        new vm.Script(source);
    }
});
