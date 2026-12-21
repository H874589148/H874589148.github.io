# 普尔亚平板实施状态

最近更新：原生静态重构及旧工程归档后复验（替代原构建版状态）

本文件是后续开发和中断恢复的首要入口。项目为简体中文界面、非官方、非商业粉丝作品，无账号、后端或云同步。实施计划文件保持原样，未被修改。

## 1. 当前阶段

- 原生网页、数据加载、状态与地图引擎迁移完成；四页功能、搜索、备份及正式入口已切换。
- 旧工程归档后，Node 检查、权威数据一致性及 Chrome／Edge 文件、HTTP、移动子路径四组浏览器回归全部通过。
- 维护依赖隔离在 `scripts/`；旧 Vue／TypeScript 源码、构建配置、根依赖和重复产物已移出正式目录，保留可恢复归档。
- README、测试与实施记录已更新。未提交、推送或发布；批准的计划文件未修改。
- Firefox、Android Chrome／iPhone Safari 真机、系统全屏与方向锁定的人工验收待补充。

唯一正式入口为 `index.html`，无安装、编译或打包步骤。最小运行目录为 `index.html`、`css/`、`js/`、`data/`、`public/assets/`，可完整复制后断网双击。不是单个自包含 HTML，也不是离线 PWA。自动化模拟不能代表全部浏览器和真机已验收，中文对照不能冒称全部经过官方或真人复核。

## 2. 已完成模块

- 原生 HTML、CSS、经典 JavaScript 和 hash 路由；默认打开《王国之泪》。网页不含第三方库，包括本地副本。
- ZeldaMods 真实地图瓦片、本地 WebP 预览、原生世界坐标投影及 DOM 瓦片／Canvas 标记分层。
- TotK 空中／地面／地底；BotW 仅地面，其余层与龙之泪禁用并说明。
- Canvas 标记、低缩放聚合、真实图标、发现后降饱和及对勾、固定字号地名碰撞检测。
- 鼠标拖拽、指针中心滚轮缩放、点击放大、拖拽阈值、防误点击、键盘、触屏和移动底部抽屉。
- 全屏、横屏锁定尝试及不支持时的旋转引导；主要移动触控目标至少 44px。
- 神庙、呀哈哈、任务、龙之泪和 DLC 筛选；已发现／未发现筛选；隐藏全部标记。
- 鸟望台／希卡塔、洞窟、左纳乌装置制造机、古代研究所、村庄与驿站、商店、深穴七类独立显隐；默认关闭，使用 ZeldaMods 对象地图原始 SVG／PNG，并纳入区域分块、搜索、详情、本地设置和总开关。
- 呀哈哈单击切换、撤销、详情、任务清单、独立完成状态。
- 2000 世界单位网格索引用于 Canvas 绘制和视野统计；统计独立于筛选和聚合，地点与果实分开计数。
- 沿用 `zelda-pad:v1:state`、版本 1 和稳定 ID；两作视图、类别筛选、DLC、发现记录独立，发现状态筛选、隐藏全部、剧透和减少动画仍为共享设置。
- JSON 导入／导出、原生完整校验、2 MiB 限制、损坏备份保护、存储失败时内存保存及导出、分游戏重置。
- 原生全局搜索按名称精确、前缀、包含及近似匹配排序，支持中英名称、编号、区域、常见地点和任务；结果跳转地图、人物或图鉴。
- 人物摘要、剧透保护、关联任务；两作五类图鉴、分类筛选、详情和 280×280 本地 WebP 图片懒加载。
- 十项来源台账、权利说明、非官方声明和可点击原始链接；新增两作中英文本转储和项目翻译／层级图标参考。
- 地图首屏只读取地名、无坐标任务、区域清单及当前视野相交分块；图鉴仅在图鉴页或全局搜索时读取。

## 3. 实际数据计数

| 数据 | 《王国之泪》 | 《旷野之息》 |
| --- | ---: | ---: |
| 全部标记／任务记录 | 1669 | 1266 |
| 已映射记录 | 1416 | 1114 |
| 无坐标任务 | 253 | 152 |
| 呀哈哈地点 | 900 | 900 |
| 呀哈哈果实 | 1000 | 900 |
| 双人搬运地点 | 100 | 不适用 |
| 神庙 | 152 | 120 本体＋16 DLC |
| 龙之泪 | 12 | 无此系统 |
| 图鉴 | 509 | 385 本体＋4 DLC |
| 地理区域分块 | 47 | 30 |

