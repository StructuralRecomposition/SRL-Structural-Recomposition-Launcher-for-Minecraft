# SRL v0.2.7 — 桌面启动动画 · 深浅双主题

这一版把启动体验搬到了真实桌面上：透明窗口覆盖在壁纸上方，玻璃、碎片与扫描光在原位成形，然后无缝交接主界面。深色与浅色动画会自动跟随启动器主题；同时修复了上一轮启动动画的掉帧与折射光带边缘。

## 亮点

- **真正的桌面启动动画。** 独立透明窗口，不是全屏黑屏或视频；桌面壁纸始终可见。
- **深浅两套主题。** 读取 `settings.theme`：`dark` / `light` 直接使用，`system` 跟随系统外观，与主窗口判定一致。
- **稳定 60fps。** 开场大面积冷光改由 CSS 合成层处理，DPR 1.5 下从约 41fps 提升到稳定 60fps。
- **边缘更干净。** 修复 Retina 缓存层裁切接缝；折射光带增加纵向淡出并裁剪到圆角面板内；外圈辉光收细。
- **原版 Logo 不变色。** 深色与浅色模式都使用原始 `logo.png`，浅色模式只保留背后柔光。
- **无障碍与兜底。** `prefers-reduced-motion` 压缩为 1.4 秒淡入；9 秒安全超时；`SRL_SKIP_SPLASH=1` 可跳过。
- **延续 v0.2.6。** 界面系统重构、设置折叠分组、启动器更新检查、52FRP 联机与三平台构建全部保留。

## 下载

| 平台 | 文件 |
|---|---|
| macOS（Intel + Apple Silicon） | `SRL_0.2.7_universal.dmg` |
| Windows 10/11 x64 | `SRL_0.2.7_windows-x64-portable.zip` |
| Linux x64（Debian / Ubuntu） | `SRL_0.2.7_amd64.deb` |
| Linux x64（通用） | `SRL_0.2.7_amd64.AppImage` |
| 校验 | `SHA256SUMS` |
| 源码 | `SRL-0.2.7-source.tar.gz` |

## 安装说明

- **macOS**：打开 DMG，把 SRL 拖入“应用程序”。构建未签名、未公证，首次打开可能需要右键 → 打开，或执行 `xattr -dr com.apple.quarantine /Applications/SRL.app`。
- **Windows**：完整解压 ZIP 后运行 `Install.cmd`（无需管理员权限），或直接运行 `sr-launcher.exe`。需要 WebView2 Runtime；未签名，SmartScreen 可能提示。
- **Linux**：`sudo apt install ./SRL_0.2.7_amd64.deb`，或运行 AppImage（需要 WebKitGTK 4.1 / GTK 3，FUSE 不可用时加 `--appimage-extract-and-run`）。

## 验证

- 前端 61 项测试通过；`npm run build`、`cargo clippy --workspace --all-targets -- -D warnings` 通过；`cargo audit` 无未修复漏洞（仅保留上游允许的未维护警告）。
- 真实 macOS 应用启动日志确认 `splash requested appearance theme=light`，约 5.6 秒完成交接。
- 录屏抽帧确认浅色动画、原版白色 Logo 与最终浅色主界面；Playwright 1.5x DPR 连续 6 秒测量稳定 60fps。
- 三平台安装包由 GitHub Actions 在 `v0.2.7` tag 上构建；SHA-256 见 Release 附件。

## 已知限制

- Windows 与 Linux 的透明窗口、多显示器和 DPI 行为仍以 CI 构建检查为主，本轮未在真实设备上完整复测。
- 浅色模式下原始白色 Logo 在极端浅色壁纸上的对比度取决于桌面背景；按产品要求不改色。
- macOS 构建未签名、未公证。

---

# SRL v0.2.7 — Desktop launch animation · Light & dark themes

This release moves the start-up experience onto the real desktop: a transparent window sits over the wallpaper while glass, fragments and a scan light assemble in place, then hands over seamlessly to the launcher. Dark and light variants follow the saved appearance, and this pass also fixes the frame drops and refraction-band edges from the previous animation.

## Highlights

- **A real desktop launch animation.** A separate transparent window — not a full-screen black frame or video; the wallpaper stays visible throughout.
- **Light and dark variants.** Reads `settings.theme`: `dark` / `light` are used directly; `system` follows the OS appearance with the same rule as the main window.
- **Stable 60 fps.** The large opening haze now runs on a CSS compositing layer; at DPR 1.5 this moved from about 41 fps to a stable 60 fps.
- **Cleaner edges.** Fixed a Retina cache-layer seam; the refraction band gets a vertical fade and is clipped to the rounded panel; the outer bloom is thinner.
- **Original logo, unchanged.** Both themes draw the original `logo.png`; light mode keeps only the soft glow behind it.
- **Accessibility and fallbacks.** `prefers-reduced-motion` collapses to a 1.4 s fade; a 9 s safety timeout; `SRL_SKIP_SPLASH=1` skips the animation.
- **Keeps v0.2.6.** The interface refresh, collapsible settings, launcher update check, 52FRP multiplayer and three-platform builds are all retained.

## Downloads

| Platform | File |
|---|---|
| macOS (Intel + Apple Silicon) | `SRL_0.2.7_universal.dmg` |
| Windows 10/11 x64 | `SRL_0.2.7_windows-x64-portable.zip` |
| Linux x64 (Debian / Ubuntu) | `SRL_0.2.7_amd64.deb` |
| Linux x64 (universal) | `SRL_0.2.7_amd64.AppImage` |
| Checksums | `SHA256SUMS` |
| Source | `SRL-0.2.7-source.tar.gz` |

## Install notes

- **macOS**: open the DMG and drag SRL into Applications. The build is unsigned and not notarized; on first launch use right-click → Open, or run `xattr -dr com.apple.quarantine /Applications/SRL.app`.
- **Windows**: extract the whole ZIP and run `Install.cmd` (no administrator rights needed), or run `sr-launcher.exe`. WebView2 Runtime is required; the build is unsigned and SmartScreen may warn.
- **Linux**: `sudo apt install ./SRL_0.2.7_amd64.deb`, or run the AppImage (WebKitGTK 4.1 / GTK 3 required; use `--appimage-extract-and-run` if FUSE is unavailable).

## Verification

- 61 frontend tests pass; `npm run build` and `cargo clippy --workspace --all-targets -- -D warnings` pass; `cargo audit` reports no unpatched vulnerabilities (only allowed upstream unmaintained warnings).
- A real macOS launch log confirmed `splash requested appearance theme=light` and the hand-off in about 5.6 s.
- Recorded frames confirmed the light animation, the original white logo and the final light shell; a 6 s Playwright run at 1.5x DPR held a stable 60 fps.
- All three platform installers are built by GitHub Actions on the `v0.2.7` tag; see `SHA256SUMS` in the release assets.

## Known limitations

- Transparent-window, multi-monitor and DPI behaviour on Windows and Linux are still covered mainly by CI builds, not a full pass on real devices in this release.
- In light mode, the contrast of the original white logo on an extremely light wallpaper depends on the desktop; the logo is intentionally not recoloured.
- The macOS build is unsigned and not notarized.
