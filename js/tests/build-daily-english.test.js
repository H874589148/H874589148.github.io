/* 快照生成器使用内存 io 与假 fetch 验证字段校验、转义与原子写入；不发真实网络请求。 */
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { API_URL, extract, serialize, fetchDaily, build } = require('../../tools/build-daily-english');

const GOOD = {
    dateline: ' 2026-12-14 ',
    content: ' A b. ',
    note: ' 甲乙 ',
    fenxiang_img: ' https://cdn.example/i.png ',
    tts: 'https://cdn.example/a.mp3'
};

function fakeIo() {
    const writes = [], mkdirs = [];
    return {
        writes, mkdirs,
        mkdirSync(dir, opts) { mkdirs.push({ dir, opts }); },
        writeFileSync(file, content) { writes.push({ file, content }); }
    };
}

test('extract 校验字段齐全与 https 媒体地址并去除首尾空白', () => {
    assert.deepEqual(extract(GOOD), {
        dateline: '2026-12-14', content: 'A b.', note: '甲乙',
        fenxiang_img: 'https://cdn.example/i.png', tts: 'https://cdn.example/a.mp3'
    });
    for (const field of ['dateline', 'content', 'note', 'fenxiang_img', 'tts']) {
        assert.throws(() => extract({ ...GOOD, [field]: '  ' }), /字段缺失/, field);
    }
    assert.throws(() => extract({ ...GOOD, tts: 'http://cdn.example/a.mp3' }), /https/);
    assert.throws(() => extract({ ...GOOD, fenxiang_img: 'javascript:alert(1)' }), /https/);
    assert.throws(() => extract(null), /JSON 对象/);
    assert.throws(() => extract([GOOD]), /JSON 对象/);
    assert.throws(() => extract({ ...GOOD, dateline: 42 }), /字段缺失/);
});

test('fetchDaily 拉取接口并校验，异常响应给出可读错误', async () => {
    const calls = [];
    const io = {
        fetch: async url => {
            calls.push(url);
            return { ok: true, status: 200, text: async () => JSON.stringify(GOOD) };
        }
    };
    const data = await fetchDaily(io);
    assert.deepEqual(calls, [API_URL]);
    assert.equal(data.dateline, '2026-12-14');
    assert.equal(data.content, 'A b.');
    await assert.rejects(fetchDaily({ fetch: async () => ({ ok: false, status: 503 }) }), /HTTP 503/);
    await assert.rejects(fetchDaily({ fetch: async () => ({ ok: true, text: async () => '<html>维护中</html>' }) }), /JSON/);
    await assert.rejects(fetchDaily({ fetch: async () => ({ ok: true, text: async () => JSON.stringify({ dateline: 'x' }) }) }), /字段缺失/);
    await assert.rejects(fetchDaily({ fetch: async () => null }), /HTTP/);
});

test('serialize 转义行分隔符，build 校验后写快照并建目录', () => {
    const data = extract({ ...GOOD, content: '行\u2028尾' });
    const source = serialize(data);
    assert.match(source, /自动生成：请运行 node tools\/build-daily-english\.js 更新/);
    assert.match(source, /\\u2028/);
    const sandbox = { window: {} };
    new vm.Script(source, { filename: 'daily-english.js' }).runInContext(vm.createContext(sandbox));
    assert.equal(JSON.stringify(sandbox.window.YuexinmiaoDailyEnglish), JSON.stringify(data));

    const io = fakeIo();
    const written = build(data, 'data-root', io);
    assert.equal(JSON.stringify(written), JSON.stringify(data));
    assert.deepEqual(io.mkdirs, [{ dir: 'data-root', opts: { recursive: true } }]);
    assert.equal(io.writes.length, 1);
    assert.equal(io.writes[0].file, path.join('data-root', 'daily-english.js'));
    assert.equal(io.writes[0].content, source);
});

test('真实 assets/data 快照可被校验且与生成逻辑一致', () => {
    const source = fs.readFileSync(path.resolve(__dirname, '../../assets/data/daily-english.js'), 'utf8');
    const sandbox = { window: {} };
    new vm.Script(source, { filename: 'daily-english.js' }).runInContext(vm.createContext(sandbox));
    const data = sandbox.window.YuexinmiaoDailyEnglish;
    assert.equal(JSON.stringify(extract(data)), JSON.stringify(data));
    assert.match(data.dateline, /^\d{4}-\d{2}-\d{2}$/);
    assert.match(source, /window\.YuexinmiaoDailyEnglish = \{/);
});
