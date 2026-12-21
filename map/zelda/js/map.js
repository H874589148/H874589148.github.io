/* 原生地图：真实瓦片 + Canvas 点位；不读取图片像素，兼容本地文件。 */
(function (root) {
  'use strict';
  const C = root.ZeldaCore, D = root.ZeldaData;
  class ZeldaMap {
    constructor(element, state, events) {
      this.element = element; this.state = state; this.events = events;
      this.tiles = new Map(); this.images = new Map(); this.points = new Map();
      this.hits = []; this.labels = []; this.index = C.grid([]); this.revision = 0; this.frame = 0;
      this.abort = new AbortController(); this.destroyed = false;
      element.innerHTML = '<div class="native-base" aria-hidden="true"><img class="native-preview" alt="真实地图底图"><div class="native-tiles"></div></div><canvas class="marker-canvas" aria-hidden="true"></canvas>';
      this.preview = element.querySelector('.native-preview'); this.tilePane = element.querySelector('.native-tiles');
      this.canvas = element.querySelector('canvas'); this.ctx = this.canvas.getContext('2d');
      if (!this.ctx) throw new Error('浏览器不支持 Canvas');
      this.preview.onerror = () => this.events.warning('真实地图预览加载失败，请检查本地素材后重新读取。');
      const listen = (type, fn, options = {}) => element.addEventListener(type, fn, { ...options, signal: this.abort.signal });
      listen('wheel', e => { e.preventDefault(); this.zoom(this.view.zoom + (e.deltaY < 0 ? 0.5 : -0.5), this.position(e)); }, { passive: false });
      listen('pointerdown', e => this.pointerDown(e));
      listen('pointermove', e => this.pointerMove(e));
      listen('pointerup', e => this.pointerUp(e, false));
      listen('pointercancel', e => this.pointerUp(e, true));
      listen('lostpointercapture', e => { if (this.points.has(e.pointerId)) this.pointerUp(e, true); });
      this.resizeObserver = new ResizeObserver(() => { this.resize(); this.changed(false); });
      this.resizeObserver.observe(element);
      this.resize(); this.configure();
    }
    get view() { return this.state.views[this.state.game]; }
    resize() {
      this.width = this.element.clientWidth; this.height = this.element.clientHeight;
      const ratio = Math.min(root.devicePixelRatio || 1, 2);
      this.canvas.width = Math.max(1, Math.round(this.width * ratio)); this.canvas.height = Math.max(1, Math.round(this.height * ratio));
      this.canvas.style.width = `${this.width}px`; this.canvas.style.height = `${this.height}px`;
      this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
    configure() {
      this.revision++; this.points.clear(); this.index = C.grid([]); this.labels = []; this.hits = [];
      this.coverage = D.tiles(this.state.game, this.view.layer);
      this.preview.src = D.asset(`/assets/maps/${this.state.game}/${this.view.layer}/preview.webp`);
      this.tiles.clear(); this.tilePane.replaceChildren(); this.warnedCoverage = false;
      this.changed(false);
    }
    screen(x, z) {
      const s = C.scale(this.view.zoom);
      return { x: (x - this.view.center[1]) * s + this.width / 2, y: (z - this.view.center[0]) * s + this.height / 2 };
    }
    world(x, y) {
      const s = C.scale(this.view.zoom);
      return { x: (x - this.width / 2) / s + this.view.center[1], z: (y - this.height / 2) / s + this.view.center[0] };
    }
    bounds(pad = 0) {
      const a = this.world(-this.width * pad, -this.height * pad), b = this.world(this.width * (1 + pad), this.height * (1 + pad));
      return { west: a.x, east: b.x, south: a.z, north: b.z };
    }
    clampCenter() { this.view.center = [C.clamp(this.view.center[0], -5000, 5000), C.clamp(this.view.center[1], -6000, 6000)]; }
    zoom(zoom, point = { x: this.width / 2, y: this.height / 2 }) {
      const anchor = this.world(point.x, point.y);
      this.view.zoom = C.clamp(zoom, 2, 10);
      const s = C.scale(this.view.zoom);
      this.view.center = [anchor.z - (point.y - this.height / 2) / s, anchor.x - (point.x - this.width / 2) / s];
      this.clampCenter(); this.changed();
    }
    pan(dx, dy) {
      const s = C.scale(this.view.zoom);
      this.view.center[1] += dx / s; this.view.center[0] += dy / s;
      this.clampCenter(); this.changed();
    }
    focus(x, z) { this.view.center = [z, x]; this.view.zoom = Math.max(5, this.view.zoom); this.clampCenter(); this.changed(); }
    position(e) { const r = this.element.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    pointerDown(e) {
      if (e.button !== 0) return;
      this.element.focus({ preventScroll: true }); this.element.setPointerCapture(e.pointerId);
      const p = this.position(e); this.points.set(e.pointerId, p);
      if (this.points.size === 1) { this.start = p; this.moved = false; this.pinched = false; }
      else { this.pinched = true; this.moved = true; }
    }
    pointerMove(e) {
      if (!this.points.has(e.pointerId)) return;
      const old = [...this.points.values()], previous = this.points.get(e.pointerId), p = this.position(e);
      this.points.set(e.pointerId, p);
      if (Math.hypot(p.x - this.start.x, p.y - this.start.y) > 6) this.moved = true;
      if (this.points.size >= 2) {
        const now = [...this.points.values()];
        const middle = a => ({ x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2 });
        const distance = a => Math.max(1, Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y));
        const before = middle(old), after = middle(now), anchor = this.world(before.x, before.y);
        this.view.zoom = C.clamp(this.view.zoom + Math.log2(distance(now) / distance(old)), 2, 10);
        const s = C.scale(this.view.zoom);
        this.view.center = [anchor.z - (after.y - this.height / 2) / s, anchor.x - (after.x - this.width / 2) / s];
        this.clampCenter(); this.changed();
      } else if (this.moved) this.pan(previous.x - p.x, previous.y - p.y);
    }
    pointerUp(e, cancelled) {
      if (!this.points.has(e.pointerId)) return;
      this.points.delete(e.pointerId);
      if (!cancelled && !this.moved && !this.pinched && !this.points.size) {
        const p = this.position(e);
        const hit = this.hits.map(h => ({ h, d: Math.hypot(h.x - p.x, h.y - p.y) })).filter(r => r.d <= 23).sort((a, b) => a.d - b.d)[0]?.h;
        if (hit?.marker) this.events.select(hit.marker);
        else if (hit) { const w = this.world(hit.x, hit.y); this.view.center = [w.z, w.x]; this.zoom(this.view.zoom + 1); }
        else this.zoom(this.view.zoom + 1, p);
      }
      if (this.element.hasPointerCapture(e.pointerId)) this.element.releasePointerCapture(e.pointerId);
      if (!this.points.size) { this.pinched = false; this.changed(false); }
    }
    changed(persist = true) {
      this.revision++; this.loading = true;
      if (persist) this.events.change();
      this.drawSoon(); clearTimeout(this.timer);
      this.timer = setTimeout(() => this.load(), 90);
    }
    async load() {
      const revision = ++this.revision, game = this.state.game, layer = this.view.layer;
      this.loading = true;
      try {
        const dataset = await D.regions(game, layer, this.bounds(0.2));
        if (revision !== this.revision || this.destroyed) return;
        this.index = C.grid(D.markers(dataset)); this.labels = dataset.locations.filter(l => l.layer === layer);
        this.loading = false; this.error = ''; this.drawSoon(); this.events.loaded?.(dataset);
      } catch (error) {
        if (revision !== this.revision || this.destroyed) return;
        this.loading = false; this.error = error.message; this.events.error(error.message); this.drawSoon();
      }
    }
    retry() {
      for (const [key, image] of this.tiles) if (image.dataset.failed) { image.remove(); this.tiles.delete(key); }
      this.preview.src = D.asset(`/assets/maps/${this.state.game}/${this.view.layer}/preview.webp`);
      this.changed(false);
    }
    drawSoon() {
      if (this.frame || this.destroyed) return;
      this.frame = requestAnimationFrame(() => { this.frame = 0; if (!this.destroyed) this.draw(); });
    }
    drawTiles() {
      const top = this.screen(-6000, -5000), s = C.scale(this.view.zoom);
      Object.assign(this.preview.style, { left: `${top.x}px`, top: `${top.y}px`, width: `${12000 * s}px`, height: `${10000 * s}px` });
      const bounds = this.bounds(0.05), active = new Set();
      const max = Math.min(7, Math.floor(this.view.zoom));
      let finest = 0;
      for (let zoom = 2; zoom <= max; zoom++) {
        const a = C.project(Math.max(-6000, bounds.west), Math.max(-5000, bounds.south), zoom);
        const b = C.project(Math.min(6000, bounds.east), Math.min(5000, bounds.north), zoom);
        const ratio = 2 ** (this.view.zoom - zoom);
        for (let x = Math.max(0, Math.floor(a.x / 256)); x <= Math.floor(b.x / 256); x++) {
          for (let y = Math.max(0, Math.floor(a.y / 256)); y <= Math.floor(b.y / 256); y++) {
            const key = `${zoom}/${x}/${y}`;
            if (!this.coverage[key]) continue;
            if (zoom === max) finest++;
            active.add(key);
            let image = this.tiles.get(key);
            if (!image) {
              image = new Image(); image.alt = ''; image.draggable = false; image.decoding = 'async';
              image.onerror = () => { image.dataset.failed = 'true'; image.style.visibility = 'hidden'; this.events.warning('本地瓦片缺失或损坏，保留真实底图。可点击重新读取。'); };
              image.src = D.asset(`/assets/maps/${this.state.game}/${this.view.layer}/${key}.webp`);
              this.tiles.set(key, image); this.tilePane.append(image);
            }
            Object.assign(image.style, { display: '', zIndex: String(zoom), left: `${top.x + x * 256 * ratio}px`, top: `${top.y + y * 256 * ratio}px`, width: `${256 * ratio + 0.3}px`, height: `${256 * ratio + 0.3}px` });
          }
        }
      }
      for (const [key, image] of this.tiles) if (!active.has(key)) {
        image.style.display = 'none';
        if (this.tiles.size > Math.max(192, active.size)) { image.remove(); this.tiles.delete(key); }
      }
      this.element.dataset.tileCount = String(active.size);
      if (max > 4 && !finest && !this.warnedCoverage) { this.warnedCoverage = true; this.events.warning('当前区域未提供完整高清瓦片，显示本地真实低清底图。'); }
    }
    icon(marker) {
      const filename = C.icons[marker.icon || marker.category];
      if (!filename) return null;
      if (!this.images.has(filename)) {
        const image = new Image(); image.onload = () => this.drawSoon();
        image.src = D.asset(`/assets/icons/${filename}`); this.images.set(filename, image);
      }
      return this.images.get(filename);
    }
    draw() {
      if (!this.width || !this.height) return;
      this.drawTiles();
      const ctx = this.ctx, view = this.view, state = this.state, found = new Set(state.discovered[state.game]);
      ctx.clearRect(0, 0, this.width, this.height); this.hits = [];
      const all = this.index.query(view.layer, this.bounds());
      const visible = state.allMarkersHidden ? [] : this.index.query(view.layer, this.bounds(0.04)).filter(m => state.filters[state.game][m.category] && (!m.dlc || state.dlc[state.game]) && (state.discoveryFilter === 'all' || (state.discoveryFilter === 'discovered') === found.has(m.id)));
      this.canvas.dataset.markerCount = String(visible.length);
      const occupied = [], groups = new Map();
      for (const marker of visible) {
        const p = this.screen(marker.x, marker.z), key = view.zoom <= 3 ? `${Math.floor(p.x / 42)}/${Math.floor(p.y / 42)}` : marker.id;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push({ marker, ...p });
      }
      for (const group of groups.values()) {
        const x = group.reduce((n, m) => n + m.x, 0) / group.length, y = group.reduce((n, m) => n + m.y, 0) / group.length;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        if (group.length > 1) {
          ctx.beginPath(); ctx.arc(x, y, 17, 0, Math.PI * 2); ctx.fillStyle = '#11282bef'; ctx.fill();
          ctx.lineWidth = 2; ctx.strokeStyle = '#d8c877'; ctx.stroke(); ctx.fillStyle = '#f5efd7'; ctx.font = '600 11px system-ui'; ctx.fillText(group.length, x, y);
          this.hits.push({ x, y });
        } else {
          const m = group[0].marker, image = this.icon(m), done = found.has(m.id), size = m.category === 'korok' ? 25 : 29;
          ctx.save(); if (done) { ctx.globalAlpha = 0.58; ctx.filter = 'grayscale(0.9)'; }
          if (image?.complete && image.naturalWidth) ctx.drawImage(image, x - size / 2, y - size / 2, size, size);
          else { ctx.beginPath(); ctx.arc(x, y, 12, 0, Math.PI * 2); ctx.fillStyle = '#dce7d1'; ctx.fill(); ctx.fillStyle = '#173234'; ctx.font = 'bold 12px system-ui'; ctx.fillText((C.categories[m.category] || '任')[0], x, y); }
          ctx.restore();
          if (done) { ctx.fillStyle = '#183f39'; ctx.beginPath(); ctx.arc(x + 9, y - 9, 8, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#eaf3cd'; ctx.font = 'bold 12px system-ui'; ctx.fillText('✓', x + 9, y - 9); }
          this.hits.push({ x, y, marker: m });
        }
        occupied.push({ x: x - 20, y: y - 20, w: 40, h: 40 });
      }
      for (const label of this.labels.filter(l => l.showLevel === 1 ? view.zoom < 3 : l.showLevel === 2 ? view.zoom >= 3 && view.zoom < 5 : l.showLevel === 4 ? view.zoom >= 5 : view.zoom >= 7).sort((a, b) => a.showLevel - b.showLevel)) {
        const p = this.screen(label.x, label.z);
        if (p.x < 0 || p.x > this.width || p.y < 0 || p.y > this.height) continue;
        const size = label.showLevel === 1 ? 17 : label.showLevel === 2 ? 14 : 12;
        ctx.font = `500 ${size}px system-ui`;
        const rect = { x: p.x - ctx.measureText(label.name).width / 2 - 6, y: p.y - size / 2 - 5, w: ctx.measureText(label.name).width + 12, h: size + 10 };
        if (occupied.some(o => rect.x < o.x + o.w && rect.x + rect.w > o.x && rect.y < o.y + o.h && rect.y + rect.h > o.y)) continue;
        ctx.fillStyle = '#162320ad'; ctx.fillRect(rect.x, rect.y, rect.w, rect.h); ctx.fillStyle = '#f0e6c9'; ctx.fillText(label.name, p.x, p.y); occupied.push(rect);
      }
      const region = this.labels.filter(l => l.showLevel === 1).sort((a, b) => Math.hypot(a.x - view.center[1], a.z - view.center[0]) - Math.hypot(b.x - view.center[1], b.z - view.center[0]))[0];
      this.events.status({ region: region?.name || '海拉鲁', unit: C.unit(view.center[1], view.center[0]), x: view.center[1], z: view.center[0], zoom: view.zoom, stats: C.stats(all, found), loading: this.loading, error: this.error, labels: this.labels.filter(l => l.showLevel <= 4 && C.inside(l, this.bounds())).slice(0, 16) });
    }
    destroy() { this.destroyed = true; this.revision++; this.abort.abort(); this.resizeObserver.disconnect(); clearTimeout(this.timer); cancelAnimationFrame(this.frame); this.preview.onerror = null; for (const image of this.tiles.values()) image.onerror = null; this.element.replaceChildren(); }
  }
  root.ZeldaMap = ZeldaMap;
})(globalThis);
