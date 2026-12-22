// 工具栏、全屏/横屏、键盘、帮助与出处抽屉
window.UIModule = (function () {
  var speeds = [0.5, 1, 2, 4];
  var speedIndex = 1;
  var toastTimer = null;

  function toast(message, duration) {
    var el = document.getElementById('rotate-tip');
    el.textContent = message;
    el.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, duration || 4000);
  }

  function isLandscapePhone() {
    return window.matchMedia('(pointer: coarse)').matches;
  }

  function toggleFullscreen() {
    var root = document.documentElement;
    if (document.fullscreenElement) {
      document.exitFullscreen();
      if (screen.orientation && screen.orientation.unlock) {
        try { screen.orientation.unlock(); } catch (e) { /* 忽略 */ }
      }
      return;
    }
    if (root.requestFullscreen) {
      root.requestFullscreen().then(function () {
        // 触屏设备进入全屏后尝试锁定横屏；不支持则静默降级
        if (isLandscapePhone() && screen.orientation && screen.orientation.lock) {
          screen.orientation.lock('landscape').catch(function () {
            toast('当前浏览器不支持锁定横屏，可手动旋转设备。');
          });
        }
      }).catch(function () {
        toast('全屏请求被浏览器拒绝，请再试一次；也可旋转设备获得更大视野。');
      });
    } else {
      toast('此浏览器不支持网页全屏（如 iPhone Safari）。可旋转设备至横屏，或通过 Safari「分享到 → 添加到主屏幕」获得全屏体验。', 7000);
    }
  }

  function toggleHelp(force) {
    var modal = document.getElementById('help-modal');
    modal.hidden = (typeof force === 'boolean') ? force : !modal.hidden;
    if (!modal.hidden) document.getElementById('help-close').focus();
  }

  function closeOverlays() {
    document.getElementById('help-modal').hidden = true;
    document.getElementById('credits-drawer').hidden = true;
    document.getElementById('credits-btn').setAttribute('aria-expanded', 'false');
    document.getElementById('actor-card').hidden = true;
    document.getElementById('rotate-tip').hidden = true;
  }

  function bind() {
    var map = function () { return MapModule.get(); };

    // 区域快捷定位
    var select = document.getElementById('region-select');
    window.MARAUDER_DATA.regions.forEach(function (r) {
      var opt = document.createElement('option');
      opt.value = r.id;
      opt.textContent = r.name;
      select.appendChild(opt);
    });
    select.addEventListener('change', function () {
      var region = window.MARAUDER_DATA.regions.find(function (r) { return r.id === select.value; });
      if (region) MapModule.flyToRegion(region);
      select.value = '';
      select.blur();
    });

    // 人物开关与速度
    var btnActors = document.getElementById('btn-actors');
    btnActors.addEventListener('click', function () {
      var next = !ActorModule.isEnabled();
      ActorModule.setEnabled(next);
      btnActors.setAttribute('aria-pressed', String(next));
    });
    var btnSpeed = document.getElementById('btn-speed');
    btnSpeed.addEventListener('click', function () {
      speedIndex = (speedIndex + 1) % speeds.length;
      ActorModule.setSpeed(speeds[speedIndex]);
      btnSpeed.textContent = speeds[speedIndex] + '×';
    });

    // 缩放与复位
    document.getElementById('btn-zoom-in').addEventListener('click', function () { if (map()) map().zoomIn(0.5); });
    document.getElementById('btn-zoom-out').addEventListener('click', function () { if (map()) map().zoomOut(0.5); });
    document.getElementById('btn-reset').addEventListener('click', function () { MapModule.resetView(); });

    // 全屏、帮助、出处
    document.getElementById('btn-fullscreen').addEventListener('click', toggleFullscreen);
    document.getElementById('btn-help').addEventListener('click', function () { toggleHelp(); });
    document.getElementById('help-close').addEventListener('click', function () { toggleHelp(false); });
    document.getElementById('help-modal').addEventListener('click', function (e) {
      if (e.target === this) toggleHelp(false);
    });

    var creditsBtn = document.getElementById('credits-btn');
    var drawer = document.getElementById('credits-drawer');
    creditsBtn.addEventListener('click', function () {
      drawer.hidden = !drawer.hidden;
      creditsBtn.setAttribute('aria-expanded', String(!drawer.hidden));
    });

    document.addEventListener('fullscreenchange', function () {
      document.getElementById('btn-fullscreen').textContent = document.fullscreenElement ? '退出全屏' : '全屏';
      MapModule.invalidateSize();
    });

    // 键盘操作（地图打开时生效；输入控件内不劫持）
    document.addEventListener('keydown', function (e) {
      var tag = (e.target && e.target.tagName) || '';
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(tag)) return;

      if (e.key === 'Escape') { closeOverlays(); return; }
      if (!window.App || !App.isOpen()) return;

      var m = map();
      var pan = 90;
      switch (e.key) {
        case 'ArrowUp': if (m) m.panBy([0, -pan]); e.preventDefault(); break;
        case 'ArrowDown': if (m) m.panBy([0, pan]); e.preventDefault(); break;
        case 'ArrowLeft': if (m) m.panBy([-pan, 0]); e.preventDefault(); break;
        case 'ArrowRight': if (m) m.panBy([pan, 0]); e.preventDefault(); break;
        case '+': case '=': if (m) m.zoomIn(0.5); break;
        case '-': case '_': if (m) m.zoomOut(0.5); break;
        case '0': MapModule.resetView(); break;
        case 'f': case 'F': toggleFullscreen(); break;
        case 'm': case 'M': App.toggleMap(); break;
        case 'h': case 'H': toggleHelp(); break;
      }
    });
  }

  return { bind: bind, toast: toast, closeOverlays: closeOverlays };
})();
