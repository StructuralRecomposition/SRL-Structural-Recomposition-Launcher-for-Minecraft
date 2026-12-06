# SRL v0.2.7-1 — 0.2.7 更新镜像回退补丁

这是 `0.2.7` 的第 1 个补丁，不改变 minor 版本；修复了网络不稳定时“检查更新”容易卡在 GitHub 的问题：启动器会先探测 GitHub API，连接失败、被限流或返回错误时自动改用镜像获取 Release 信息；更新包下载继续镜像优先、官方源回退，并校验 SHA-256。

## 亮点

- **先探测 GitHub。** 直连 `api.github.com`，8 秒超时；失败后自动切换 `gh-proxy.com` 重新获取版本信息。
- **状态可见。** 更新弹窗与设置页会显示“已通过镜像检查”，失败时不再只有一句网络错误。
- **下载同样有兜底。** GitHub Release 文件始终镜像优先、官方源回退；有 SHA-256 时严格校验。
- **保留 v0.2.7 桌面启动动画。** 透明窗口、深浅双主题、稳定 60fps、原版 Logo 与 Retina 边缘修复全部保留。
- **三平台。** macOS Universal DMG、Windows x64 便携 ZIP、Linux amd64 deb / AppImage。

## 下载

| 平台 | 文件 |
|---|---|
| macOS（Intel + Apple Silicon） | `SRL_0.2.7-1_universal.dmg` |
| Windows 10/11 x64 | `SRL_0.2.7-1_windows-x64-portable.zip` |
| Linux x64（Debian / Ubuntu） | `SRL_0.2.7-1_amd64.deb` |
| Linux x64（通用） | `SRL_0.2.7-1_amd64.AppImage` |
| 校验 | `SHA256SUMS` |
| 源码 | `SRL-0.2.7-1-source.tar.gz` |

## 安装说明

- **macOS**：打开 DMG，把 SRL 拖入“应用程序”。构建未签名、未公证，首次打开可能需要右键 → 打开，或执行 `xattr -dr com.apple.quarantine /Applications/SRL.app`。
- **Windows**：完整解压 ZIP 后运行 `Install.cmd`（无需管理员权限），或直接运行 `sr-launcher.exe`。需要 WebView2 Runtime；未签名，SmartScreen 可能提示。
- **Linux**：`sudo apt install ./SRL_0.2.7-1_amd64.deb`，或运行 AppImage（需要 WebKitGTK 4.1 / GTK 3，FUSE 不可用时加 `--appimage-extract-and-run`）。

## 验证

- 更新检查候选顺序：GitHub API 直连 → `gh-proxy.com` API 镜像；镜像返回真实 Release JSON。
- 前端 61 项测试、`npm run build`、`cargo test --workspace --all-targets`、`cargo clippy --workspace --all-targets -- -D warnings` 通过；`cargo audit` 无未修复漏洞。
- 三平台安装包由 GitHub Actions 在 `v0.2.7-1` tag 上构建；SHA-256 见 Release 附件。

## 已知限制

- 镜像只改变元数据与下载地址，不绕过 GitHub Release 的哈希校验；镜像本身不可用时仍会回退官方源。
- Windows 与 Linux 的透明窗口、多显示器与 DPI 行为仍以 CI 构建检查为主。
- macOS 构建未签名、未公证。

---

# SRL v0.2.7-1 — Update mirror fallback

This release fixes update checks getting stuck on GitHub when the network is unreliable: SRL probes the GitHub API first, and if the connection fails, is rate-limited, or returns an error, it fetches release metadata through a mirror. Downloads still prefer mirrors, fall back to the official source and verify SHA-256.

## Highlights

- **Probe GitHub first.** Direct `api.github.com` request with an 8 s timeout; on failure SRL retries through `gh-proxy.com` for release metadata.
- **Visible status.** The update dialog and Settings show “checked via mirror” instead of leaving a bare network error.
- **Downloads have the same fallback.** GitHub Release files always try mirrors first, then the official source; SHA-256 is verified whenever available.
- **Keeps the v0.2.7 desktop launch animation.** Transparent window, light/dark themes, stable 60 fps, the original logo and Retina edge fixes all remain.
- **Three platforms.** macOS universal DMG, Windows x64 portable ZIP, Linux amd64 deb / AppImage.

## Downloads

| Platform | File |
|---|---|
| macOS (Intel + Apple Silicon) | `SRL_0.2.7-1_universal.dmg` |
| Windows 10/11 x64 | `SRL_0.2.7-1_windows-x64-portable.zip` |
| Linux x64 (Debian / Ubuntu) | `SRL_0.2.7-1_amd64.deb` |
| Linux x64 (universal) | `SRL_0.2.7-1_amd64.AppImage` |
| Checksums | `SHA256SUMS` |
| Source | `SRL-0.2.7-1-source.tar.gz` |

## Install notes

- **macOS**: open the DMG and drag SRL into Applications. The build is unsigned and not notarized; on first launch use right-click → Open, or run `xattr -dr com.apple.quarantine /Applications/SRL.app`.
- **Windows**: extract the whole ZIP and run `Install.cmd` (no administrator rights needed), or run `sr-launcher.exe`. WebView2 Runtime is required; the build is unsigned and SmartScreen may warn.
- **Linux**: `sudo apt install ./SRL_0.2.7-1_amd64.deb`, or run the AppImage (WebKitGTK 4.1 / GTK 3 required; use `--appimage-extract-and-run` if FUSE is unavailable).

## Verification

- Update-check order: GitHub API direct → `gh-proxy.com` API mirror; the mirror returned real release JSON.
- 61 frontend tests, `npm run build`, `cargo test --workspace --all-targets` and `cargo clippy --workspace --all-targets -- -D warnings` pass; `cargo audit` reports no unpatched vulnerabilities.
- All three platform installers are built by GitHub Actions on the `v0.2.7-1` tag; see `SHA256SUMS` in the release assets.

## Known limitations

- Mirrors only change metadata and download addresses; they do not bypass GitHub Release hash verification, and the official source is still used when mirrors fail.
- Transparent-window, multi-monitor and DPI behaviour on Windows and Linux are still covered mainly by CI builds.
- The macOS build is unsigned and not notarized.
