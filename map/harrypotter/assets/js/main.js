// 主程序：编排仪式流、地图与人物模块
window.App = (function () {
  var state = 'idle'; // idle | opening | open | closing
  var actorsInited = false;

  function openMap() {
    if (state !== 'idle') return;
    state = 'opening';

    RitualModule.open(function () {
      var app = document.getElementById('map-app');
      app.hidden = false;

      var map = MapModule.init();
      if (!actorsInited) {
        ActorModule.init(map);
        actorsInited = true;
      }
      MapModule.invalidateSize();

      requestAnimationFrame(function () {
        document.getElementById('map').classList.add('revealed');
      });
      state = 'open';
    });
  }

  function closeMap() {
    if (state !== 'open') return;
    state = 'closing';

    UIModule.closeOverlays();
    var app = document.getElementById('map-app');
    app.classList.add('closing');
    document.getElementById('map').classList.remove('revealed');

    setTimeout(function () {
      app.hidden = true;
      app.classList.remove('closing');
      var ritual = document.getElementById('ritual');
      ritual.style.display = '';
      RitualModule.showClosed();
      state = 'idle';
    }, 1000);
  }

  function toggleMap() {
    if (state === 'open') closeMap();
    else if (state === 'idle') openMap();
  }

  // ?autopen=1：跳过仪式直接进入地图（便于分享链接与自动化测试）
  function openInstant() {
    document.getElementById('ritual').style.display = 'none';
    document.getElementById('map-app').hidden = false;
    var map = MapModule.init();
    if (!actorsInited) {
      ActorModule.init(map);
      actorsInited = true;
    }
    var mapEl = document.getElementById('map');
    mapEl.style.transition = 'none'; // 跳过仪式时直接清晰呈现
    mapEl.classList.add('revealed');
    state = 'open';

    // ?region=<id>：定位到指定区域（见 data.js regions）
    var mRegion = location.search.match(/[?&]region=([\w-]+)/);
    if (mRegion) {
      var region = window.MARAUDER_DATA.regions.find(function (r) { return r.id === mRegion[1]; });
      if (region) {
        // 分享链接直接定位，不播放飞行动画
        if (region.zoom === null || region.zoom === undefined) {
          MapModule.resetView();
        } else {
          MapModule.get().setView(
            MapModule.normalizedToLatLng(region.center[0], region.center[1]), region.zoom
          );
        }
      }
    }
  }

  function start() {
    document.getElementById('parchment').addEventListener('click', openMap);
    document.getElementById('btn-mischief').addEventListener('click', closeMap);
    UIModule.bind();
    if (/[?&]ritualtest=1/.test(location.search)) {
      openMap(); // 自动化测试：模拟点击羊皮纸走完整仪式
    } else if (/[?&]autopen=1/.test(location.search)) {
      openInstant();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }

  return {
    toggleMap: toggleMap,
    isOpen: function () { return state === 'open'; }
  };
})();
