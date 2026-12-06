//! Desktop splash window.
//!
//! The splash is a real, undecorated window with per-pixel transparency. It is
//! created on top of the (still hidden) main window, at exactly the same inner
//! size and position, so the hand-off at the end of the animation has nothing
//! to reposition or resize. The user's wallpaper stays visible through it the
//! whole time — there is no opaque backdrop anywhere in this path.

use std::time::Duration;

use tauri::{AppHandle, Manager, State, WebviewUrl, WebviewWindowBuilder};

use crate::state::AppState;

pub const SPLASH_LABEL: &str = "splash";
pub const MAIN_LABEL: &str = "main";

/// How long we wait for the webview to report back before showing the main
/// window anyway. The animation is ~5s; this only guards against a renderer
/// crash or a blocked `requestAnimationFrame`.
const SAFETY_TIMEOUT: Duration = Duration::from_secs(9);

/// True when the splash was explicitly disabled (CI, screenshots, debugging).
fn skipped() -> bool {
    matches!(
        std::env::var("SRL_SKIP_SPLASH").as_deref(),
        Ok("1") | Ok("true") | Ok("TRUE")
    )
}

/// Reveal the main window and tear the splash down.
pub fn finish(app: &AppHandle) {
    tracing::info!("splash hand-off: revealing main window");
    if let Some(main) = app.get_webview_window(MAIN_LABEL) {
        let _ = main.show();
        let _ = main.set_focus();
    }

    if app.get_webview_window(SPLASH_LABEL).is_some() {
        let handle = app.clone();
        // Let the main window paint underneath before the transparent splash
        // disappears. The splash is already visually identical to the shell at
        // this point, so the swap is imperceptible.
        tauri::async_runtime::spawn(async move {
            tokio::time::sleep(Duration::from_millis(90)).await;
            if let Some(splash) = handle.get_webview_window(SPLASH_LABEL) {
                let _ = splash.close();
            }
        });
    }
}

/// Create the splash window. Falls back to showing the main window directly if
/// the platform refuses a transparent window (or the webview cannot be built).
pub fn open(app: &AppHandle) {
    if skipped() {
        if let Some(main) = app.get_webview_window(MAIN_LABEL) {
            let _ = main.show();
            let _ = main.set_focus();
        }
        return;
    }

    let Some(main) = app.get_webview_window(MAIN_LABEL) else {
        tracing::warn!("main window missing; splash skipped");
        return;
    };

    let scale = main.scale_factor().unwrap_or(1.0);
    let size = main
        .inner_size()
        .map(|size| size.to_logical::<f64>(scale))
        .ok();
    let position = main
        .inner_position()
        .map(|pos| pos.to_logical::<f64>(scale))
        .ok();

    let (width, height) = size
        .map(|size| (size.width, size.height))
        .unwrap_or((1200.0, 780.0));

    let mut builder =
        WebviewWindowBuilder::new(app, SPLASH_LABEL, WebviewUrl::App("splash.html".into()))
            .title("SRL")
            .inner_size(width, height)
            .resizable(false)
            .maximizable(false)
            .minimizable(false)
            .decorations(false)
            .shadow(false)
            .transparent(true)
            .always_on_top(true)
            .skip_taskbar(true)
            .focused(true)
            .visible(true);

    if let Some(position) = position {
        builder = builder.position(position.x, position.y);
    } else {
        builder = builder.center();
    }

    match builder.build() {
        Ok(_) => {
            tracing::info!("splash window created");
            let handle = app.clone();
            tauri::async_runtime::spawn(async move {
                tokio::time::sleep(SAFETY_TIMEOUT).await;
                if handle.get_webview_window(SPLASH_LABEL).is_some() {
                    tracing::warn!("splash timed out; revealing main window");
                    finish(&handle);
                }
            });
        }
        Err(error) => {
            tracing::warn!(%error, "failed to create splash window; showing main immediately");
            let _ = main.show();
            let _ = main.set_focus();
        }
    }
}

/// Called by the splash page once the choreography reaches the hand-off beat.
#[tauri::command]
pub fn splash_finish(app: AppHandle) {
    tracing::info!("splash reported completion from the webview");
    finish(&app);
}

/// The persisted appearance setting (`dark`, `light` or `system`). The splash
/// resolves `system` against the webview's `prefers-color-scheme`, matching the
/// main window's behaviour, so both surfaces always agree on the first frame.
#[tauri::command]
pub async fn splash_theme(state: State<'_, AppState>) -> Result<String, String> {
    let theme = state.settings_snapshot().await.theme;
    tracing::info!(%theme, "splash requested appearance");
    Ok(theme)
}
