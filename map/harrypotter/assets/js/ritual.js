// 开图 / 关图仪式：咒语逐字显现，羊皮纸与地图的过渡动画
window.RitualModule = (function () {
  var OPEN_TEXT = 'I solemnly swear that I am up to no good.';
  var CLOSE_TEXT = 'Mischief managed.';
  var busy = false;

  function typeText(el, text, speed) {
    el.textContent = '';
    return new Promise(function (resolve) {
      var i = 0;
      var timer = setInterval(function () {
        i++;
        el.textContent = text.slice(0, i);
        if (i >= text.length) {
          clearInterval(timer);
          resolve();
        }
      }, speed);
    });
  }

  function els() {
    return {
      ritual: document.getElementById('ritual'),
      parchment: document.getElementById('parchment'),
      incantation: document.getElementById('incantation'),
      sub: document.getElementById('ritual-sub')
    };
  }

  // 开图：念咒 → 羊皮纸发亮 → 通知主程序显现地图
  function open(onReveal) {
    if (busy) return;
    busy = true;
    var e = els();
    e.parchment.disabled = true;
    e.sub.textContent = '……';

    typeText(e.incantation, OPEN_TEXT, 55).then(function () {
      e.parchment.classList.add('revealed');
      setTimeout(function () {
        onReveal();
        e.ritual.classList.add('fading');
        setTimeout(function () {
          e.ritual.style.display = 'none';
          e.ritual.classList.remove('fading');
          e.parchment.classList.remove('revealed');
          e.parchment.disabled = false;
          e.incantation.textContent = '';
          e.sub.textContent = '用魔杖（鼠标 / 手指）轻点羊皮纸';
          busy = false;
        }, 1400);
      }, 900);
    });
  }

  // 关图：回到羊皮纸，显示「恶作剧完毕」后归于空白
  function showClosed() {
    var e = els();
    e.sub.textContent = '地图上的痕迹已清空';
    typeText(e.incantation, CLOSE_TEXT, 70).then(function () {
      setTimeout(function () {
        e.incantation.textContent = '';
        e.sub.textContent = '用魔杖（鼠标 / 手指）轻点羊皮纸';
      }, 2400);
    });
  }

  return {
    open: open,
    showClosed: showClosed,
    isBusy: function () { return busy; }
  };
})();
