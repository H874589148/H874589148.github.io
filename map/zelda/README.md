# 海拉鲁调查终端 · 普尔亚平板互动地图

以普尔亚平板为视觉灵感的简体中文静态网页，包含《王国之泪》《旷野之息》的真实地图、收集点、任务、人物与海拉鲁图鉴。本地保存发现进度，无账号、后端、云同步或游戏存档读取。

> 非官方、非商业粉丝作品，与任天堂无隶属关系，未经任天堂背书。游戏图像、文本、角色及设定归原权利方；社区代码许可证不等于游戏素材授权。

## 打开与发布：不需要安装或构建

唯一正式入口是本目录的 **`index.html`**。

- 本地：复制完整运行目录，解压后用现代 Chrome 或 Edge 双击 `index.html`，无需网络、Node.js 或本地服务器。不必修改浏览器安全设置。
- GitHub Pages：直接发布仓库中的静态文件，访问 `/map/zelda/index.html`；仓库前缀子路径也适用。不执行 npm 安装、编译、打包或数据转换。仓库根 `.nojekyll` 已存在。
- 旧 `/map/zelda/dist/index.html` 仅作兼容跳转，保留查询串与 hash；它不再是构建产物。
- 日常修改 `index.html`、`css/`、`js/` 后直接刷新。运行时没有 Vue、Leaflet 等第三方库，包括本地副本；不请求 CDN、远程字体、在线瓦片或 API。
- 来源和攻略外链仅在主动打开时联网。线上页面不是 PWA，没有 Service Worker，不承诺首次访问后自动离线缓存。

最小运行目录（不是单个自包含 HTML）：

```text
zelda/
├─ index.html
├─ css/style.css
├─ js/                         # 原生经典脚本
├─ data/                       # 随仓库保存的运行资料及瓦片清单
└─ public/assets/              # 地图、图标、UI、898 张图鉴图片
```

保留旧链接时额外复制 `dist/index.html`。独立复制不包含世界选择页；“返回世界选择”只在完整站点目录中有效。`scripts/`、`tests/`、`public/data/` 和开发文档均不参与网页运行。

## 保留的功能

- TotK 空中／地面／地底；BotW 地面。真实底图与本地瓦片、Canvas 标记、聚合、地名避让、视野地名列表。
- 拖拽、滚轮指针定点缩放、双指捏合、空白点击放大；避免拖动／捏合误触点位。
- 神庙、呀哈哈、四类任务、龙之泪；七类设施独立筛选；DLC、发现状态、隐藏全部。
- 无可靠坐标的任务仅在清单中显示，不造地图位置。呀哈哈点击切换发现状态，可撤销及查看详情。
- 视野统计独立于筛选和聚合：双人搬运按一处、两颗果实计算。
- 全局中文、英文、编号、区域与常见地点搜索；名称精确、前缀、包含、近似匹配依次排序。
- 人物剧透保护、关联任务；五类图鉴每批 60 条、图片懒加载、英文对照、翻译依据；十项来源台账。
- JSON 备份、分游戏重置、自动保存；原生对话框焦点隔离、移动抽屉、减少动画、全屏与横屏引导。

快捷键：`WASD`／方向键平移，`+`／`-` 缩放，`1`／`2`／`3` 切层，`/` 搜索，`M` 地图，`F` 全屏，`?` 帮助，`Esc` 关闭面板。在输入框、对话框中不触发地图快捷键。

## 进度与旧备份

继续使用 `zelda-pad:v1:state`、`schemaVersion: 1` 和原有稳定 ID。两作的视图、类别筛选、DLC、发现记录独立；发现状态筛选、隐藏全部、剧透保护和减少动态效果保持旧协议的共享设置。

- 同一协议、域名和端口下，从 `dist/` 改到当前路径可沿用旧进度。
- `file://` 与线上不共享存储；文件移动、换浏览器、隐私模式、清理网站数据也可能看不到旧记录。迁移前先导出，迁移后再导入。
- 导入最大 2 MiB，先完整校验再替换。格式／版本损坏或超限不会覆盖当前记录。
- 存储不可用时提示“仅在当前页面有效”，仍可导出内存中的进度。
- 不会读取游戏存档，也没有跨设备自动同步。

## 原生实现与文件职责

| 文件 | 职责 |
| --- | --- |
| `js/core.js` | 坐标投影、2000 世界单位网格索引、视野统计、近似搜索、原生存档校验 |
| `js/data.js` | 本地经典脚本白名单、注册键检查、按游戏隔离缓存、失败重试 |
| `js/map.js` | DOM 瓦片、Canvas 点位、Pointer Events、缩放和手势 |
| `js/map-page.js` | 筛选、任务、详情、地名和状态栏 |
| `js/library.js` | 人物、图鉴、来源、全局搜索 |
| `js/ui.js` | HTML 转义、外链协议白名单、原生 dialog |
| `js/app.js` | hash 路由、状态、自动保存、备份、全局操作 |
| `css/style.css` | 普尔亚平板视觉、响应式、触控目标和减少动态效果 |
| `data/catalog.js` | 运行资料路径与实际存在的瓦片覆盖清单 |
| `scripts/` | 可选资料维护；独立 package.json 和锁文件 |
| `tests/` | Node 原生单测、浏览器回归、可选静态验收服务 |

