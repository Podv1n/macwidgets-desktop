use crate::store::{self, Theme, Widget};
use crate::{platform, AppState};
use tauri::{
    AppHandle, Emitter, LogicalPosition, LogicalSize, Manager, WebviewUrl, WebviewWindow,
    WebviewWindowBuilder,
};

pub fn label(id: &str) -> String {
    format!("widget-{id}")
}

pub fn create_widget_window(app: &AppHandle, w: &Widget) -> Result<WebviewWindow, String> {
    let url = WebviewUrl::App(format!("index.html#widget/{}", w.id).into());
    let win = WebviewWindowBuilder::new(app, label(&w.id), url)
        .title("Widget")
        .inner_size(w.w, w.h)
        .position(w.x, w.y)
        .decorations(false)
        .transparent(true)
        .shadow(false)
        .resizable(false)
        .maximizable(false)
        .minimizable(false)
        .skip_taskbar(true)
        .always_on_top(false)
        .visible(false)
        .focused(false)
        .build()
        .map_err(|e| e.to_string())?;
    win.show().map_err(|e| e.to_string())?;
    let cfg = app.state::<AppState>().config.lock().unwrap().clone();
    if let Some(hwnd) = platform::hwnd_of(&win) {
        platform::init_widget(hwnd, &store::effective_theme(&cfg, w));
    }
    Ok(win)
}

pub fn open_settings(app: &AppHandle, select: Option<&str>) -> Result<(), String> {
    if let Some(win) = app.get_webview_window("settings") {
        let _ = win.show();
        let _ = win.set_focus();
    } else {
        let win = WebviewWindowBuilder::new(
            app,
            "settings",
            WebviewUrl::App("index.html#settings".into()),
        )
        .title("MacWidgets")
        .inner_size(1240.0, 820.0)
        .min_inner_size(980.0, 640.0)
        .decorations(false)
        .build()
        .map_err(|e| e.to_string())?;
        if let Some(hwnd) = platform::hwnd_of(&win) {
            platform::init_settings(hwnd);
        }
        let _ = win.show();
        let sf = win.scale_factor().unwrap_or(1.0);
        let (sw, sh) = platform::screen_size();
        let x = (sw as f64 / sf - 1240.0) / 2.0;
        let y = (sh as f64 / sf - 820.0) / 2.0;
        let _ = win.set_position(LogicalPosition::new(x.max(0.0), y.max(0.0)));
        let _ = win.set_focus();
    }
    if let Some(id) = select {
        let _ = app.emit("settings://select", id.to_string());
    }
    Ok(())
}

pub fn emit_config(app: &AppHandle) {
    let cfg = app.state::<AppState>().config.lock().unwrap().clone();
    let _ = app.emit("config://changed", cfg);
}

pub fn apply_theme_all(app: &AppHandle) {
    let cfg = app.state::<AppState>().config.lock().unwrap().clone();
    for w in &cfg.widgets {
        if let Some(win) = app.get_webview_window(&label(&w.id)) {
            if let Some(hwnd) = platform::hwnd_of(&win) {
                platform::apply_glass(hwnd, &store::effective_theme(&cfg, w));
            }
        }
    }
}

pub fn resize(app: &AppHandle, w: &Widget) -> Result<(), String> {
    if let Some(win) = app.get_webview_window(&label(&w.id)) {
        win.set_size(LogicalSize::new(w.w, w.h))
            .map_err(|e| e.to_string())?;
        let cfg = app.state::<AppState>().config.lock().unwrap().clone();
        if let Some(hwnd) = platform::hwnd_of(&win) {
            platform::apply_glass(hwnd, &store::effective_theme(&cfg, w));
        }
    }
    Ok(())
}

pub fn apply_one_theme(app: &AppHandle, id: &str, theme: &Theme) {
    if let Some(win) = app.get_webview_window(&label(id)) {
        if let Some(hwnd) = platform::hwnd_of(&win) {
            platform::apply_glass(hwnd, theme);
        }
    }
}