TotK 任务分类为 23 主剧情、60 情节、139 迷你、31 神庙挑战。图鉴五类数量为 92 生物、110 怪物、126 材料、175 装备、6 宝物。

七类设施均来自 ZeldaMods 静态对象缓存，不推测坐标：

| 设施分类 | 《王国之泪》 | 《旷野之息》 |
| --- | ---: | ---: |
| 鸟望台／希卡塔 | 15 | 15 |
| 洞窟入口 | 197 | 不适用 |
| 左纳乌装置制造机 | 30（空中 25／地面 5） | 不适用 |
| 古代研究所 | 2 | 2 |
| 村庄与驿站 | 26（村庄 10／驿站 16） | 24（村庄 9／驿站 15） |
| 商店与服务设施 | 46 | 37 |
| 深穴 | 36 | 不适用 |
| 新增合计 | 352 | 78 |

洞窟不含 58 口水井；村庄与驿站不混入城堡、魔人像或其他据点；深穴只标记地面入口。BotW 不适用开关禁用并说明原因。

BotW 的四个普通模式 DLC 图鉴条目按 Zelda Wiki 名称表补充标识：One-Hit Obliterator、Monk Maz Koshia、Igneo Talus Titan、Molduking。原始 API 缓存未被改写。

## 4. 地图与数据加载边界

- 权威 JSON 保留在 `public/data/`。维护管线重新分块、校验后用 `export-runtime.mjs` 生成 `data/*.js`；运行与部署不执行管线，禁止手工维护两份不同数据。
- 运行资料共 89 个 JS 文件（含 catalog），使用 `ZeldaData.register(key, value)`、本地路径白名单及注册键校验；没有 ES modules 或本地 JSON `fetch()`。
- 首屏只加载当前作任务、地名、区域索引与视野附近分块；人物、图鉴、来源按需加载，全局搜索补齐当前游戏资料。不加载完整 `markers.json`。
- 分块以游戏、图层和分块联合标识缓存，避免同名分块跨游戏混用；最多六个并发脚本。快速切层忽略过期结果，超时或失败后可重试并显示具体资源路径。
- 投影沿用 `s = 2 ** (zoom - 6)`、`[(x + 6000) * s, (z + 5000) * s]`；存档中心为 `[z, x]`，缩放 2–10，瓦片 256px。
- catalog 扫描实际文件生成覆盖清单，仅请求存在的瓦片。基础 z2–4、TotK 中央局部 z5–7；缺高清时保留较低层瓦片或真实预览，不生成假细节或联网补图。
- Pointer Events 实现拖动、锚点缩放及双指捏合，requestAnimationFrame 合并绘制，离屏瓦片缓存有上限。
- 网页没有 CDN、远程字体、在线瓦片或 API 请求；来源／攻略仅主动打开时联网。不使用 Service Worker，不承诺线上首次访问后自动离线。

## 5. 素材与授权状态

实际来源共十项，完整记录见 `public/data/sources.json` 和应用“来源”页：

1. ZeldaMods TotK Object Map：三层瓦片、对象、地名、七类设施位置和图标。原仓库署名 Yoshi.noir 绘制 UI 图标，洞窟与深穴图标来自 Zelda Dungeon；不是任天堂官方提取素材。
2. ZeldaMods BotW Object Map：地面瓦片、对象、地名及四类设施位置，沿用对象地图图标。
3. Hyrule Compendium API：两作图鉴条目和图片；本地图片已转为 280×280 WebP quality 80。
4. Zelda Wiki：BotW 四个 DLC 图鉴条目的名称事实复核。
5. PowerPyx：TotK 任务名称和分类清单事实复核。
6. jwodder/botw-checklist：BotW 任务、神庙和 DLC 清单，CC0-1.0。
7. 项目编辑整理：人物中文原创摘要和界面说明。
8. sh0wer1ee/TotkText：TotK 1.2.1 中英游戏文本社区转储，固定提交 `1c66ac1a02edf2d73d10b0dc6f0f2de29da7b119`。
9. sh0wer1ee/BotwText：BotW 1.6.0 中英游戏文本社区转储，固定提交 `16173ecccb2d59b0379b5258e56dc2608b72a062`。
10. 项目中文对照及层级 SVG：社区字段自行翻译；按 Stamen 原游戏截图重绘云层、山峰、地底轮廓，非官方提取素材。