路由保留 `#/`、`#/characters`、`#/compendium`、`#/sources`；支持 `marker`、`search`、`character`、`entry` 参数及刷新、前进后退。hash 无需服务器 SPA fallback。

坐标和存档中心沿用旧约定：`s = 2 ** (zoom - 6)`，世界像素为 `[(x + 6000) * s, (z + 5000) * s]`，中心存为 `[z, x]`。显示缩放 2–10，瓦片 256px。底图先显示真实预览，再叠加可见且存在的本地瓦片；缺高清时保留较低层瓦片或预览，不联网补图。离屏瓦片有缓存上限，绘制由 requestAnimationFrame 合并。

首屏仅加载当前游戏任务、地名、区域索引和视野附近分块。图鉴、人物、来源按需加载，全局搜索再补齐当前游戏数据。运行数据形如 `ZeldaData.register('totk/regions/surface/2-2', [...])`；不使用 ES modules 或 `fetch()` 读取本地 JSON，从而兼容普通 `file://` 安全限制。过期切层请求不会覆盖当前地图。

## 数据规模与边界

| 数据 | 王国之泪 | 旷野之息 |
| --- | ---: | ---: |
| 全部标记／任务 | 1669 | 1266 |
| 有坐标记录 | 1416 | 1114 |
| 无坐标任务 | 253 | 152 |
| 呀哈哈地点／果实 | 900／1000 | 900／900 |
| 神庙 | 152 | 120 本体＋16 DLC |
| 龙之泪 | 12 | 不适用 |
| 图鉴 | 509 | 385 本体＋4 DLC |
| 区域分块 | 47 | 30 |
| 鸟望台／希卡塔 | 15 | 15 |
| 洞窟入口 | 197 | 不适用 |
| 装置制造机 | 30 | 不适用 |
| 古代研究所 | 2 | 2 |
| 村庄与驿站 | 26 | 24 |
| 商店与服务设施 | 46 | 37 |
| 深穴 | 36 | 不适用 |

TotK 任务为 23 主剧情、60 情节、139 迷你、31 神庙挑战；图鉴为 92 生物、110 怪物、126 材料、175 装备、6 宝物。洞窟不含水井，深穴仅标地面入口。设施默认关闭。

图鉴保持原有 898 张 280×280 WebP，未重新压缩地图。基础瓦片为 z2–4，TotK 中央区域有 z5–7 局部覆盖；继续放大不会凭空增加道路细节。

## 可选资料维护

仅资料维护／自动化测试需要 Node.js（20.9+；建议当前受支持的 LTS）。网页打开和发布不需要它。维护依赖仅为 `sharp` 与 `playwright`，隔离在 `scripts/`；浏览器回归使用本机 Chrome／Edge，不下载浏览器。

以下命令在 `map/zelda` 执行。Windows 的临时数据必须留在工作区：

```powershell
New-Item -ItemType Directory -Force ../../_tmp/zelda-tools | Out-Null
$env:TEMP = $env:TMP = (Resolve-Path ../../_tmp/zelda-tools).Path
$env:npm_config_cache = "$env:TEMP/npm-cache"
$env:PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD = '1'
npm ci --prefix ./scripts
```

安装是可选工具准备，不是发布步骤。编辑 HTML/CSS/JS 不运行资料命令。

| 命令（`npm run <命令> --prefix ./scripts`） | 用途 |
| --- | --- |
| `sync:data` | 权威 JSON 重新分块、校验并写出运行 JS |
| `check:data` | 只读校验权威 JSON 和运行 JS／瓦片清单一致性 |
| `fetch:data` | 联网更新源数据／图片，应用本地化，再同步运行资料 |
| `fetch:localization` | 联网更新文本语料，应用并同步 |
| `localize` | 应用已保存的本地化资料，再同步 |
| `refresh:facilities` | 从维护缓存重建设施，再应用本地化、同步 |
| `fetch:maps` | 联网获取地图，再刷新实际瓦片覆盖清单 |
| `compress:compendium` | 图鉴图片维护，再同步；不参与日常运行 |
| `audit:storage` | 只读素材体积审计 |
| `test` | 原生单测与资料一致性检查 |
| `test:browser` | Chrome／Edge 文件与 HTTP／移动子路径回归 |
| `serve` | 可选 HTTP 验收服务，默认 127.0.0.1:8867 |

权威数据为 `public/data/` 与 `scripts/` 内的资料生成／本地化逻辑，**禁止手工维护两份不同的数据**：

```text
上游资料／本地化语料 → public/data/*.json
→ build-marker-chunks.mjs → 分块、任务、区域索引
→ validate-data.mjs → export-runtime.mjs → data/*.js
```

