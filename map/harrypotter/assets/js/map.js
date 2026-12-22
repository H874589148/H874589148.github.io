// 长卷地图模块：Leaflet + CRS.Simple + 本地瓦片金字塔
window.MapModule = (function () {
  var cfg = window.MAP_CONFIG;
  var map = null;
  var bounds = null;
  var homeZoom = null;

  function normalizedToLatLng(x, y) {
    // 归一化坐标（原点左上，y 向下）→ CRS.Simple 经纬度。
    // 图像放在 lat ∈ [-H, 0]：投影 y = -lat 为非负，瓦片 {y} 才能从 0 开始与切图脚本对齐。
    return L.latLng(-cfg.boundsHeight * y, cfg.boundsWidth * x);
  }

  function init() {
    if (map) return map;

    bounds = L.latLngBounds([[-cfg.boundsHeight, 0], [0, cfg.boundsWidth]]);

    map = L.map('map', {
      crs: L.CRS.Simple,
      zoomControl: false,
      attributionControl: true,
      keyboard: false,          // 键盘由 ui.js 统一处理
      zoomSnap: 0.5,
      zoomDelta: 0.5,
      wheelPxPerZoomLevel: 90,
      maxBounds: bounds.pad(0.4),
      maxBoundsViscosity: 0.9,
      inertia: true,
      tapHold: false,
      doubleClickZoom: true,
      minZoom: 0,
      maxZoom: cfg.maxNativeZoom
    });

    L.tileLayer(cfg.tileUrl, {
      minZoom: 0,
      maxZoom: cfg.maxNativeZoom,
      maxNativeZoom: cfg.maxNativeZoom,
      tileSize: cfg.tileSize,
      noWrap: true,
      bounds: bounds,
      keepBuffer: 4,
      updateWhenIdle: false,
      attribution: '底图扫描 <a href="https://www.deviantart.com/littlefallingstar/art/The-Marauders-Map-389921556" target="_blank" rel="noopener noreferrer">LittleFallingStar / DeviantArt</a>（仅限个人使用）'
    }).addTo(map);

    map.attributionControl.setPrefix('Leaflet');

    homeZoom = map.getBoundsZoom(bounds);
    map.setMinZoom(Math.max(0, homeZoom - 1.5));

    // 窄屏竖屏：整卷会显得过窄，初始聚焦主塔区域；复位仍可看整卷
    var narrowPortrait = window.innerWidth < 720 && window.innerHeight > window.innerWidth;
    if (narrowPortrait) {
      map.setView(normalizedToLatLng(0.16, 0.62), Math.min(cfg.maxNativeZoom, homeZoom + 2));
    } else {
      map.fitBounds(bounds);
    }

    // 远观整卷时隐藏名字标签，避免相互重叠（脚印仍可见）
    function syncFarView() {
      map.getContainer().classList.toggle('far-view', map.getZoom() < homeZoom + 0.5);
    }
    map.on('zoomend', syncFarView);
    syncFarView();

    return map;
  }

  function resetView() {
    if (map) map.flyToBounds(bounds, { duration: 0.8 });
  }

  function flyToRegion(region) {
    if (!map) return;
    if (region.zoom === null || region.zoom === undefined) {
      resetView();
      return;
    }
    map.flyTo(normalizedToLatLng(region.center[0], region.center[1]), region.zoom, { duration: 1.2 });
  }

  return {
    init: init,
    get: function () { return map; },
    getHomeZoom: function () { return homeZoom; },
    normalizedToLatLng: normalizedToLatLng,
    flyToRegion: flyToRegion,
    resetView: resetView,
    invalidateSize: function () { if (map) map.invalidateSize(); }
  };
})();
