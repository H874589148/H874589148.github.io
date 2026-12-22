# 实施进度与断点记录

> 规则：每完成一个阶段更新本文件；若工作中断，在「当前断点」写明已完成内容、下一步与注意事项，便于无缝继续。

## 阶段清单

- [x] 阶段 0 · 素材获取与处理
  - DeviantArt 原图下载成功：`.cache/marauders-original.jpg`（29764×7016，24,708,346 字节；直链 token 已验证可用）
  - 备选源 archive.org 已记录，未启用
  - 瓦片金字塔生成完毕：`assets/img/tiles/`，z=0..7（7 为 1:1），256px / JPEG q85
  - 封面：`assets/img/cover.jpg`（左右封面面板拼接并裁白边，1118×2000）
  - Leaflet 1.9.4 与 IM Fell English（Fontsource woff2）本地化完成，含许可文件
- [x] 阶段 1 · 页面骨架与仪式流（index.html / style.css / ritual.js / main.js）
- [x] 阶段 2 · 长卷浏览（Leaflet CRS.Simple + 本地瓦片，map.js / map-config.js）
- [x] 阶段 3 · 人物模拟（data.js / actors.js：7 角色、脚印拖尾、角色卡片、开关与调速）
- [x] 阶段 4 · 全屏与适配（Fullscreen + 横屏锁定与 iOS 降级提示、键盘映射、响应式、reduced-motion）
- [x] 阶段 5 · 署名与发布材料（页脚抽屉 / CREDITS.md / README.md / .nojekyll / serve.ps1）

## 验证记录

- Chrome headless 截图验证通过：折叠封面首屏、完整开图/关图仪式（`?ritualtest=1`）、整卷浏览、主塔高清放大与窄屏竖屏初始视图。
- `file://` 直接打开验证通过，主塔区域文字清晰；本地 HTTP 预览 `http://localhost:8080/` 返回 200。
- 已修复 CRS.Simple 负 y 瓦片坐标、低级别瓦片补齐边框、窄屏初始视图与远观名字标签重叠问题。
- 移动窄屏截图中的按钮裁剪是 Chrome headless 最小窗口宽度约 500px 所致；布局诊断确认按钮位于实际视口内，临时诊断代码已移除。
- 部署体积（不含 `.cache/`）：4395 个瓦片，49.2MB；总计 4427 个文件，50.1MB。

## 当前断点

- **最后完成**：阶段 0–5 的代码、署名、文档与本地预览验证均已完成；预览服务运行于 `http://localhost:8080/`。
- **下一步**：由用户在 Android Chrome 与 iOS Safari 真机验证双指缩放、触屏拖拽、横屏全屏及 iOS 降级提示；确认后推送仓库并按 README 开启 GitHub Pages。
- **注意事项**：
  - 环境无 Python/Node，切图与封面均用 PowerShell + System.Drawing 实现（tools/*.ps1）。
  - PowerShell 5.1 以 ANSI 读取无 BOM 脚本：写入文件内容的字符串一律用英文（map-config.js 乱码已因此修复）。
  - 人物路径与区域坐标为按总览图估算的归一化值，如需更精确贴合走廊，可编辑 `assets/js/data.js` 后刷新即可。
  - `.cache/`（原图与中间产物）不入库；部署只需提交其余文件。
  - 真机触屏与 iOS 全屏行为尚未实测；尚未执行 git 提交或推送。
