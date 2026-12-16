# 普尔亚平板实施状态

最近更新：2026-12-16

本文件是后续开发和中断恢复的首要入口。项目为简体中文界面、非官方、非商业粉丝作品，无账号、后端或云同步。实施计划文件保持原样，未被修改。

## 1. 当前阶段

- A：真实地图素材、坐标管线和垂直样例，已完成。
- B：普尔亚平板外壳、三层地图及桌面／移动操作，已完成。
- C：《王国之泪》点位、筛选、统计和进度保存，已完成。
- D：《旷野之息》地图、点位和 DLC 独立切换，已完成。
- E：人物、两作五类图鉴和全局搜索，已完成；中文对照已覆盖，游戏文本与自行翻译逐字段区分，自译使用 `translated` 标识。
- F：署名、自动化测试、性能优化和断点文档已完成；Firefox、Edge、Android 真机及 iPhone Safari 人工验收仍待执行，因此本阶段保留为进行中。

当前可构建、可运行。不得把“Chromium 自动化通过”写成“全部浏览器和真机已验收”，也不得把待复核英文资料写成“完整官方中文图鉴”。

## 2. 已完成模块

- Vite、Vue 3、TypeScript、Pinia、Vue Router 静态 SPA；默认打开《王国之泪》。
- ZeldaMods 真实地图瓦片、本地 WebP 预览、Leaflet `CRS.Simple` 世界坐标投影。
- TotK 空中／地面／地底；BotW 仅地面，其余层与龙之泪禁用并说明。
- Canvas 标记、低缩放聚合、真实图标、发现后降饱和及对勾、固定字号地名碰撞检测。
- 鼠标拖拽、指针中心滚轮缩放、点击放大、拖拽阈值、防误点击、键盘、触屏和移动底部抽屉。
- 全屏、横屏锁定尝试及不支持时的旋转引导；主要移动触控目标至少 44px。
- 神庙、呀哈哈、任务、龙之泪和 DLC 筛选；已发现／未发现筛选；隐藏全部标记。
- 鸟望台／希卡塔、洞窟、左纳乌装置制造机、古代研究所、村庄与驿站、商店、深穴七类独立显隐；默认关闭，使用 ZeldaMods 对象地图原始 SVG／PNG，并纳入区域分块、搜索、详情、本地设置和总开关。
- 呀哈哈单击切换、撤销、详情、任务清单、独立完成状态。
- RBush 同时用于 Canvas 视野绘制和状态栏视野统计；地点与果实分开计数。
- 两作独立视图、筛选、DLC、剧透、减少动态效果和发现状态持久化。
- JSON 导入／导出、schema 校验、损坏数据回退、存储失败提示和分游戏重置。
- Fuse.js 当前游戏全局搜索，支持名称、编号、区域和任务；结果可跳转地图、人物或图鉴。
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

- 分块网格为 2000×2000 世界单位，按游戏和层级保存于 `public/data/{game}/regions/`。
- `quests.json` 保存无坐标任务，`marker-regions.json` 保存分块范围、计数和 URL。
- 首屏不会请求完整 `markers.json` 或 `compendium.json`；全局搜索会显式加载当前游戏其余点位分块。
- 视野扩展时只请求尚未加载的相交分块；服务层 Promise 缓存避免重复请求，失败后允许重试。
- 完整 `markers.json` 保留为校验和重新分块的权威输入，不代表首屏会下载它。
- 高倍瓦片未覆盖区域保留真实低清预览，不生成假瓦片，也不宣称继续放大能增加原生道路细节。
- 本项目不是离线 PWA；资源请求失败会显示明确错误和重试入口。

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

最近一轮结果：

