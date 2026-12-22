// 人物模拟：名字标签 + 左右交替的脚印拖尾，沿预定义路径移动（纯虚构演示）
window.ActorModule = (function () {
  var cfg = window.MAP_CONFIG;
  var data = window.MARAUDER_DATA;
  var map = null;
  var actors = [];
  var enabled = true;
  var speedFactor = 1;
  var rafId = null;
  var lastTime = 0;

  var STEP_LENGTH = 22;   // 步长（原图像素）
  var STEP_GAP = 7;       // 左右脚相对中线的横向偏移（原图像素）
  var STEP_LIFE = 5000;   // 脚印留存毫秒
  var FADE_TIME = 1200;   // 淡出毫秒

  function toPx(p) { return [p[0] * cfg.width, p[1] * cfg.height]; }
  function pxToLatLng(x, y) {
    return MapModule.normalizedToLatLng(x / cfg.width, y / cfg.height);
  }

  function buildActor(def) {
    var pts = def.path.map(toPx);
    if (def.loop === 'cycle') pts.push(pts[0].slice());
    var segLengths = [];
    var total = 0;
    for (var i = 0; i < pts.length - 1; i++) {
      var dx = pts[i + 1][0] - pts[i][0];
      var dy = pts[i + 1][1] - pts[i][1];
      var len = Math.sqrt(dx * dx + dy * dy);
      segLengths.push(len);
      total += len;
    }
    return {
      def: def,
      pts: pts,
      segLengths: segLengths,
      total: total,
      dist: Math.random() * total,
      direction: 1,
      dwellLeft: 0,
      moving: true,
      pos: pts[0].slice(),
      angle: 0,
      side: 1,
      lastStepDist: null,
      steps: [],
      nameMarker: null
    };
  }

  // 按行进距离采样位置与朝向
  function sample(a, dist) {
    var d = Math.max(0, Math.min(a.total, dist));
    for (var i = 0; i < a.segLengths.length; i++) {
      if (d <= a.segLengths[i] || i === a.segLengths.length - 1) {
        var t = a.segLengths[i] === 0 ? 0 : d / a.segLengths[i];
        var p0 = a.pts[i], p1 = a.pts[i + 1];
        var dx = p1[0] - p0[0], dy = p1[1] - p0[1];
        return {
          x: p0[0] + dx * t,
          y: p0[1] + dy * t,
          angle: Math.atan2(dy * a.direction, dx * a.direction)
        };
      }
      d -= a.segLengths[i];
    }
    return { x: a.pos[0], y: a.pos[1], angle: a.angle };
  }

  function spawnStep(a, now) {
    // 垂直于行进方向的左右脚交替落点
    var nx = -Math.sin(a.angle);
    var ny = Math.cos(a.angle);
    var x = a.pos[0] + nx * a.side * STEP_GAP;
    var y = a.pos[1] + ny * a.side * STEP_GAP;
    var deg = a.angle * 180 / Math.PI + 90; // 图标默认脚尖朝上
    var mirror = a.side < 0 ? -1 : 1;
    var icon = L.divIcon({
      className: 'footprint-icon',
      html: '<img src="assets/img/footprint.svg" alt="" style="transform: rotate(' + deg.toFixed(1) + 'deg) scaleX(' + mirror + ');">',
      iconSize: [16, 16],
      iconAnchor: [8, 8]
    });
    var marker = L.marker(pxToLatLng(x, y), {
      icon: icon, interactive: false, keyboard: false, zIndexOffset: -100
    }).addTo(map);
    a.steps.push({ marker: marker, born: now, fading: false });
    a.side = -a.side;

    var maxSteps = Math.ceil(STEP_LIFE * a.def.speed * speedFactor / STEP_LENGTH / 1000) + 4;
    while (a.steps.length > maxSteps) {
      var old = a.steps.shift();
      map.removeLayer(old.marker);
    }
  }

  function tick(now) {
    if (!enabled) return;
    var dt = Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;

    for (var i = 0; i < actors.length; i++) {
      var a = actors[i];

      if (a.dwellLeft > 0) {
        a.dwellLeft -= dt;
        a.moving = false;
      } else {
        a.moving = true;
        a.dist += a.def.speed * speedFactor * dt * a.direction;
        if (a.def.loop === 'cycle') {
          if (a.dist >= a.total) a.dist -= a.total;
        } else {
          if (a.dist >= a.total) {
            a.dist = a.total;
            a.direction = -1;
            a.dwellLeft = a.def.dwell || 0;
          } else if (a.dist <= 0) {
            a.dist = 0;
            a.direction = 1;
            a.dwellLeft = a.def.dwell || 0;
          }
        }
      }

      var s = sample(a, a.dist);
      a.pos = [s.x, s.y];
      a.angle = s.angle;
      a.nameMarker.setLatLng(pxToLatLng(s.x, s.y));

      if (a.moving) {
        if (a.lastStepDist === null) a.lastStepDist = a.dist;
        var walked = Math.abs(a.dist - a.lastStepDist);
        if (walked >= STEP_LENGTH) {
          spawnStep(a, now);
          a.lastStepDist = a.dist;
        }
      }

      // 脚印淡出与回收
      for (var j = a.steps.length - 1; j >= 0; j--) {
        var st = a.steps[j];
        var age = now - st.born;
        if (age > STEP_LIFE + FADE_TIME) {
          map.removeLayer(st.marker);
          a.steps.splice(j, 1);
        } else if (age > STEP_LIFE && !st.fading) {
          st.fading = true;
          var el = st.marker.getElement();
          if (el) el.classList.add('fading');
        }
      }
    }

    rafId = requestAnimationFrame(tick);
  }

  function nearestRegion(x, y) {
    var best = null, bestD = Infinity;
    data.regions.forEach(function (r) {
      if (r.zoom === null) return;
      var dx = (r.center[0] - x) * cfg.width;
      var dy = (r.center[1] - y) * cfg.height;
      var d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = r; }
    });
    return best ? best.name : '霍格沃茨某处';
  }

  function showCard(a) {
    var card = document.getElementById('actor-card');
    document.getElementById('actor-card-name').textContent = a.def.name + ' · ' + a.def.nameEn;
    document.getElementById('actor-card-title').textContent = a.def.title;
    document.getElementById('actor-card-status').textContent =
      '当前位置：' + nearestRegion(a.pos[0] / cfg.width, a.pos[1] / cfg.height) +
      '（' + (a.moving ? '正在移动' : '停留中') + '，虚构演示）';
    card.hidden = false;
  }

  function clearLayers() {
    actors.forEach(function (a) {
      if (a.nameMarker) map.removeLayer(a.nameMarker);
      a.steps.forEach(function (st) { map.removeLayer(st.marker); });
      a.steps = [];
    });
  }

  function init(mapInstance) {
    map = mapInstance;
    actors = data.characters.map(buildActor);
    actors.forEach(function (a) {
      var s = sample(a, a.dist);
      a.pos = [s.x, s.y];
      a.angle = s.angle;
      var icon = L.divIcon({
        className: 'actor-marker',
        html: '<span class="actor-name" role="button" tabindex="0">' + a.def.name + '</span>'
      });
      a.nameMarker = L.marker(pxToLatLng(s.x, s.y), { icon: icon, keyboard: false })
        .addTo(map)
        .on('click', function () { showCard(a); });
    });
    document.getElementById('actor-card-close').addEventListener('click', function () {
      document.getElementById('actor-card').hidden = true;
    });
    lastTime = performance.now();
    rafId = requestAnimationFrame(tick);
  }

  function setEnabled(value) {
    enabled = value;
    if (!map) return;
    if (!enabled) {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = null;
      clearLayers();
      document.getElementById('actor-card').hidden = true;
    } else {
      actors.forEach(function (a) {
        a.lastStepDist = null;
        a.nameMarker.addTo(map);
      });
      lastTime = performance.now();
      if (!rafId) rafId = requestAnimationFrame(tick);
    }
  }

  return {
    init: init,
    setEnabled: setEnabled,
    isEnabled: function () { return enabled; },
    setSpeed: function (f) { speedFactor = f; },
    closeCard: function () { document.getElementById('actor-card').hidden = true; }
  };
})();
