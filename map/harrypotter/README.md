# 活点地图 · The Marauder's Map

《哈利·波特》活点地图互动网页：纯静态、无构建、零外部运行时依赖，可直接部署 GitHub Pages。

- 完整仪式流：折叠羊皮纸 → 点击念咒「I solemnly swear that I am up to no good」→ 墨迹显现 → 「Mischief Managed」清空还原。
- 底图为粉丝拼接的官方道具高清扫描长卷（29764×7016，36 张扫描），以多分辨率瓦片呈现，非 CSS 绘制。
- 人物名字与左右交替的脚印沿路径移动（虚构演示），点击查看角色卡片。
- 桌面键鼠 + 移动触屏 + 全屏/横屏（含 iOS 降级提示）。

## 本地预览

方式一：直接双击 `index.html`（无需服务器，数据全部为本地 JS，支持 file://）。

方式二：本地 HTTP 服务（Windows 自带 PowerShell 即可，无需安装任何软件）：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File tools/serve.ps1 -Port 8080
# 打开 http://localhost:8080/
```

附加链接参数：
- `?autopen=1`：跳过仪式直接进入地图，例如 `http://localhost:8080/?autopen=1`。
- `?autopen=1&region=main-tower`：直接进入并定位到指定区域（区域 id 见 `assets/js/data.js`），适合分享。

显示规则：窄屏竖屏初始聚焦「主塔」区域（复位按钮可看整卷）；远观整卷时自动隐藏人物名字标签（脚印仍显示），放大后恢复。

## 部署 GitHub Pages

1. 将本目录全部内容推送到 GitHub 仓库（例如 `username/marauders-map`）。
   `.cache/` 已被 `.gitignore` 排除（原始大图与中间产物，不影响运行）；其余文件（含 `assets/img/tiles/` 瓦片）均需提交。
2. 仓库 → **Settings → Pages → Build and deployment**：Source 选 **Deploy from a branch**，Branch 选 `main` / `(root)`，保存。
3. 稍候访问 `https://<username>.github.io/marauders-map/`。
   根目录已含 `.nojekyll`，不会被 Jekyll 处理。

## 操作一览

| 操作 | 电脑端 | 手机 / 平板 |
|---|---|---|
| 开图 / 关图 | 点击羊皮纸；`M` 或 Mischief Managed | 轻点羊皮纸；Mischief Managed |
| 平移 | 鼠标拖拽 / 方向键 | 单指拖拽 |
| 缩放 | 滚轮 / `+` `−` / 右侧按钮 | 双指捏合 / 双击 / 右侧按钮 |
| 复位 | `0` / ⌂ 按钮 | ⌂ 按钮 |
| 区域跳转 | 顶部「快捷定位…」 | 同左 |
| 人物开关 / 速度 | 「人物」「1×」按钮 | 同左 |
| 角色卡片 | 点击人物名字 | 轻触人物名字 |
| 全屏 / 横屏 | `F` / 「全屏」按钮 | 「全屏」按钮（尝试锁横屏；iPhone 请旋转设备或添加到主屏幕） |
| 帮助 | `H` / 「帮助」按钮 | 「帮助」按钮 |
| 关闭弹层 | `Esc` | 点击 × 或遮罩 |

## 目录结构

```
index.html                  唯一页面
assets/css/style.css        样式
assets/js/                  map-config.js（自动生成）、data.js（人物与区域，可自改）、
                            map.js / actors.js / ritual.js / ui.js / main.js
assets/vendor/leaflet/      Leaflet 1.9.4 本地副本（BSD-2）
assets/fonts/               IM Fell English woff2（OFL）
assets/img/cover.jpg        首屏封面（扫描图两端面板拼接）
assets/img/footprint.svg    脚印图标（自制，仅交互元素）
assets/img/tiles/           瓦片金字塔 {z}/{x}/{y}.jpg，z=0..7，7 为原图 1:1
tools/make_tiles.ps1        离线切图（System.Drawing，无需 Python）
tools/make_cover.ps1        离线封面裁切
tools/serve.ps1             本地预览服务器
CREDITS.md                  素材出处与许可
PROGRESS.md                 实施进度与断点记录
```

## 修改人物与路线

编辑 `assets/js/data.js`：坐标为归一化值（x、y ∈ [0,1]，原点左上，y 向下），
`speed` 为原图像素/秒，`loop` 支持 `cycle` / `pingpong`，`dwell` 为途经点停留秒数。
保存后刷新页面即可，无需重新切图。

## 重新生成瓦片 / 封面（换底图时）

```powershell
# 将新原图放到 .cache/marauders-original.jpg，然后：
powershell -NoProfile -ExecutionPolicy Bypass -File tools/make_tiles.ps1
powershell -NoProfile -ExecutionPolicy Bypass -File tools/make_cover.ps1
```

`map-config.js` 会随切图自动更新；封面裁切坐标可用 `make_cover.ps1` 的参数微调。

## 版权说明

非官方粉丝作品，仅供个人学习娱乐。底图 © LittleFallingStar（DeviantArt，仅限个人使用），
原始设计 © Warner Bros. / MinaLima。完整出处见 `CREDITS.md` 与页面底部「出处 · Credits」。