地图脚本已实际完成 3444 项瓦片下载／转换任务，并生成四层真实预览。代码许可与任天堂等权利方的游戏图像、文本权利分开记录；没有把 GPL 代码许可误套到游戏素材上。人物立绘未采用来源不明图片。

## 6. 已运行验证

以下结果均已在旧根依赖和构建工程移出后复跑，不依赖被归档的 `node_modules/`：

- `node --test js/tests/map-pages.test.js map/zelda/tests/native-core.test.cjs`：11 项全部通过，0 失败、0 跳过。
- `node map/zelda/scripts/validate-data.mjs`：ID、坐标、来源、设施、图鉴、中文和分块一致性通过。
- `node map/zelda/scripts/export-runtime.mjs --check`：89 个运行资料文件与权威输入／实际瓦片覆盖一致。
- `node map/zelda/tests/native-browser.cjs`：下列四组全部通过，无未捕获脚本错误、意外 HTTP 错误或自动外站请求。
- `node map/zelda/scripts/audit-storage.mjs`：最小运行目录 27.01 MiB；898 张 WebP 8.70 MiB、PNG 0 张；地图 13.71 MiB。Node 20.13.1 输出 JSON 模块实验性提示，审计正常完成。

| 浏览器组 | 条件 | 归档后结果 |
| --- | --- | --- |
| `chrome-file` | 已安装 Chrome、断网、独立复制到中文及空格路径 | 通过，776 次本地资源读取 |
| `edge-file` | 已安装 Edge、断网、同一独立运行目录 | 通过，775 次本地资源读取 |
| `chrome-http` | `/map/zelda/index.html`、1440×900 | 通过，1225 次本地资源读取 |
| `mobile-subpath` | `/test-repo/map/zelda/index.html`、390×844／844×390 | 通过，325 次本地资源读取 |

覆盖五点投影、旧存档兼容、分块并集、两作隔离、实际 Canvas 命中双果实呀哈哈与撤销、拖动防误触、键盘、设施和隐藏筛选、任务、搜索、图鉴分页、人物剧透与焦点恢复、来源、备份导入导出、损坏／超限保护、分游戏重置、深链刷新、前进后退及旧地址 query/hash 透传。

HTTP 专项验证资料失败重试、晚到切层请求、缺图回退／重试和存储限额后的内存备份。移动专项发送双指与抽屉触控事件，检查横屏导航和横向溢出。旧版地图桌面／移动截图与新版地图、人物、图鉴截图已目视核对；自动化文件加载不是人工双击或真机认证。

测试配置、截图和备份仅保存在工作区 `_tmp/zelda-accept/`，使用独立 profile，不读取个人浏览器资料。本轮未进行新的在线依赖安全审计，未验证全新环境 `npm ci`；隔离依赖来自原有安装，Playwright 和 sharp 已分别实际运行。

## 7. 已知限制与后续工作

1. 898 条图鉴名称与说明、1512 条地名、288 座神庙、405 条任务及解谜类型、区域、掉落物、人物关联任务已有中文对照；仍需人工语境复核。`reviewed` 在本次数据中表示来源文本匹配或既有编辑文字，不表示逐条真人游戏验收。`translated` 表示至少一个字段含自行翻译／补充，不冒充官方文本。
2. 任务名称和分类已核验，但接受地点没有逐条双源核验；任务只进入清单和搜索，不生成推测坐标。
3. 高倍瓦片覆盖范围仍受脚本配置限制；如继续下载，需记录新增素材范围并重新检查清晰度和许可。
4. Chrome、Edge 文件模式自动化已通过；Firefox、Android Chrome 真机、iPhone Safari，以及系统全屏、方向锁定和后台恢复的人工检查尚未完成。重点补验多指手势、安全区与浏览器存储策略。
5. 自动化移动项目使用 Chromium 设备模拟，不能替代 iOS 多指触控和系统方向行为验证。
6. 无账号、云同步、读取存档、用户路线分享和多语言属于既定非目标。

## 8. 维护、复验与恢复