更新资料时将权威输入、运行 JS、清单及相关素材一起保存。`export-runtime.mjs --check` 可发现不同步；不需要联网或第三方包。不要在 Pages 工作流中运行上述管线。维护缓存 `scripts/.cache/` 和依赖不发布；不要手工永久删除旧素材，Windows 清理必须走回收站。

## 测试

从仓库根运行无需安装依赖的校验：

```text
node --test js/tests/map-pages.test.js map/zelda/tests/native-core.test.cjs
node map/zelda/scripts/validate-data.mjs
node map/zelda/scripts/export-runtime.mjs --check
```

浏览器回归为 `node map/zelda/tests/native-browser.cjs`，依赖前述可选 Playwright。可用 `ZELDA_CHROME`／`ZELDA_EDGE` 指定浏览器路径，`ZELDA_CASE` 选择 `chrome-file`、`edge-file`、`chrome-http` 或 `mobile-subpath`。测试会复制独立运行目录，用离线文件模式验证；截图、备份和独立浏览器配置写入工作区 `_tmp/zelda-accept/`，不读取个人浏览器配置。

四组测试覆盖桌面 1440×900、移动 390×844／横屏，真实点位点击与撤销、任务、搜索、图鉴、剧透、深链接、旧入口、备份及自动外站请求检查；HTTP 专项模拟缺失资源、晚到请求和存储限额；移动专项发送双指与抽屉触控事件。自动化设备模拟不等于真机验收，实际记录见 [IMPLEMENTATION_STATUS.md](./IMPLEMENTATION_STATUS.md)。

## 来源与权利说明

完整权威台账在 `public/data/sources.json`，运行副本由工具生成，网页“来源”页按需读取：

| 来源 | 用途与权利边界 |
| --- | --- |
| [ZeldaMods TotK Object Map](https://github.com/zeldamods/objmap-totk) | 三层瓦片、对象、地名、设施；代码 GPL-3.0，游戏素材权利另计 |
| [ZeldaMods BotW Object Map](https://github.com/zeldamods/objmap) | 地面瓦片、对象、设施；代码许可不涵盖游戏素材 |
| [Hyrule Compendium API](https://github.com/gadhagod/Hyrule-Compendium-API) | 898 条图鉴与图片；API 代码 MIT，游戏图片和原文归原权利方 |
| [Zelda Wiki 图鉴](https://zeldawiki.wiki/wiki/Hyrule_Compendium_Items_in_Breath_of_the_Wild) | 四项 DLC 名称事实核验，不复制图片 |
| [PowerPyx](https://www.powerpyx.com/zelda-tears-of-the-kingdom-walkthrough-all-quests/) | TotK 任务分类／名称，不复制攻略正文 |
| [jwodder/botw-checklist](https://github.com/jwodder/botw-checklist) | BotW 清单事实，CC0-1.0 |
| 项目编辑／[Zelda Wiki](https://www.zeldawiki.wiki/) | 人物原创中文摘要，不使用来源不明立绘；角色权利另计 |
| [TotkText](https://github.com/sh0wer1ee/TotkText) | TotK 1.2.1 中英社区转储，固定提交 `1c66ac1a02edf2d73d10b0dc6f0f2de29da7b119` |
| [BotwText](https://github.com/sh0wer1ee/BotwText) | BotW 1.6.0 中英社区转储，固定提交 `16173ecccb2d59b0379b5258e56dc2608b72a062` |
| 项目翻译／[Stamen](https://stamen.com/cartographers-play-video-games-a-review-of-the-map-in-the-legend-of-zelda-tears-of-the-kingdom/) | 自行翻译与层级 SVG 重绘；参考截图不分发 |

对象地图图标原署名 Yoshi.noir；洞窟与深穴图标来自 Zelda Dungeon，不是任天堂官方提取素材。没有为所有第三方素材声明统一开源许可；公开再分发前由部署者确认权利与适用法律。

中文字段标记 `game-text`（社区转储游戏文本）、`project-translation`（自行翻译／待复核）和 `project`（原创编辑）。`reviewed` 表示文本匹配或既有编辑，不代表全部已经真人语境验收。

## 故障与限制

- 资料读取失败：核对完整的 `data/` 及 `public/assets/`；按错误中给出的路径补齐，然后点“重新读取”。不要只复制 HTML，也不要在压缩包预览中直接打开。
- 图鉴缺图：补齐对应 WebP。地图高清未覆盖：正常回退低层或预览，不需要联网。
- 更新后仍为旧内容：刷新浏览器缓存。文件没有内容哈希，发布时保持 HTML、JS、CSS、运行数据版本一致；不配置混用版本的离线缓存。
- hash 页面刷新 404：检查实际入口路径；hash 本身不会发给服务器。
- 本地存储受浏览器限制，请定期备份。全屏与方向锁定可能被系统拒绝，页面会说明并保留当前布局。
- Firefox、Android／iOS 真机、系统方向和真实全屏的人工验收仍需补充，不能以 Chromium 模拟替代。