- `npm run build`：通过，包括重新分块、数据校验、`vue-tsc --noEmit` 和 Vite 生产构建；168 个模块完成转换。最终构建在旧 PNG 回收后执行，`dist` 不再携带 PNG 副本。
- `npm test`：4 个测试文件、17 项 Vitest 全部通过；新增七类设施数量、中文、图标、分层及旧备份筛选兼容回归。
- `npm run test:e2e`：发现 22 项，18 项通过，4 项按平台条件跳过，0 失败；新增设施用例另在桌面／手机项目连续重复 3 轮通过。
- `npm run audit:storage`：898 张 WebP 共 8.70 MiB，剩余 PNG 为 0；地图目录保持 13.71 MiB。
- 上一轮 `npm audit --audit-level=low`：0 个已知漏洞；本轮没有新增或升级依赖。
- 桌面 Chromium 视口：1440×900；移动 Chromium 模拟视口：390×844，启用 touch／mobile。已检查设施筛选、手机抽屉及图鉴详情截图。
- 自动化覆盖真实瓦片、层级、DLC、七类设施独立显隐与刷新恢复、拖拽、键盘、呀哈哈持久化、WebP 图鉴图片、人物、来源、移动触控目标、区域分块、断网重试及备份导入导出。
- 四项跳过为平台专用用例：桌面跳过移动导航，移动跳过鼠标拖拽、精确 Canvas 命中和实体键盘测试，不是页面失败。

构建仅出现 Zod 第三方注释位置的 Rollup 提示，不影响构建成功。`vue-tsc` 已改为无输出模式，源码和测试目录没有遗留 `.js` 副本。

## 7. 已知限制与后续工作

1. 898 条图鉴名称与说明、1512 条地名、288 座神庙、405 条任务及解谜类型、区域、掉落物、人物关联任务已有中文对照；仍需人工语境复核。`reviewed` 在本次数据中表示来源文本匹配或既有编辑文字，不表示逐条真人游戏验收。`translated` 表示至少一个字段含自行翻译／补充，不冒充官方文本。
2. 任务名称和分类已核验，但接受地点没有逐条双源核验；任务只进入清单和搜索，不生成推测坐标。
3. 高倍瓦片覆盖范围仍受脚本配置限制；如继续下载，需记录新增素材范围并重新检查清晰度和许可。
4. 尚未完成 Firefox、Edge、Android Chrome 真机和 iPhone Safari 人工检查。重点检查双指缩放、后台恢复、横屏锁定限制、Fullscreen API、安全区和存储异常。
5. 自动化移动项目使用 Chromium 设备模拟，不能替代 iOS 多指触控和系统方向行为验证。
6. 无账号、云同步、读取存档、用户路线分享和多语言属于既定非目标。

## 8. 恢复命令

项目自带 Node.js 时，在 PowerShell 的项目根目录执行：

```powershell
$env:PATH = "$PWD\.tools\node\node-v22.16.0-win-x64;$env:PATH"
npm.cmd run dev
```

常用验证：

```powershell
npm.cmd run build:chunks
npm.cmd run validate:data
npm.cmd test
npm.cmd run test:e2e
npm.cmd run build
npm.cmd run audit:storage
npm.cmd audit --audit-level=low
```

首次在新环境运行端到端测试前执行 `npx playwright install chromium`。只有需要重新获取数据或地图时才运行以下长任务：

```powershell
npm.cmd run fetch:data
npm.cmd run fetch:maps
```

`fetch:data` 会重新生成完整数据、应用已有中英文本并自动重新分块；`fetch:maps` 会访问公开素材源并转换大量瓦片。原始缓存位于被忽略的 `scripts/.cache/`。

`npm run localize` 使用仓库内 `scripts/localization-text.json` 离线重新生成中文对照和分块；`npm run fetch:localization` 才访问文本源更新语料。`npm run compress:compendium` 将仍为 PNG 的图鉴原图转换为 280×280 WebP quality 80，并逐条验证引用；当前无 PNG 时只核验现有 WebP，脚本本身不删除文件。`npm run audit:storage` 只读统计目录，仅在仍有 PNG 时进行内存编码对比。

## 9. 关键文件

