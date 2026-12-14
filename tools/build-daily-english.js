#!/usr/bin/env node
/* 每日英语快照生成器：运行 node tools/build-daily-english.js 从金山词霸每日一句接口
 * 抓取当日内容，生成 assets/data/daily-english.js 供月薪喵挂件展示。
 * 接口无 CORS 响应头，浏览器无法直读文本，因此构建期落盘为静态快照；
 * 运行时刷新失败时挂件会静默退回本快照。
 * 仅使用 Node 内置模块；导入本模块不会写文件。
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const DATA_DIR = path.resolve(__dirname, '../assets/data');
const API_URL = 'https://open.iciba.com/dsapi/';
const FIELDS = ['dateline', 'content', 'note', 'fenxiang_img', 'tts'];
const HTTPS_FIELDS = ['fenxiang_img', 'tts'];

// 字段齐全且媒体字段必须为 https 地址，任一不合规则整体判无效。
function extract(payload) {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        throw new Error('响应不是 JSON 对象');
    }
    const data = {};
    for (const field of FIELDS) {
        const value = payload[field];
        if (typeof value !== 'string' || !value.trim()) {
            throw new Error('字段缺失或为空：' + field);
        }
        data[field] = value.trim();
    }
    for (const field of HTTPS_FIELDS) {
        if (!/^https:\/\//i.test(data[field])) {
            throw new Error('字段必须是 https 地址：' + field);
        }
    }
    return data;
}

function serialize(data) {
    const json = JSON.stringify(data, null, 2).replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
    return '/* 自动生成：请运行 node tools/build-daily-english.js 更新，勿手动维护。 */\n' +
        'window.YuexinmiaoDailyEnglish = ' + json + ';\n';
}

async function fetchDaily(io) {
    const fetchImpl = (io && io.fetch) || globalThis.fetch;
    if (typeof fetchImpl !== 'function') throw new Error('当前环境没有可用的 fetch');
    const res = await fetchImpl(API_URL);
    if (!res || !res.ok) throw new Error('接口响应异常：HTTP ' + (res && res.status));
    const text = await res.text();
    let payload;
    try { payload = JSON.parse(text); } catch (_) { throw new Error('响应不是合法 JSON'); }
    return extract(payload);
}

// 校验通过后才写入；目录不存在则创建。
function build(data, root = DATA_DIR, io = fs) {
    io.mkdirSync(root, { recursive: true });
    io.writeFileSync(path.join(root, 'daily-english.js'), serialize(data), 'utf8');
    return data;
}

if (require.main === module) {
    (async () => {
        try {
            const data = await fetchDaily();
            build(data);
            console.log('[build-daily-english] 已生成 assets/data/daily-english.js（' + data.dateline + '）');
        } catch (err) {
            console.error('[build-daily-english] 生成失败：' + err.message);
            process.exitCode = 1;
        }
    })();
}
module.exports = { API_URL, extract, serialize, fetchDaily, build };
