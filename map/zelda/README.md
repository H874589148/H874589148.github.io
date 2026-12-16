# 海拉鲁调查终端 · 普尔亚平板互动地图

一个以普尔亚平板为视觉灵感的简体中文静态网页，用于浏览《塞尔达传说：王国之泪》和《塞尔达传说：旷野之息》的真实地图、收集点位、任务、主要人物与海拉鲁图鉴，并在浏览器本地保存发现进度。

> 本项目是非官方、非商业粉丝作品，与任天堂无关，也未获得任天堂背书。无账号、业务后端、云同步或存档读取功能。游戏图像、文本、角色与相关设定的权利归任天堂等原权利方；社区资料的许可与游戏素材权利分别记录，详见[资料来源与权利说明](#资料来源与权利说明)。

## 内容导航

- [项目特性](#项目特性)
- [技术栈](#技术栈)
- [实现方式与设计思路](#实现方式与设计思路)
- [数据规模与统计口径](#数据规模与统计口径)
- [目录结构](#目录结构)
- [主要文件用途](#主要文件用途)
- [环境要求与安装](#环境要求与安装)
- [启动与使用](#启动与使用)
- [可用脚本](#可用脚本)
- [数据生成与维护](#数据生成与维护)
- [测试与质量检查](#测试与质量检查)
- [构建与部署](#构建与部署)
- [资料来源与权利说明](#资料来源与权利说明)
- [已知限制](#已知限制)
- [常见问题](#常见问题)
- [修改与贡献建议](#修改与贡献建议)

## 项目特性

### 互动地图

- 《王国之泪》空中、地面、地底三层地图；《旷野之息》独立地面地图。
- 使用 ZeldaMods 对象地图的真实瓦片、地名与对象坐标，不绘制伪造地图或猜测任务位置。
- Leaflet 自定义 `CRS.Simple` 坐标变换，支持拖拽、指针中心缩放、触屏捏合、点击放大和键盘操作。
- 未下载的高倍瓦片区域保留真实低清预览，不生成虚假的道路细节。
- 点位按游戏、层级和 2000×2000 世界单位网格分块，只读取当前视野附近的数据。
- Canvas 绘制大量点位，低缩放时聚合；RBush 同时服务视野查询和呀哈哈统计。
- 神庙、呀哈哈、任务、龙之泪、DLC、发现状态及“隐藏全部地图标记”筛选。
- 鸟望台／希卡塔、洞窟、装置制造机、古代研究所、村庄／驿站、商店和深穴独立显隐。
- 视野统计区分“地点数”和“果实数”：双人搬运呀哈哈计一个地点、两颗果实。

### 图鉴、人物与搜索

- 两作五类海拉鲁图鉴：生物、怪物、材料、装备、宝物。
- 图鉴支持中英文名称、编号和常见地点搜索，按 60 条逐步显示，图片懒加载。
- 图鉴图片全部为本地 280×280 WebP；详情保留英文说明、常见地点、掉落物和翻译依据。
- 主要人物非剧透摘要、可展开剧透内容及关联任务跳转。
- Fuse.js 当前游戏全局搜索，覆盖地图点位、任务、人物和图鉴；结果可直接跳转或定位。
- 来源页展示十项资料台账、原始链接、用途、修改方式及权利说明。

### 本地进度与可访问性

- 两作地图视图、筛选、DLC、剧透设置、减少动态效果和发现记录独立保存。
- 使用带 Zod 校验的 `localStorage`，存储键为 `zelda-pad:v1:state`，当前 `schemaVersion` 为 1。
- 支持导出／导入 JSON 备份、损坏备份保护、存储失败提示和分游戏重置。
- 桌面键盘操作、ARIA 标签、对话框焦点处理、减少动态效果和移动端至少 44px 的主要触控目标。
- 支持 Fullscreen API；对不支持方向锁定的浏览器提供横屏引导，而不是假装强制旋转成功。

## 技术栈

| 类别 | 技术 | 用途 |
| --- | --- | --- |
| 应用框架 | Vue 3、TypeScript、Vite 6 | 单页应用、严格类型、开发服务器与生产构建 |
| 状态与路由 | Pinia、Vue Router | 两作独立状态、按需数据缓存、地图／人物／图鉴／来源路由 |
| 地图 | Leaflet 1.9、`CRS.Simple` | 真实瓦片、平面世界坐标、视野与缩放管理 |
| 点位渲染 | Canvas 2D | 批量绘制图标、聚合圆、发现状态和地名 |
| 空间索引 | RBush | 当前视野点位查询与呀哈哈统计 |
| 搜索 | Fuse.js | 中文、英文、区域、编号等模糊搜索 |
| 本地数据校验 | Zod | 本地设置与导入备份的版本化 schema 校验 |
| 图片管线 | sharp | 地图瓦片与图鉴 WebP 转换、尺寸验证、空间审计 |
| 测试 | Vitest、jsdom、Playwright | 单元测试、桌面 Chromium 与移动 Chromium 端到端测试 |

项目不使用 Vuex、服务端框架、数据库或远程进度 API。运行时读取的 JSON、图片和瓦片均来自本站静态目录。

## 实现方式与设计思路

### 1. 单页应用外壳与按页加载

`src/App.vue` 负责应用外壳、游戏切换、全局搜索、帮助、设置、全屏和自动保存。页面采用 Vue Router 动态导入：

| 路由 | 页面 | 说明 |
| --- | --- | --- |
| `#/` | `MapPage.vue` | 互动地图、筛选、任务清单、点位详情 |
| `#/characters` | `CharactersPage.vue` | 主要人物、剧透保护与关联任务 |
| `#/compendium` | `CompendiumPage.vue` | 五类图鉴、搜索、DLC 和详情 |
| `#/sources` | `SourcesPage.vue` | 来源台账与非官方声明 |

Vite 将 Leaflet 与 Vue 相关运行库拆为独立 chunk，页面组件也按需加载，减少首屏脚本体积。

### 2. 真实地图与坐标变换

`src/features/map/coordinates.ts` 统一定义：

- 256×256 瓦片。
- 世界坐标以 `x`、`z` 表示，Leaflet 中映射为 `[z, x]`。
- 地图边界约为 X −6000～6000、Z −5000～5000。
- 显示缩放 2～10，原生瓦片最大缩放 7。
- `createMapCrs()` 处理游戏世界坐标与瓦片像素空间的固定变换。
- `pointToMapUnit()` 生成地图单元名称；五个校准点由单元测试防止坐标回归。

每层先放置 `preview.webp` 真实预览，再叠加本地瓦片。瓦片缺失时保留预览并提示，不用空白或伪造纹理替代。

### 3. 点位分块加载

完整数据生成与运行时加载分为两段：

```text
fetch-data.mjs
  → public/data/{game}/markers.json（完整权威输入）
  → build-marker-chunks.mjs
      → marker-regions.json（分块边界、数量、URL）
      → regions/{layer}/{x}-{z}.json（有坐标点位）
      → quests.json（无坐标任务）

浏览器首屏
  → quests.json + locations.json + marker-regions.json
  → ensureRegions(game, layer, bounds)
  → 仅请求与当前视野相交、且尚未加载的 regions 分块
```

关键不变量：

1. 地图首屏不请求完整 `markers.json`，也不预载 `compendium.json`。
2. 平移、缩放或切层后，先等待视野分块补齐，再刷新标记与统计。
3. `ensureAllMarkers()` 只用于全局搜索和 URL 点位定位，不作为普通首屏路径。
4. 完整清单和全部分块的点位 ID 并集必须一致，且不能重复；由数据校验脚本和端到端测试共同约束。
5. 请求 Promise 按游戏或分块缓存，失败后清除对应缓存，使用户可以重试。

### 4. Canvas、聚合与 RBush

`MarkerCanvas.ts` 在 Leaflet 容器上增加 Canvas 层，根据当前游戏、层级、筛选与发现状态绘制点位：

- 图片未加载完成时使用分类回退字形。
- 已发现呀哈哈降低饱和度并显示对勾。
- 低缩放时把相邻点位合并为数量圆，点击聚合圆可放大。
- 指针命中区域与视觉图标分离，避免拖拽被误判为点击。
- Canvas 分辨率按设备像素比调整，并将倍率上限设为 2，兼顾清晰度与填充成本。

`statistics.ts` 用 RBush 查询当前视野。统计基于已加载的当前层数据，不依赖屏幕上实际画出了多少图标，因此不会被聚合或筛选隐藏改变口径。

### 5. 本地状态与备份

`storage.ts` 定义唯一持久化入口：

- 启动时读取并校验本地状态；损坏数据回退默认值并给出警告。
- 旧备份与新增筛选键合并，避免功能升级后丢失已有进度。
- 两作发现记录使用点位稳定 ID，不使用数组下标。
- 自动保存有短暂防抖；存储不可用或空间不足时明确提示。
- 导入文件限制为 2 MiB，并通过同一 Zod schema；导入失败不会修改现有状态。

`localStorage` 按浏览器源隔离：协议、域名或端口变化都可能看到另一份进度。清理网站数据、换浏览器或换部署地址前，请先导出 JSON 备份。

### 6. 中文对照与事实边界

中文管线优先使用游戏 `CNzh`／`USen` 社区文本转储，通过文本 ID、英文名和明确覆盖表匹配：

- `game-text`：匹配到社区转储中的游戏文本，并保留文本 ID。
- `project-translation`：项目自行翻译或补充，保留英文对照，不冒充官方文本。
- `project`：项目原创摘要或编辑说明。
- `localizationStatus` 为 `reviewed`、`translated` 或 `pending`，用于界面提示，不代表全部内容已经真人逐条验收。

任务名称和分类可以核验，并不意味着接受地点也已核验。没有可靠坐标的任务只进入清单和搜索，`x`、`y`、`z`、`layer` 保持空值，不生成推测位置。

### 7. 图鉴图片优化

图鉴原图已统一转换为 280×280 WebP quality 80：

- 898 张图片由 97.19 MiB 降至 8.70 MiB，净节省 88.49 MiB，约 91.0%。
- 两张 250×250 的 BotW 原图使用等比例 `contain` 与透明画布，不拉伸、不裁切主体。
- `fetch-data.mjs` 未来重新获取图片时也直接生成 WebP，不会恢复 PNG 管线。
- 地图瓦片没有参与这次图鉴压缩，地图清晰度未被降低。

## 数据规模与统计口径

| 数据 | 王国之泪 | 旷野之息 |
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

TotK 任务分为 23 个主剧情挑战、60 个情节挑战、139 个迷你挑战、31 个神庙挑战。图鉴五类合计为 92 生物、110 怪物、126 材料、175 装备、6 宝物。

设施点位分类如下：

| 设施分类 | 王国之泪 | 旷野之息 |
| --- | ---: | ---: |
| 鸟望台／希卡塔 | 15 | 15 |
| 洞窟入口 | 197 | 不适用 |
| 左纳乌装置制造机 | 30（空中 25／地面 5） | 不适用 |
| 古代研究所 | 2 | 2 |
| 村庄与驿站 | 26（村庄 10／驿站 16） | 24（村庄 9／驿站 15） |
| 商店与服务设施 | 46 | 37 |
| 深穴 | 36 | 不适用 |

分类边界：洞窟不包含 58 口水井；村庄与驿站不混入城堡、魔人像或其他据点；深穴只标记地面入口。设施筛选默认关闭，避免一次增加数百个图标遮挡地图。

## 目录结构

以下结构省略依赖包、具体瓦片和逐条生成数据：

```text
Zelda/
├─ index.html                     # Vite HTML 入口
├─ package.json                   # 依赖与 npm 脚本
├─ package-lock.json              # 锁定依赖版本
├─ vite.config.ts                 # Vite、构建目标与手动分包
├─ tsconfig.json                  # TypeScript 严格模式与 noEmit
├─ vitest.config.ts               # Vitest/jsdom 配置
├─ playwright.config.ts           # 桌面／移动 Chromium 与自动开发服务器
├─ IMPLEMENTATION_STATUS.md       # 实施进度、实测结果、限制与恢复入口
├─ README.md                      # 项目使用与开发文档
│
├─ src/                           # 浏览器端源码
│  ├─ main.ts                     # Vue、Pinia、Router 启动入口
│  ├─ App.vue                     # 全局外壳、搜索、设置、帮助与自动保存
│  ├─ router.ts                   # 页面路由
│  ├─ styles.css                  # 全局视觉、响应式布局和减少动态效果
│  ├─ components/                 # 对话框、搜索、备份、帮助、翻译说明
│  ├─ features/
│  │  ├─ map/                     # Leaflet 地图、坐标与状态类型
│  │  └─ markers/                 # 筛选、Canvas、任务清单与空间统计
│  ├─ pages/                      # 地图、人物、图鉴、来源四个页面
│  ├─ services/                   # 静态 JSON 请求与本地持久化
│  ├─ stores/                     # 应用、数据和进度 Pinia store
│  └─ types/                      # 数据模型与 RBush 类型声明
│
├─ scripts/                       # 数据获取、转换、校验和维护脚本
│  ├─ .cache/                     # 可再获取的上游缓存，已被 Git 忽略
│  ├─ localization-text.json      # 可离线复用的中英游戏文本语料
│  └─ *.mjs / *.ps1               # 具体职责见下节
│
├─ public/                        # 原样复制到 dist 的静态资源
│  ├─ assets/
│  │  ├─ maps/                    # 两作真实 WebP 瓦片、预览与地图清单
│  │  ├─ icons/                   # 神庙、呀哈哈、龙之泪和设施图标
│  │  └─ compendium/              # 898 张本地 WebP 图鉴图片
│  └─ data/
│     ├─ manifest.json            # 数据数量、限制和中文匹配报告
│     ├─ sources.json             # 十项来源与权利台账
│     ├─ characters.json          # 主要人物编辑资料
│     ├─ totk/                    # TotK 完整数据、清单和区域分块
│     └─ botw/                    # BotW 完整数据、清单和区域分块
│
├─ tests/
│  ├─ *.test.ts                   # Vitest 单元测试
│  └─ e2e/*.spec.ts               # Playwright 端到端测试
│
├─ dist/                          # 生产构建产物，可重新生成，不手工修改
├─ node_modules/                  # npm 依赖，已被 Git 忽略
├─ .tools/                        # 可选便携 Node.js，已被 Git 忽略
├─ test-results/                  # 测试截图／状态，运行 E2E 时才生成
└─ playwright-report/             # 可选 HTML 报告目录，已被 Git 忽略
```

`dist/`、`node_modules/`、`.tools/`、`scripts/.cache/`、`test-results/` 和 `playwright-report/` 都不是需要手工维护的源文件。发布时只需要 `dist/`，不要发布开发依赖、便携工具链或上游缓存。

## 主要文件用途

### 浏览器端

| 文件 | 职责 |
| --- | --- |
| `src/features/map/MapView.vue` | Leaflet 生命周期、底图、视野分块、交互、快捷键和状态同步 |
| `src/features/map/coordinates.ts` | CRS、坐标转换、边界、缩放和瓦片 URL |
| `src/features/markers/MarkerCanvas.ts` | Canvas 图标、聚合、命中测试、地名碰撞和发现状态 |
| `src/features/markers/statistics.ts` | RBush 索引、视野查询和呀哈哈统计 |
| `src/features/markers/FilterPanel.vue` | 调查标记、七类设施、DLC、发现状态和任务入口 |
| `src/features/markers/QuestList.vue` | 无坐标任务与任务完成进度 |
| `src/services/data.ts` | JSON 请求、Promise 缓存和失败重试边界 |
| `src/stores/data.ts` | 游戏数据、视野分块、完整搜索索引和图鉴按需加载 |
| `src/services/storage.ts` | 状态 schema、默认值、导入导出与 localStorage |
| `src/stores/app.ts` | 当前游戏、视图、筛选、DLC 与阅读设置 |
| `src/stores/progress.ts` | 发现状态、撤销、导入和分游戏重置 |
| `src/types/data.ts` | 点位、图鉴、人物、分块、来源和持久化类型 |
| `src/components/GlobalSearch.vue` | 当前游戏 Fuse.js 索引与跳转 |
| `src/components/ProgressManager.vue` | 设置、备份导入导出和重置界面 |

### 数据与维护脚本

| 文件／命令 | 职责 |
| --- | --- |
| `scripts/fetch-data.mjs` | 获取并转换对象、任务、地名、图鉴、图片和图标，生成完整数据 |
| `scripts/quest-data.mjs` | TotK 任务名称、分类和原始攻略链接清单 |
| `scripts/character-data.mjs` | 主要人物原创中文摘要与关联任务 |
| `scripts/build-location-markers.mjs` | 七类设施分类、稳定 ID、图标映射和来源更新 |
| `scripts/build-marker-chunks.mjs` | 完整点位拆为区域分块、分块清单和无坐标任务 |
| `scripts/fetch-localization.mjs` | 联网更新固定提交的中英游戏文本语料 |
| `scripts/localization-overrides.mjs` | 明确的项目翻译、异常字段与歧义覆盖 |
| `scripts/apply-localization.mjs` | 应用中英文本、记录逐字段来源并更新 manifest |
| `scripts/compress-compendium.mjs` | PNG 转 WebP、尺寸与引用验证；无 PNG 时只核验现有文件 |
| `scripts/validate-data.mjs` | 数量、ID、分块一致性、中文、设施、图标和图片校验 |
| `scripts/fetch-maps.mjs` | 下载真实地图瓦片、转 WebP、生成预览和地图清单 |
| `scripts/audit-storage.mjs` | 只读空间统计；有 PNG 时才进行内存编码对比 |
| `scripts/bootstrap-node.ps1` | Windows 下下载并解压便携 Node.js 22.16.0 |
| `scripts/inspect-*.mjs`、`summarize-mapgenie.mjs` | 开发期的数据探查辅助脚本，不是应用运行依赖 |

### 生成数据

每个 `public/data/{game}/` 目录主要包含：

| 文件 | 用途 |
| --- | --- |
| `markers.json` | 完整权威点位清单，供校验、搜索重建和重新分块使用 |
| `locations.json` | 真实地名、层级、显示级别与中文来源 |
| `compendium.json` | 当前游戏图鉴条目，进入图鉴或全局搜索时才读取 |
| `quests.json` | 无可靠坐标任务，地图首屏读取 |
| `marker-regions.json` | 区域边界、层级、点位数量和分块 URL |
| `regions/` | 实际按视野请求的点位置 JSON 分块 |

不要只手工修改分块文件。维护数据时应修改权威来源或生成脚本，再重新分块并运行校验，避免完整清单与首屏分块不一致。

## 环境要求与安装

### 环境要求

- 建议使用 Node.js 22 LTS；项目便携环境固定为 **Node.js 22.16.0**。
- 支持 npm；Windows 便携环境使用 `npm.cmd`。
- 开发或构建机需要足够磁盘空间存放依赖和静态素材。
- 正常使用已经生成的网站不需要联网调用上游 API；只有重新获取资料或安装依赖时需要外网。
- 不需要 API Key，也不需要配置 `.env`。

### 方式 A：使用项目便携 Node.js（Windows）

如果机器没有系统级 Node.js，在项目根目录的 PowerShell 中执行：

```powershell
powershell -ExecutionPolicy Bypass -File scripts/bootstrap-node.ps1
$env:PATH = "$PWD\.tools\node\node-v22.16.0-win-x64;$env:PATH"
node --version
npm.cmd ci
```

`bootstrap-node.ps1` 会从 nodejs.org 下载 Node.js 22.16.0 到 `.tools/`。PATH 设置只对当前 PowerShell 会话有效；新开终端后需要重新设置。

如果 `.tools` 已经存在，只需：

```powershell
$env:PATH = "$PWD\.tools\node\node-v22.16.0-win-x64;$env:PATH"
npm.cmd ci
```

### 方式 B：使用系统 Node.js

```bash
npm ci
```

后续命令在 Unix-like 环境使用 `npm`，在 Windows 便携环境使用 `npm.cmd`。下文统一以 `npm` 表示；Windows 便携终端可等价替换为 `npm.cmd`。

## 启动与使用

### 开发服务器

```bash
npm run dev
```

打开 `http://localhost:5173`。脚本绑定 `0.0.0.0`，同一局域网设备也可通过开发机 IP 访问，但应注意开发服务器不适合作为生产服务暴露到公网。

### 为什么不能直接双击 index.html

项目不是单个可直接离线打开的 HTML 文件，原因包括：

- Vue／TypeScript 需要 Vite 转换和打包。
- 浏览器对 `file://` 下的 ES Module 与 `fetch()` 有安全限制。
- JSON、图片和瓦片通过 HTTP 请求读取。
- 生产构建的 JS、CSS 和动态资源使用相对 base；内部 `/assets`、`/data` 标识由 `src/services/static-url.ts` 按 `import.meta.env.BASE_URL` 解析。
- Vue Router 使用 hash 模式，子页面位于 `#/characters`、`#/compendium` 等地址，不需要服务器提供 History 路由回退。

因此即使所有素材都已本地化，也必须通过 HTTP 静态服务器访问。本项目不是离线 PWA。

### 基本操作

| 操作 | 效果 |
| --- | --- |
| 鼠标拖动／单指拖动 | 平移地图 |
| 滚轮／双指捏合 | 缩放地图 |
| 单击空白或地名 | 向该位置放大一级 |
| 单击呀哈哈 | 切换发现状态，可撤销 |
| 单击其他点位 | 查看名称、说明、区域、坐标、来源和完成状态 |
| `WASD`／方向键 | 平移 |
| `+`／`-` | 缩放 |
| `1`／`2`／`3` | 空中／地面／地底；BotW 不适用层保持禁用 |
| `/` | 打开全局搜索 |
| `M` | 返回地图 |
| `F` | 尝试切换网页全屏 |
| `?` | 操作帮助 |
| `Esc` | 关闭当前面板或对话框 |

手机端筛选位于底部抽屉，可滚动或向下拖拽关闭。全屏和方向锁定必须由用户操作触发，并受浏览器与操作系统限制。

### 备份进度

在“设置与进度备份”中：

1. 点击“导出 JSON 备份”，保存包含两作设置和进度的文件。
2. 更换浏览器、域名或设备后，使用“导入备份”恢复。
3. 重置只影响所选游戏，另一作进度保持不变。

不要把备份文件当作云同步；它不会自动更新，需要重新导出最新版本。

## 可用脚本

| 命令 | 用途 |
| --- | --- |
| `npm run dev` | 启动 Vite 开发服务器，端口 5173 |
| `npm run build` | 重新分块、校验数据、执行 `vue-tsc --noEmit` 并构建到 `dist/` |
| `npm run preview` | 本地预览生产构建，默认端口 4173 |
| `npm test` | 运行 Vitest 单元测试 |
| `npm run test:e2e` | 运行桌面／移动 Chromium 端到端测试 |
| `npm run build:chunks` | 从完整 `markers.json` 重新生成分块与无坐标任务 |
| `npm run validate:data` | 校验数据、分块、中文、设施、图标与 WebP 图片 |
| `npm run localize` | 离线应用中文语料并重新分块 |
| `npm run fetch:localization` | 联网更新游戏文本语料 |
| `npm run fetch:data` | 联网重新生成游戏数据、应用中文并分块 |
| `npm run fetch:maps` | 下载并转换地图瓦片，生成长任务 |
| `npm run compress:compendium` | 转换遗留 PNG 或验证现有 WebP 引用 |
| `npm run audit:storage` | 输出目录、素材与图鉴空间审计 |
| `npm audit --audit-level=low` | 检查 npm 依赖已知漏洞 |

## 数据生成与维护

### 日常开发不需要重新抓取

仓库已经包含运行所需的 `public/data` 和 `public/assets`。普通 UI 修改、构建、预览和部署不应运行 `fetch:data` 或 `fetch:maps`。

只有明确需要更新上游资料、修复生成规则或扩大瓦片覆盖时才执行抓取任务。执行前应：

1. 阅读 `IMPLEMENTATION_STATUS.md` 和来源台账。
2. 备份自行修改过的生成文件。
3. 确认上游 URL、许可和素材权利仍允许预期用途。
4. 预留较长运行时间；地图任务会执行大量网络请求和图片转换。
5. 完成后重新应用中文、分块、校验并运行测试。

### 更新中文对照

离线重建：

```bash
npm run localize
npm run validate:data
```

只有需要更新上游语料时才运行：

```bash
npm run fetch:localization
npm run localize
```

游戏文本来自社区转储，不是任天堂官方发布的开放 API。固定提交、游戏版本和修改方式见 `public/data/sources.json`。

### 重新生成游戏数据

完整任务：

```bash
npm run fetch:data
```

该命令会读取或下载 ZeldaMods、图鉴 API 和任务清单，重建两作 JSON、图鉴 WebP、图标、来源台账与 manifest，然后应用中文并重新分块。

`fetch-data.mjs` 会复用 `scripts/.cache/` 中已有上游缓存。存在缓存并不代表已经重新获取最新上游内容；如需更新缓存，应先确认变更范围，并以可恢复方式处理旧缓存后再运行。

如只需调试数据且不希望下载图鉴图片，可直接分步执行：

```bash
node scripts/fetch-data.mjs --no-images
node scripts/apply-localization.mjs
node scripts/build-marker-chunks.mjs
npm run validate:data
```

不要把 `--no-images` 用于期望完整发布素材的正式重建，因为缺失图片不会被凭空补齐。

### 重新获取地图

默认范围为基础 z2～z4 底图，加 TotK 中央海拉鲁 z5～z7 高清样例：

```bash
npm run fetch:maps
```

可用参数：

```bash
node scripts/fetch-maps.mjs --full-base
node scripts/fetch-maps.mjs --force
node scripts/fetch-maps.mjs --full-base --force
```

- `--full-base`：把基础底图扩展到 z5，不再使用默认中央海拉鲁样例范围。
- `--force`：重新下载已存在的瓦片；不加时跳过已有文件。
- 脚本并发下载、跳过部分 404 或无效响应，并最终生成真实预览。
- 扩展覆盖后必须重新检查磁盘占用、清晰度、来源与权利要求。

### 修改点位后的标准顺序

```bash
npm run build:chunks
npm run validate:data
npm test
npm run test:e2e
npm run build
```

这套顺序用于防止“完整 JSON 已改、视野分块却未改”的问题。

## 测试与质量检查

### 单元测试

```bash
npm test
```

Vitest 使用 jsdom，覆盖：

- 五个地图校准点和坐标方向。
- 根路径、子路径与相对 base 的静态资源 URL 转换。
- RBush 视野查询、地点／果实统计。
- 本地存储默认值、损坏数据、旧备份兼容与筛选恢复。
- 两作中文覆盖、数量、翻译来源、设施分类与分层。

### 端到端测试

首次在新环境安装 Chromium：

```bash
npx playwright install chromium
```

运行：

```bash
npm run test:e2e
```

Playwright 配置会自动启动或复用 `127.0.0.1:5173` 的 Vite 服务，包含：

- 桌面 Chromium：1440×900。
- 移动 Chromium 模拟：390×844，启用 touch／mobile。
- 真实瓦片、层级、DLC、七类设施、刷新恢复、搜索、呀哈哈、图鉴 WebP、人物、来源、分块请求、断网重试和备份。
- 失败时保留截图与 trace；部分测试主动保存成功截图。

测试输出写入 `test-results/`，已被 `.gitignore` 排除，可以重新生成。当前临时输出已清理，但 `tests/` 中的测试源码完整保留。

最近一次完整基线：20 项 Vitest 通过；22 项 Playwright 用例中 18 项通过、4 项按平台条件跳过、0 失败。移动模拟不能替代 Android 或 iPhone 真机验收。

### 构建检查

```bash
npm run build
npm run audit:storage
npm audit --audit-level=low
```

`vue-tsc` 使用 `--noEmit`，不会在源码旁生成 JavaScript 文件。构建可能出现 Zod 第三方注释位置的 Rollup 提示；只要命令以成功状态结束，该提示不影响产物。

## 构建与部署

### 生产构建

```bash
npm ci
npm run build
npm run preview
```

打开 `http://localhost:4173` 检查构建产物。部署时上传 **`dist/` 内的全部内容**，包括 JS、CSS、HTML、`assets/` 和 `data/`。

当前图鉴压缩后的 `dist/` 约为 31.81 MiB。不要只上传 `dist/assets/*.js` 和 `index.html`，否则地图、图标、图鉴或 JSON 会缺失。

### 通用静态托管

生产构建可部署在域名根路径或任意静态子目录。Vite 在构建时使用 `base: './'`，数据、瓦片、图标和图鉴图片通过 `staticUrl()` 使用同一 base；页面路由采用 hash，因此不需要 SPA fallback。

服务器需要：

1. 支持静态文件，并完整发布 `dist/` 内的 HTML、JS、CSS、`assets/` 和 `data/`。
2. 对真实不存在的 `.json`、`.webp`、`.js` 等资源返回正常 404，而不是静默返回 HTML。
3. 建议 HTTPS，以获得更一致的全屏、存储和浏览器行为。

入口为部署目录的 `index.html`，子页地址形如 `index.html#/compendium`。直接刷新这些 hash 地址仍请求同一个 HTML，不依赖 Nginx、Netlify 或 Vercel 的 History 路由重写。

### Netlify、Vercel 等平台

通用构建设置：

| 设置 | 值 |
| --- | --- |
| 构建命令 | `npm ci && npm run build`（平台已先安装依赖时可只用 `npm run build`） |
| 发布目录 | `dist` |
| Node.js | 22 LTS |
| 环境变量 | 无必需项 |

无需配置“所有应用路由重写至 `/index.html`”的 SPA fallback。不要在 CI 中重新运行 `fetch:data` 或 `fetch:maps`；构建应使用随项目提供的本地静态素材。

### GitHub Pages 子路径部署

本项目已适配仓库子路径。在当前主站中，公开生产入口为 **`/map/zelda/dist/`**；`map/zelda/index.html` 仍保留为 Vite 开发入口，不作为部署链接。

1. 使用 Node 22 执行 `npm ci`、`npm run build`，完整保留生成的 `dist/`，不要手工修改产物。
2. 生产构建使用相对 `base: './'`，JS、CSS、图标和入口资源不会指向站点根目录。
3. `src/services/static-url.ts` 统一解析 quests、locations、区域分块、人物、来源、图鉴、地图瓦片和 Canvas／筛选图标；JSON 中既有 `/data/...`、`/assets/...` 标识无需批量改写。
4. Router 使用 `createWebHashHistory()`，人物、图鉴和来源分别为 `#/characters`、`#/compendium`、`#/sources`，直接刷新不需要 Pages 提供 SPA fallback。
5. 验收首页、hash 子页刷新、图鉴参数、搜索定位、地图瓦片和本地进度，并确认没有请求主站根目录下错误的 `/assets` 或 `/data`。

素材许可与粉丝作品声明不能替代权利方授权，公开部署前仍需确认游戏素材和社区资源的公开分发权利。

### 缓存建议

- 带内容哈希的 JS／CSS 可以使用较长缓存。
- `index.html` 应较短缓存或每次校验，避免引用旧 chunk。
- 数据和未哈希图片更新时需要主动刷新缓存或调整缓存策略。
- 不要配置会造成版本混用的离线 Service Worker；项目当前没有 PWA 离线更新机制。

## 资料来源与权利说明

完整、可持续更新的权威台账见 `public/data/sources.json` 和网站“来源”页。当前十项来源如下：

| 来源 | 用途 | 许可／权利边界 |
| --- | --- | --- |
| [ZeldaMods TotK Object Map](https://github.com/zeldamods/objmap-totk) | 三层瓦片、对象坐标、地名、神庙、呀哈哈、七类设施和图标 | 代码 GPL-3.0；游戏图像与文本权利仍归原权利方 |
| [ZeldaMods BotW Object Map](https://github.com/zeldamods/objmap) | 地面瓦片、呀哈哈、神庙、地名与四类设施 | 代码 GPL-3.0；游戏素材权利另计 |
| [Hyrule Compendium API](https://github.com/gadhagod/Hyrule-Compendium-API) | 两作 898 条图鉴和原始图片 | API 代码 MIT；游戏图片与原文归原权利方 |
| [Zelda Wiki：BotW 图鉴条目](https://zeldawiki.wiki/wiki/Hyrule_Compendium_Items_in_Breath_of_the_Wild) | 复核四个普通模式 DLC 图鉴条目 | 仅核验名称与编号事实，不复制其图片 |
| [PowerPyx：TotK Quest Checklists](https://www.powerpyx.com/zelda-tears-of-the-kingdom-walkthrough-all-quests/) | 23／60／139／31 任务名称和分类 | 清单与攻略归 PowerPyx；不复制攻略正文 |
| [jwodder/botw-checklist](https://github.com/jwodder/botw-checklist) | BotW 任务、神庙、区域和 DLC 核验 | CC0-1.0 |
| [Zelda Wiki](https://www.zeldawiki.wiki/) | 人物设定核对与项目编辑参考 | 人物中文摘要为项目原创；角色权利归原权利方 |
| [sh0wer1ee/TotkText](https://github.com/sh0wer1ee/TotkText) | TotK 1.2.1 CNzh／USen 文本 | 社区转储，不是官方授权发布；固定提交 `1c66ac1a02edf2d73d10b0dc6f0f2de29da7b119` |
| [sh0wer1ee/BotwText](https://github.com/sh0wer1ee/BotwText) | BotW 1.6.0 CNzh／USen 文本 | 社区转储，不是官方授权发布；固定提交 `16173ecccb2d59b0379b5258e56dc2608b72a062` |
| [Stamen 游戏地图评析](https://stamen.com/cartographers-play-video-games-a-review-of-the-map-in-the-legend-of-zelda-tears-of-the-kingdom/) | 空中／地面／地底层级图形的原游戏截图参考 | 项目重绘 SVG；参考截图不随网站分发 |

设施图标使用对象地图仓库的原始 SVG／PNG。原仓库署名 Yoshi.noir 绘制 UI 图标，洞窟与深穴图标来自 Zelda Dungeon TotK Map；它们不应被描述为任天堂官方提取素材。

项目没有使用来源不明的人物立绘。没有把上游代码许可证误套到游戏图像、文本或角色素材上，也没有为整个仓库声明一个可以覆盖第三方素材的统一开源许可证。公开再分发前应由部署者自行确认各素材授权与适用法律。

## 已知限制

1. **任务坐标**：任务名称和分类已整理，但接受地点未逐条双源核验，因此 253 条 TotK 与 152 条 BotW 任务不显示伪造坐标。
2. **中文语境**：中文对照已覆盖，但 `reviewed` 表示来源文本匹配或既有编辑文字，不等于逐条真人游戏验收；自行翻译会单独标识。
3. **地图清晰度**：当前基础瓦片为 z2～z4，TotK 中央海拉鲁包含 z5～z7 样例。其他高倍区域保留真实预览，不承诺完整原生高清覆盖。
4. **浏览器验收**：已通过桌面和移动 Chromium 自动化；Firefox、Edge、Android Chrome 真机和 iPhone Safari 人工验收仍未完成。
5. **系统行为**：网页不能绕过浏览器全屏、安全区、方向锁定、后台恢复或存储限制。
6. **离线能力**：不是 PWA，没有 Service Worker，不承诺断网后首次打开或跨版本离线更新。
7. **非目标**：账号、云同步、读取游戏存档、用户路线分享和多语言界面不在当前范围内。

更详细的实施阶段、测试记录和空间审计见 [IMPLEMENTATION_STATUS.md](./IMPLEMENTATION_STATUS.md)。

## 常见问题

### `npm` 或 `node` 不是可执行文件

Windows 便携环境需要先设置当前会话 PATH：

```powershell
$env:PATH = "$PWD\.tools\node\node-v22.16.0-win-x64;$env:PATH"
node --version
npm.cmd --version
```

如果 `.tools` 不存在，先运行 `scripts/bootstrap-node.ps1`。

### 页面空白或 JSON 请求失败

- 不要通过 `file://` 双击打开。
- 确认使用 `npm run dev` 或静态 HTTP 服务器。
- 确认 `public/data` 完整；生产环境确认整个 `dist` 已上传。
- 查看浏览器 Network 与控制台中的具体 URL 和 HTTP 状态。
- 地图加载错误可使用页面中的“重新读取”，失败缓存会被清除并允许重试。

### 图片或瓦片 404

- 开发环境检查对应文件是否真实存在于 `public/`。
- 生产环境检查 `dist/assets/` 是否完整上传。
- 子路径部署使用相对 base 与统一静态 URL 转换；应检查浏览器实际请求是否位于当前 `dist/` 下。
- 高倍瓦片未下载不是图鉴图片缺失；前者会回退真实预览，后者需要补齐 WebP 文件。

### 刷新 `#/compendium` 或 `#/characters` 返回 404

hash 不发送给服务器，正常部署时这些地址仍请求当前目录的 `index.html`。若返回 404，请检查入口文件和静态目录是否完整发布；无需配置 History 路由 SPA fallback。

### 换端口或域名后进度消失

`localStorage` 按源隔离，这是浏览器预期行为。回到原地址仍可看到原进度；在新地址导入此前导出的 JSON 备份即可。隐私模式或清理网站数据也可能移除进度。

### 放大后没有更多道路细节

显示缩放可以到 10，但原生瓦片最高为 7，而且本地高倍覆盖有限。超过已有瓦片细节后只会放大像素与标记，不会由网页生成新的真实道路。

### 清理测试截图后测试是否被删除

没有。`tests/` 是正式自动化测试源码；被清理的只是可再生的 `test-results/` 输出。下次执行 `npm run test:e2e` 会按测试配置重新生成需要的截图或失败诊断。

## 修改与贡献建议

### 修改界面

1. 先阅读相关 Vue 组件、Pinia store 与 `src/types/data.ts`。
2. 保持简体中文、英文对照、翻译来源和非官方边界。
3. 保持桌面与移动抽屉可用，主要触控目标不小于 44px。
4. 运行 `npm test`、`npm run test:e2e` 和 `npm run build`。

### 修改点位或分类

1. 修改权威数据生成逻辑，不只修改某个区域分块。
2. 保持点位稳定 ID、游戏、层级和来源字段。
3. 没有可靠坐标时保留空值，不推测位置。
4. 运行 `build:chunks` 和 `validate:data`，再执行完整回归。
5. 更新 manifest、来源说明和 `IMPLEMENTATION_STATUS.md` 中的数量。

### 修改加载或统计逻辑

- 首屏仍不得请求完整 `markers.json` 或预载图鉴。
- 视野变化必须先补齐分块，再更新 RBush 和统计。
- 保留请求失败后的重试能力。
- 用 `tests/e2e/data-loading.spec.ts` 验证请求边界，避免只凭网络面板主观判断。

### 修改图片管线

- 图鉴压缩不得误伤地图瓦片清晰度。
- 输出尺寸、格式、JSON 引用和实际文件必须同时校验。
- 只有在构建与浏览器回归通过后，才可清理被替换的原图。
- Windows 清理应使用可恢复方式，并保留恢复途径。

---

恢复开发时建议先阅读 [IMPLEMENTATION_STATUS.md](./IMPLEMENTATION_STATUS.md)，再运行数据校验、单元测试和生产构建；不要只依据历史对话或旧测试数量推断当前状态。