打开或发布网页不运行命令。可选工具需要 Node.js 20.9+，依赖仅 `scripts/package.json` 中的 Playwright 1.66.0 和 sharp 0.35.6；安装方法见 README。锁文件由已使用版本的原锁文件依赖闭包生成，未下载新工具或浏览器。

从仓库根运行：

```text
node --test js/tests/map-pages.test.js map/zelda/tests/native-core.test.cjs
node map/zelda/scripts/validate-data.mjs
node map/zelda/scripts/export-runtime.mjs --check
node map/zelda/tests/native-browser.cjs
node map/zelda/scripts/audit-storage.mjs
```

仅资料更新时，在 `map/zelda` 运行 `npm run sync:data --prefix ./scripts`：重新分块 → 数据校验 → 写出运行 JS。`localize`、`fetch:data`、`fetch:localization`、`refresh:facilities` 和 `compress:compendium` 均接入同步步骤；`fetch:maps` 后刷新实际瓦片清单。只有明确更新上游资料才运行联网获取命令，Pages 发布不运行维护管线。

本机 Node 不在默认 PATH，验收使用 `C:\Program Files\Microsoft Visual Studio\2022\Community\MSBuild\Microsoft\VisualStudio\NodeJs\node.exe`（20.13.1）。Windows 的 TEMP／TMP、npm 缓存、浏览器 profile 与下载必须指向工作区 `_tmp/`，不得落到 C 盘。

可恢复归档（均在仓库根的 `_tmp/`，不是网页目录）：
- `zelda-original/`：迁移前基线，包括旧 README、源码与原成品，用于视觉和行为对照。
- `zelda-retired/`：验收后移出的 `src/`、根 package／锁文件、旧依赖、`.tools/`、Vite／Vitest／Playwright／TS 配置、旧 TS 测试及 `dist/assets/`、`dist/data/`。
- `zelda-accept/`：浏览器截图、独立运行目录、测试备份和独立 profile。
- `zelda-maintenance.cjs`：一次性依赖隔离及归档工具；归档目标已存在，不能重复执行 `--archive`。

本轮清理使用移动归档，没有永久删除文件；归档由 `_tmp/.gitignore` 排除，不会随普通 Git 提交发布。需要恢复旧工程时先复制到单独目录核对，不覆盖现有原生版和进度。保留这些目录用于恢复，后续不再需要时仅通过 Windows 回收站清理。

## 9. 关键文件

- 应用外壳、路由与状态：`index.html`、`js/app.js`、`css/style.css`
- 地图、筛选、任务与详情：`js/map.js`、`js/map-page.js`
- 坐标、统计、网格、搜索与备份校验：`js/core.js`
- 数据加载及覆盖清单：`js/data.js`、`data/catalog.js`
- 人物、图鉴、来源与对话框：`js/library.js`、`js/ui.js`
- 数据生成与校验：`scripts/fetch-data.mjs`、`scripts/build-location-markers.mjs`、`scripts/build-marker-chunks.mjs`、`scripts/validate-data.mjs`、`scripts/export-runtime.mjs`
- 图鉴压缩／空间审计／地图生成：`scripts/compress-compendium.mjs`、`scripts/audit-storage.mjs`、`scripts/fetch-maps.mjs`
- 权威数据台账：`public/data/manifest.json`、`public/data/sources.json`
- 维护依赖：`scripts/package.json`、`scripts/package-lock.json`
- 自动化：`tests/native-core.test.cjs`、`tests/native-browser.cjs`、`tests/static-server.cjs`、主站 `js/tests/map-pages.test.js`

恢复开发时先阅读本文件，再运行数据检查、Node 测试和浏览器回归；不再运行 Vite／Vue 构建。

## 10. 沿用的图标与中文对照

