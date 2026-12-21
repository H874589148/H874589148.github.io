'use strict';
// 可选验收服务，不参与网页部署；支持仓库子路径测试。
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
function createServer() {
  const root = path.resolve(__dirname, '../../..');
  return http.createServer((req, res) => {
    let pathname;
    try { pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname).replace(/^\/test-repo\//, '/'); }
    catch { res.writeHead(400).end(); return; }
    const file = path.resolve(root, '.' + pathname, pathname.endsWith('/') ? 'index.html' : '');
    if (file !== root && !file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
    const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg' };
    fs.readFile(file, (error, data) => {
      if (error) { res.writeHead(404).end('Not found'); return; }
      res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' }).end(data);
    });
  });
}
module.exports = { createServer };
if (require.main === module) createServer().listen(Number(process.env.PORT || 8867), '127.0.0.1', () => console.log(`静态验收服务：http://127.0.0.1:${process.env.PORT || 8867}/map/zelda/`));
