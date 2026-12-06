# Desktop splash（桌面沉浸式启动动画）

**简体中文** · [English](SPLASH.en.md)

启动动画运行在一个**真正的透明窗口**上，而不是全屏黑屏或独立视频页。用户当前的
Windows 桌面壁纸始终是背景：页面里没有任何不透明底色，窗口按像素透明，动画结束
时原生层再显示主窗口。

## 结构

| 文件 | 作用 |
| --- | --- |
| `splash.html` | 透明启动页入口（独立于 `index.html`） |
| `src/splash/main.ts` | Canvas 编排：雾光 → 玻璃框 → 碎片 → Logo → 扫描 → 主界面 |
| `src/splash/timeline.ts` | 纯时间轴函数（可单元测试） |
| `src/splash/palette.ts` | 深色/浅色两套材质与颜色，主题解析（可单元测试） |
| `src-tauri/src/splash.rs` | 创建透明窗口、读取主题设置、超时兜底、交接主窗口 |
| `scripts/splash-preview.html` | 浏览器里用「假桌面」预览动画，不进入发布包 |

## 时间轴（5.25s）

1. **0 – 1.15s · Desktop Awakening** — 桌面保持原样，只有低透明度的冷色辉光与
   干涉环，模拟窗口区域的轻微折射。
2. **1.0 – 2.9s · Structural Formation** — 玻璃面板从 18px 内缩位置浮现并展开；
   边缘高光线、双层斜向反光，几何碎片从窗口外缘飞入并停在边框上。
3. **2.45 – 4.2s · Recomposition** — Logo 由碎片在中心聚合，随后一道蓝白扫描光
   自上而下划过，逐行显示 `STRUCTURAL RECOMPOSITION / LAUNCHER`。
4. **4.0 – 5.25s · System Online** — 面板由半透明玻璃过渡为应用底色，侧栏、
   顶栏、内容卡片依次淡入；Logo 缩小并移动到侧栏品牌位（30, 30），随后原生层
   显示主窗口、关闭启动窗口。

`prefers-reduced-motion` 时压缩为 1.4s 的淡入。

## 深色 / 浅色主题

启动页与主界面读取同一个 `settings.theme`（`dark` / `light` / `system`）：

- 动画开始前，`main.ts` 调用 `splash_theme` 取得持久化设置；`system` 用
  `prefers-color-scheme` 解析，与主窗口 `resolveTheme` 的规则一致；
- 深色沿用原来的冷色玻璃 + 蓝白扫描；
- 浅色改为半透明白玻璃、青绿描边与深青字色，主界面骨架同步使用浅色侧栏/
  白色卡片；
- 两套主题的收尾底色分别对齐 `--bg`（深色 `#161618`、浅色 `#f4f4f5`），
  原生窗口交换时不会闪色；
- Logo 在两套主题里都使用原始素材，不做改色；浅色模式只通过背后已有的柔光
  保证可读性。

调色板与主题判定在 `src/splash/palette.ts`，不依赖 DOM，单测覆盖显式主题、
`system` 和缺失值。

## 预览

开发服务器下可以直接冻结某一帧对比两套主题（仅调试参数，真实启动窗口不带
查询串）：

```text
http://localhost:1420/splash.html?theme=light&t=3.4
http://localhost:1420/splash.html?theme=dark&t=4.6
```

## 原生窗口约束

- `transparent(true)` + `decorations(false)` + `shadow(false)`，按像素透明；
- 与主窗口 **同尺寸、同位置**（`inner_size` / `inner_position`，按 DPI 换算），
  结束时无需移动或缩放窗口，避免闪烁；
- `always_on_top` + `skip_taskbar`，不占用任务栏、不改变桌面；
- 主窗口在 `tauri.conf.json` 里 `visible: false`，由 `splash_finish` 命令触发显示；
- 9s 安全超时：即使页面崩溃或 `requestAnimationFrame` 被节流，也会显示主窗口；
- `SRL_SKIP_SPLASH=1` 可跳过动画（CI、截图、调试）。

## 性能与边缘处理

- 开场的大面积冷光不再用 Canvas `lighter` 混合（每帧约 200 万像素，是唯一会
  掉帧的环节），改为 Canvas 背后的 CSS 径向渐变层，由合成器负责透明度动画；
  实测 1.5x DPR 下从约 41fps 提升到稳定 60fps。
- 所有缓存层现在按 `设备像素比` 分配画布（之前只分配 CSS 尺寸，Retina 上右侧
  和底部会被裁掉，出现硬接缝）；主画布 DPR 上限调为 1.25。
- 折射光带增加纵向淡出，并裁剪到圆角面板内，消除了扫过时可见的矩形边缘；
  面板外圈辉光的线宽从 9px 降到 6px、透明度降低，避免形成一圈粗边框。
- 标题文字预渲染成小尺寸精灵（含阴影），每帧只做一次 `drawImage`，不再逐帧
  `fillText + shadowBlur`。

## 为什么没有直接套 DWM Acrylic/Mica

Acrylic/Mica 作用于**整个矩形 HWND**，会把窗口圆角以外的区域也涂成模糊矩形，
反而让「透明」露馅；而 CSS `backdrop-filter` 只能模糊 webview 内部内容，无法采样
桌面。这里选择逐像素透明 + 半透明玻璃材质（冷色渐变、双层高光、边缘辉光、扫描
光）实现玻璃质感，保证桌面壁纸真实可见，符合「背景透明 ≠ 纯色填充」的要求。
若后续要做真正的桌面模糊，需要平台层裁剪圆角区域（Windows 上的
`DwmSetWindowAttribute` + 区域裁剪），目前未引入该复杂度。

## 验证

```bash
npx vitest run src/test/splash-timeline.test.ts src/test/splash-palette.test.ts
npm run build
cargo clippy -p sr-launcher --all-targets -- -D warnings
npm run dev:desktop        # 实机观察；SRL_SKIP_SPLASH=1 可跳过
```
