/* 维斯特洛静态图卷：以完整适配为 100%，缩放与拖动共用边界约束。 */
(function () {
  'use strict';

  var MAPS = {
    parchment: {
      src: 'Westros300ppi.jpg',
      alt: '维斯特洛大陆中文羊皮卷地图'
    },
    color: {
      src: 'Map_of_westeros_CN.jpg',
      alt: '维斯特洛大陆中文彩绘地图'
    }
  };
  var ZOOM_STEP = 1.2;
  var MAX_FIT_ZOOM = 8;

  var viewport = document.getElementById('mapViewport');
  var image = document.getElementById('mapImage');
  var loading = document.getElementById('mapLoading');
  var errorBox = document.getElementById('mapError');
  var originalLink = document.getElementById('originalLink');
  var zoomValue = document.getElementById('zoomValue');
  var versionButtons = Array.prototype.slice.call(document.querySelectorAll('[data-map]'));
  if (!viewport || !image || !loading || !errorBox || !originalLink || !zoomValue) return;

  var activeMap = 'parchment';
  var fitScale = 1;
  var scale = 1;
  var offsetX = 0;
  var offsetY = 0;
  var dragging = null;
  var ready = false;

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function constrain() {
    if (!ready) return;
    var width = viewport.clientWidth;
    var height = viewport.clientHeight;
    var contentWidth = image.naturalWidth * scale;
    var contentHeight = image.naturalHeight * scale;
    offsetX = contentWidth <= width ? (width - contentWidth) / 2 : clamp(offsetX, width - contentWidth, 0);
    offsetY = contentHeight <= height ? (height - contentHeight) / 2 : clamp(offsetY, height - contentHeight, 0);
  }

  function render() {
    if (!ready) return;
    constrain();
    image.style.transform = 'translate(' + offsetX + 'px,' + offsetY + 'px) scale(' + scale + ')';
    zoomValue.value = Math.round(scale / fitScale * 100) + '%';
    zoomValue.textContent = zoomValue.value;
  }

  function fitMap() {
    if (!image.naturalWidth || !image.naturalHeight) return;
    fitScale = Math.min(viewport.clientWidth / image.naturalWidth, viewport.clientHeight / image.naturalHeight);
    scale = fitScale;
    ready = true;
    render();
  }

  function zoomAt(factor, centerX, centerY) {
    if (!ready) return;
    var nextScale = clamp(scale * factor, fitScale, fitScale * MAX_FIT_ZOOM);
    if (nextScale === scale) return;
    var x = centerX == null ? viewport.clientWidth / 2 : centerX;
    var y = centerY == null ? viewport.clientHeight / 2 : centerY;
    var ratio = nextScale / scale;
    offsetX = x - (x - offsetX) * ratio;
    offsetY = y - (y - offsetY) * ratio;
    scale = nextScale;
    render();
  }

  function setLoading(isLoading) {
    loading.hidden = !isLoading;
    viewport.setAttribute('aria-busy', isLoading ? 'true' : 'false');
  }

  function onImageLoad() {
    image.classList.remove('is-unavailable');
    errorBox.hidden = true;
    setLoading(false);
    fitMap();
  }

  function onImageError() {
    ready = false;
    setLoading(false);
    image.classList.add('is-unavailable');
    errorBox.hidden = false;
    zoomValue.value = '不可用';
    zoomValue.textContent = '不可用';
  }

  function loadMap(name, force) {
    if (!MAPS[name] || (name === activeMap && !force && image.src)) return;
    activeMap = name;
    ready = false;
    setLoading(true);
    errorBox.hidden = true;
    image.classList.remove('is-unavailable');
    image.alt = MAPS[name].alt;
    originalLink.href = MAPS[name].src;
    versionButtons.forEach(function (button) {
      var selected = button.getAttribute('data-map') === name;
      button.classList.toggle('is-active', selected);
      button.setAttribute('aria-pressed', selected ? 'true' : 'false');
    });
    if (force) image.src = '';
    image.src = MAPS[name].src;
    if (image.complete && image.naturalWidth) onImageLoad();
  }

  image.addEventListener('load', onImageLoad);
  image.addEventListener('error', onImageError);
  versionButtons.forEach(function (button) {
    button.addEventListener('click', function () { loadMap(button.getAttribute('data-map'), false); });
  });

  document.getElementById('zoomIn').addEventListener('click', function () { zoomAt(ZOOM_STEP); });
  document.getElementById('zoomOut').addEventListener('click', function () { zoomAt(1 / ZOOM_STEP); });
  document.getElementById('resetButton').addEventListener('click', fitMap);
  document.getElementById('retryButton').addEventListener('click', function () { loadMap(activeMap, true); });

  viewport.addEventListener('wheel', function (event) {
    if (!ready) return;
    event.preventDefault();
    var rect = viewport.getBoundingClientRect();
    zoomAt(event.deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP, event.clientX - rect.left, event.clientY - rect.top);
  }, { passive: false });

  viewport.addEventListener('pointerdown', function (event) {
    if (!ready || event.button !== 0 || event.isPrimary === false) return;
    event.preventDefault();
    dragging = { id: event.pointerId, x: event.clientX, y: event.clientY, offsetX: offsetX, offsetY: offsetY };
    viewport.classList.add('is-dragging');
    if (viewport.setPointerCapture) viewport.setPointerCapture(event.pointerId);
  });
  viewport.addEventListener('pointermove', function (event) {
    if (!dragging || dragging.id !== event.pointerId) return;
    offsetX = dragging.offsetX + event.clientX - dragging.x;
    offsetY = dragging.offsetY + event.clientY - dragging.y;
    render();
  });
  function stopDragging(event) {
    if (!dragging || dragging.id !== event.pointerId) return;
    dragging = null;
    viewport.classList.remove('is-dragging');
    if (viewport.hasPointerCapture && viewport.hasPointerCapture(event.pointerId)) viewport.releasePointerCapture(event.pointerId);
  }
  viewport.addEventListener('pointerup', stopDragging);
  viewport.addEventListener('pointercancel', stopDragging);

  viewport.addEventListener('keydown', function (event) {
    if (!ready) return;
    var distance = event.shiftKey ? 120 : 42;
    if (event.key === '+' || event.key === '=') { event.preventDefault(); zoomAt(ZOOM_STEP); }
    else if (event.key === '-' || event.key === '_') { event.preventDefault(); zoomAt(1 / ZOOM_STEP); }
    else if (event.key === '0') { event.preventDefault(); fitMap(); }
    else if (event.key.indexOf('Arrow') === 0) {
      event.preventDefault();
      if (event.key === 'ArrowLeft') offsetX += distance;
      if (event.key === 'ArrowRight') offsetX -= distance;
      if (event.key === 'ArrowUp') offsetY += distance;
      if (event.key === 'ArrowDown') offsetY -= distance;
      render();
    }
  });

  function handleResize() {
    if (!ready) return;
    var oldFit = fitScale;
    var oldWidth = viewport.clientWidth;
    var oldHeight = viewport.clientHeight;
    var centerX = (oldWidth / 2 - offsetX) / scale;
    var centerY = (oldHeight / 2 - offsetY) / scale;
    var nextFit = Math.min(oldWidth / image.naturalWidth, oldHeight / image.naturalHeight);
    fitScale = nextFit;
    scale = clamp(scale / oldFit * nextFit, nextFit, nextFit * MAX_FIT_ZOOM);
    offsetX = oldWidth / 2 - centerX * scale;
    offsetY = oldHeight / 2 - centerY * scale;
    render();
  }
  if (typeof ResizeObserver === 'function') new ResizeObserver(handleResize).observe(viewport);
  else window.addEventListener('resize', handleResize);

  if (image.complete && image.naturalWidth) onImageLoad();
  else setLoading(true);
})();
