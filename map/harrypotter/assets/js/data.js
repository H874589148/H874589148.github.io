// 活点地图演示数据（纯虚构，仅供娱乐）。
// 坐标均为相对整幅扫描图的归一化值：x、y ∈ [0,1]，原点在图像左上角，y 向下。
// 修改路径后刷新页面即可生效，无需重新切图。
window.MARAUDER_DATA = {
  // 区域快捷定位：center 为归一化坐标，zoom 为建议缩放级别
  regions: [
    { id: 'main-tower',   name: '主塔与环形回廊（左翼）',   center: [0.160, 0.620], zoom: 6 },
    { id: 'north-court',  name: '左翼北部庭院',             center: [0.200, 0.300], zoom: 6 },
    { id: 'lower-halls',  name: '中央折叠页 · 下层走廊',     center: [0.440, 0.450], zoom: 6 },
    { id: 'west-halls',   name: '中央折叠页 · 西侧走廊',     center: [0.540, 0.450], zoom: 6 },
    { id: 'east-towers',  name: '右翼 · 西侧塔楼',           center: [0.665, 0.420], zoom: 6 },
    { id: 'great-halls',  name: '右翼 · 东侧大厅群',         center: [0.860, 0.450], zoom: 6 },
    { id: 'whole',        name: '整幅长卷一览',             center: [0.500, 0.500], zoom: null }
  ],

  // 人物：path 为途经点数组；loop: 'cycle' 环形循环 | 'pingpong' 往返
  // speed 为原图像素 / 秒；dwell 为途经点停留秒数
  characters: [
    {
      id: 'harry', name: '哈利·波特', nameEn: 'Harry Potter',
      title: '格兰芬多 · 三年级',
      speed: 85, loop: 'cycle', dwell: 0,
      path: (function () {
        // 绕主塔环形回廊一圈（十二边形近似圆）
        var cx = 0.160, cy = 0.637;
        var rx = 800 / 29764, ry = 800 / 7016;
        var pts = [];
        for (var i = 0; i < 12; i++) {
          var a = i / 12 * Math.PI * 2;
          pts.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
        }
        return pts;
      })()
    },
    {
      id: 'hermione', name: '赫敏·格兰杰', nameEn: 'Hermione Granger',
      title: '格兰芬多 · 三年级',
      speed: 95, loop: 'pingpong', dwell: 2,
      path: [[0.405, 0.400], [0.470, 0.400]]
    },
    {
      id: 'ron', name: '罗恩·韦斯莱', nameEn: 'Ron Weasley',
      title: '格兰芬多 · 三年级',
      speed: 80, loop: 'cycle', dwell: 1.5,
      path: [[0.780, 0.300], [0.880, 0.300], [0.880, 0.650], [0.780, 0.650]]
    },
    {
      id: 'dumbledore', name: '阿不思·邓布利多', nameEn: 'Albus Dumbledore',
      title: '霍格沃茨校长',
      speed: 70, loop: 'pingpong', dwell: 3,
      path: [[0.170, 0.200], [0.230, 0.320], [0.190, 0.450]]
    },
    {
      id: 'snape', name: '西弗勒斯·斯内普', nameEn: 'Severus Snape',
      title: '斯莱特林院长 · 魔药课教授',
      speed: 90, loop: 'pingpong', dwell: 2.5,
      path: [[0.500, 0.550], [0.570, 0.660]]
    },
    {
      id: 'filch', name: '阿格斯·费尔奇', nameEn: 'Argus Filch',
      title: '霍格沃茨管理员',
      speed: 75, loop: 'pingpong', dwell: 2,
      path: [[0.630, 0.300], [0.700, 0.550]]
    },
    {
      id: 'norris', name: '洛丽丝夫人', nameEn: 'Mrs Norris',
      title: '管理员的猫',
      speed: 60, loop: 'cycle', dwell: 1,
      path: (function () {
        var cx = 0.665, cy = 0.420;
        var rx = 300 / 29764, ry = 300 / 7016;
        var pts = [];
        for (var i = 0; i < 8; i++) {
          var a = i / 8 * Math.PI * 2;
          pts.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
        }
        return pts;
      })()
    }
  ]
};