- 应用外壳：`src/App.vue`、`src/router.ts`、`src/styles.css`
- 地图核心：`src/features/map/MapView.vue`、`src/features/map/coordinates.ts`
- 标记与统计：`src/features/markers/MarkerCanvas.ts`、`src/features/markers/statistics.ts`
- 数据加载：`src/services/data.ts`、`src/stores/data.ts`
- 本地进度：`src/services/storage.ts`、`src/stores/progress.ts`、`src/components/ProgressManager.vue`
- 数据生成：`scripts/fetch-data.mjs`、`scripts/build-location-markers.mjs`、`scripts/build-marker-chunks.mjs`、`scripts/validate-data.mjs`
- 图鉴压缩与审计：`scripts/compress-compendium.mjs`、`scripts/audit-storage.mjs`
- 地图生成：`scripts/fetch-maps.mjs`
- 数据台账：`public/data/manifest.json`、`public/data/sources.json`
- 自动化：`tests/`、`playwright.config.ts`、`vitest.config.ts`

恢复时先阅读本文件，再运行数据校验、单元测试和生产构建；不要依赖对话记忆推断完成状态。

## 10. 本轮图标与中文对照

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

构建和浏览器回归通过后，旧 PNG 已移入 Windows 回收站，可恢复；`public/assets/compendium/` 剩余 PNG 为 0。随后已重新构建 `dist`，因此源目录和发布目录都不再携带双份图鉴。桌面与手机图鉴详情截图已抽查，图片自然宽度为 280，实际请求后缀为 `.webp`。

2026-12-16 最终只读审计按文件内容字节统计，单位 MiB，不等于 NTFS 分配簇空间：

| 项目 | 当前大小 | 说明 |
| --- | ---: | --- |
| 项目合计 | 360.34 | 含开发工具、依赖与 README；临时测试输出已回收 |
| `node_modules/` | 154.57 | 开发依赖，不应发布 |
| `.tools/` | 127.69 | 便携 Node 工具链 |
| `dist/` | 31.81 | 最终发布成品；压缩前记录为 119.41 MiB |
| `public/` | 31.32 | 静态素材与数据；压缩前记录为 118.93 MiB |
| `public/assets/compendium/` | 8.70 | 898 张 WebP，剩余 PNG 为 0 |
| `public/assets/maps/` | 13.71 | 地图内容和清晰度未改动 |
| `public/data/` | 8.87 | 中英数据、设施点位与区域分块 |
| `scripts/.cache/` | 11.12 | 可再获取的原始数据缓存 |

仅 `public/` 与 `dist/` 两份素材副本较压缩前记录合计减少约 175.21 MiB；新增设施数据与文档另计，不把项目总大小变化混作单一图片压缩率。没有超过 100 MiB 的单文件。

## 12. GitHub Pages 子路径适配

项目无后端／账号，构建产物可完整部署到静态子目录。当前主站公开入口为 `/map/zelda/dist/`，开发工具、依赖和缓存不属于运行依赖。

1. `vite.config.ts` 在开发时使用 `/`，生产构建使用相对 `base: './'`。
2. `src/services/static-url.ts` 以 `import.meta.env.BASE_URL` 统一解析 `/data`、`/assets` 内部资源标识；数据请求、区域分块、图鉴图片、瓦片及 Canvas／Vue 图标均已接入。
3. `src/router.ts` 使用 `createWebHashHistory()`，人物、图鉴、来源及带参数页面可直接刷新，不需要 Pages SPA 回退。
4. 构建继续使用本地素材，不在 CI 重新下载游戏资料。验收需检查实际网络请求均位于当前 `dist/` 下，并覆盖搜索定位与本地进度。
5. [GitHub Pages 官方限制](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)：发布站点最多 1 GB、月流量软限制 100 GB、部署超时 10 分钟；常规构建每小时 10 次软限制，自定义 Actions 不受此条构建次数限制。
6. 技术可托管不代表素材拥有公开分发授权；游戏地图、图片和文本仍需遵守权利方要求，粉丝声明及社区仓库许可不能替代授权。