- 层级按钮已由 Unicode 字符换为 SVG：云层／双山峰／向下延伸的地底轮廓。参考：[Stamen 游戏地图评析及截图](https://stamen.com/cartographers-play-video-games-a-review-of-the-map-in-the-legend-of-zelda-tears-of-the-kingdom/)。保留中文按钮、禁用说明和触控尺寸，截图仅存在开发缓存，不随网站分发。
- 语料来自游戏 `CNzh` 和 `USen`，不是任天堂官方发布的网站；来源提交与文本 ID 可追溯。来源页和条目详情均说明权利及来源。
- 两作全部 898 条图鉴说明匹配到游戏中文；基础名称也使用游戏文本，其中 31 件武器额外补充“未腐蚀”区分词并标明为项目补充。
- 1498 条地名匹配游戏文本，14 条为自行翻译（12 处古代石碑及 2 处滑盾终点）；社区解谜类型和少量异常掉落／区域字段自行翻译。上游疑误保留原文并提示，不静默修造游戏事实。
- 英文名称保留；图鉴详情可展开英文说明，并逐字段查看来源。API 原说明另存 `originalDescriptionEn`，展示的 `descriptionEn` 与游戏中文对应。人物关联任务保留英文跳转键并增加中文显示。
- 不改变稳定 ID、坐标、果实权重、DLC 或本地进度 schema；未核验任务仍不生成坐标。分块校验增加字段级一致性，防止只更新完整清单而漏掉首屏分块。

## 11. 图鉴压缩与空间复核（已完成）

898 张图鉴图片已全部转换为 280×280 WebP quality 80，JSON 引用和未来 `fetch:data` 获取管线均使用 WebP。两张 BotW 250×250 原图采用等比例 `contain` 和透明画布，其余图片保持原尺寸；没有放大裁切主体。

| 图鉴内容 | 大小 |
| --- | ---: |
| 原 898 张 PNG | 97.19 MiB |
| 现 898 张 WebP | 8.70 MiB |
| 净节省 | 88.49 MiB（91.0%） |

上表为重构前已完成的图片压缩成果，不是本次重构新增节省量。历史记录中的旧 PNG 已走 Windows 回收站；本轮未重新编码、下载或删除地图／图鉴素材，898 张 WebP 和引用继续使用。

归档后只读审计按文件内容字节统计，单位 MiB，不等于 NTFS 分配簇空间；总量不含仓库根 `_tmp/` 的恢复副本：

| 项目 | 当前大小 | 说明 |
| --- | ---: | --- |
| 最小运行目录 | 27.01 | 不含维护依赖或权威 JSON 副本 |
| 项目合计 | 约 98.10 | 含可选维护依赖、缓存、权威资料与文档 |
| `scripts/` | 62.14 | 工具、依赖、语料与缓存，不参与网页运行 |
| `dist/index.html` | 745 字节 | 只作旧链接跳转，重复素材已归档 |
| `public/` | 31.32 | 原始本地素材与权威数据 |
| `public/assets/compendium/` | 8.70 | 898 张 WebP，剩余 PNG 为 0 |
| `public/assets/maps/` | 13.71 | 地图内容和清晰度未改动 |
| `data/` | 4.45 | 可直接运行的经典脚本资料 |
| `public/data/` | 8.87 | 权威中英数据、设施点位与区域分块 |
| `scripts/.cache/` | 11.12 | 可再获取的原始数据缓存 |

没有超过 100 MiB 的单文件。移动到 `_tmp/` 是目录清理而非释放磁盘空间，不将归档容量算作删除节省。

## 12. GitHub Pages 子路径适配

项目可直接发布现有静态文件。正式入口为 `/map/zelda/index.html`，世界选择页的入口及预览已更新；主站首页和维斯特洛未改。本轮只做本地验证，没有提交、推送或发布线上站点。

1. HTML／CSS／经典脚本均用相对资源地址；数据服务基于当前脚本 URL 解析本地资料及素材，支持含仓库前缀的子路径。
2. 保留 `#/`、`#/characters`、`#/compendium`、`#/sources` 与 `marker`、`search`、`character`、`entry` 参数、刷新和前进后退，不需要服务器 SPA fallback。
3. `dist/index.html` 相对跳转 `../index.html` 并保留 query/hash，忽略规则只放行该兼容入口。保留旧链接时需一起发布。
4. 同源 HTTP 路径变化仍使用同一 localStorage；`file://` 与线上不共享进度，文件移动／浏览器差异也可能影响存储，迁移前导出备份。
5. GitHub Pages 直接发布，不安装依赖、编译或转换资料。运行最小目录不包含 scripts、tests 或开发缓存；仓库根 `.nojekyll` 已存在。
6. 静态托管模拟通过不等于线上部署已验证。技术可托管不代表拥有全部素材分发授权，游戏地图、图片和文本仍需遵守权利方要求。
