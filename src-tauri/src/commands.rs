use crate::store::{self, Config, Theme, Widget};
use crate::{media, photos, platform, weather, windowing, AppState};
use serde_json::Value;
use std::sync::atomic::Ordering;
use tauri::{AppHandle, LogicalPosition, Manager, State};
use tauri_plugin_autostart::ManagerExt;

const KINDS: [&str; 7] = [
    "clock", "weather", "system", "notes", "calendar", "photo", "music",
];
const SIZES: [&str; 3] = ["small", "medium", "large"];

#[tauri::command]
pub fn get_config(state: State<'_, AppState>) -> Config {
    state.config.lock().unwrap().clone()
}

#[tauri::command]
pub fn get_widget(state: State<'_, AppState>, id: String) -> Result<Widget, String> {
    state
        .config
        .lock()
        .unwrap()
        .widgets
        .iter()
        .find(|w| w.id == id)
        .cloned()
        .ok_or_else(|| "Виджет не найден".to_string())
}

#[tauri::command]
pub async fn add_widget(
    app: AppHandle,
    state: State<'_, AppState>,
    kind: String,
    size: String,
) -> Result<Widget, String> {
    if !KINDS.contains(&kind.as_str()) {
        return Err("Неизвестный виджет".into());
    }
    let size = if SIZES.contains(&size.as_str()) {
        size
    } else {
        "medium".to_string()
    };
    let (w, h) = store::dims(&size);
    let widget = {
        let mut cfg = state.config.lock().unwrap();
        let n = cfg.widgets.len() as f64;
        let widget = Widget {
            id: uuid::Uuid::new_v4().to_string(),
            kind,
            size,
            x: 80.0 + (n % 5.0) * 48.0,
            y: 80.0 + (n % 5.0) * 48.0,
            w,
            h,
            settings: Value::Object(Default::default()),
            theme_override: None,
        };
        cfg.widgets.push(widget.clone());
        widget
    };
    if let Err(e) = windowing::create_widget_window(&app, &widget) {
        state
            .config
            .lock()
            .unwrap()
            .widgets
            .retain(|w| w.id != widget.id);
        return Err(e);
    }
    crate::persist(&app);
    windowing::emit_config(&app);
    Ok(widget)
}

#[tauri::command]
pub fn remove_widget(
    app: AppHandle,
    state: State<'_, AppState>,
    id: String,
) -> Result<(), String> {
    if let Some(win) = app.get_webview_window(&windowing::label(&id)) {
        let _ = win.close();
    }
    state.config.lock().unwrap().widgets.retain(|w| w.id != id);
    crate::persist(&app);
    windowing::emit_config(&app);
    Ok(())
}

#[tauri::command]
pub fn set_widget_size(
    app: AppHandle,
    state: State<'_, AppState>,
    id: String,
    size: String,
) -> Result<(), String> {
    if !SIZES.contains(&size.as_str()) {
        return Err("Неизвестный размер".into());
    }
    let updated = {
        let mut cfg = state.config.lock().unwrap();
        let (w, h) = store::dims(&size);
        let widget = cfg
            .widgets
            .iter_mut()
            .find(|w| w.id == id)
            .ok_or_else(|| "Виджет не найден".to_string())?;
        widget.size = size;
        widget.w = w;
        widget.h = h;
        widget.clone()
    };
    windowing::resize(&app, &updated)?;
    crate::persist(&app);
    windowing::emit_config(&app);
    Ok(())
}

#[tauri::command]
pub fn update_widget_settings(
    app: AppHandle,
    state: State<'_, AppState>,
    id: String,
    settings: Value,
) -> Result<(), String> {
    {
        let mut cfg = state.config.lock().unwrap();
        if let Some(w) = cfg.widgets.iter_mut().find(|w| w.id == id) {
            w.settings = settings;
        }
    }
    crate::persist(&app);
    windowing::emit_config(&app);
    Ok(())
}

#[tauri::command]
pub fn sync_position(
    app: AppHandle,
    state: State<'_, AppState>,
    id: String,
) -> Result<(), String> {
    let Some(win) = app.get_webview_window(&windowing::label(&id)) else {
        return Ok(());
    };
    let scale = win.scale_factor().map_err(|e| e.to_string())?;
    let pos = win.outer_position().map_err(|e| e.to_string())?;
    let mut x = pos.x as f64 / scale;
    let mut y = pos.y as f64 / scale;
    let (grid, w, h, old_x, old_y) = {
        let cfg = state.config.lock().unwrap();
        let Some(wd) = cfg.widgets.iter().find(|w| w.id == id) else {
            return Ok(());
        };
        (cfg.grid, wd.w, wd.h, wd.x, wd.y)
    };

    if let Ok(Some(mon)) = win.current_monitor() {
        let sf = mon.scale_factor();
        let mp = mon.position();
        let ms = mon.size();
        let left = mp.x as f64 / sf;
        let top = mp.y as f64 / sf;
        let right = left + ms.width as f64 / sf;
        let bottom = top + ms.height as f64 / sf;
        x = x.clamp(left, (right - w).max(left));
        y = y.clamp(top, (bottom - h).max(top));
    }
    x = store::snap(x, grid);
    y = store::snap(y, grid);

    if (x - old_x).abs() > 0.5 || (y - old_y).abs() > 0.5 {
        {
            let mut cfg = state.config.lock().unwrap();
            if let Some(wd) = cfg.widgets.iter_mut().find(|w| w.id == id) {
                wd.x = x;
                wd.y = y;
            }
        }
        if (x - pos.x as f64 / scale).abs() > 0.5 || (y - pos.y as f64 / scale).abs() > 0.5 {
            let _ = win.set_position(LogicalPosition::new(x, y));
        }
        crate::persist(&app);
    }
    Ok(())
}

#[tauri::command]
pub fn set_theme(app: AppHandle, state: State<'_, AppState>, theme: Theme) -> Result<(), String> {
    state.config.lock().unwrap().theme = theme;
    crate::persist(&app);
    windowing::apply_theme_all(&app);
    windowing::emit_config(&app);
    Ok(())
}

#[tauri::command]
pub fn set_widget_theme(
    app: AppHandle,
    state: State<'_, AppState>,
    id: String,
    theme: Option<Theme>,
) -> Result<(), String> {
    let effective = {
        let mut cfg = state.config.lock().unwrap();
        if let Some(w) = cfg.widgets.iter_mut().find(|w| w.id == id) {
            w.theme_override = theme;
        }
        cfg.widgets
            .iter()
            .find(|w| w.id == id)
            .map(|w| store::effective_theme(&cfg, w))
    };
    crate::persist(&app);
    if let Some(theme) = effective {
        windowing::apply_one_theme(&app, &id, &theme);
    }
    windowing::emit_config(&app);
    Ok(())
}

#[tauri::command]
pub fn set_perf(
    app: AppHandle,
    state: State<'_, AppState>,
    perf: store::Perf,
) -> Result<(), String> {
    state.config.lock().unwrap().perf = perf;
    crate::persist(&app);
    windowing::emit_config(&app);
    Ok(())
}

#[tauri::command]
pub fn align_widgets(app: AppHandle, state: State<'_, AppState>) -> Result<(), String> {
    let moved: Vec<(String, f64, f64)> = {
        let mut cfg = state.config.lock().unwrap();
        let grid = cfg.grid;
        cfg.widgets
            .iter_mut()
            .map(|w| {
                w.x = store::snap(w.x, grid);
                w.y = store::snap(w.y, grid);
                (w.id.clone(), w.x, w.y)
            })
            .collect()
    };
    for (id, x, y) in moved {
        if let Some(win) = app.get_webview_window(&windowing::label(&id)) {
            let _ = win.set_position(LogicalPosition::new(x, y));
        }
    }
    crate::persist(&app);
    windowing::emit_config(&app);
    Ok(())
}

#[tauri::command]
pub fn app_memory() -> u64 {
    let Ok(pid) = sysinfo::get_current_pid() else {
        return 0;
    };
    let mut sys = sysinfo::System::new();
    sys.refresh_processes(sysinfo::ProcessesToUpdate::Some(&[pid]), false);
    sys.process(pid).map(|p| p.memory()).unwrap_or(0)
}

// async: sync commands run on the main thread, where building a WebView2 window
// blocks the message loop and the window never gets its renderer.
#[tauri::command]
pub async fn open_settings(app: AppHandle, widget_id: Option<String>) -> Result<(), String> {
    windowing::open_settings(&app, widget_id.as_deref())
}

pub fn toggle_hidden(app: &AppHandle) -> Result<(), String> {
    let state = app.state::<AppState>();
    let hidden = !state.hidden.load(Ordering::Relaxed);
    state.hidden.store(hidden, Ordering::Relaxed);
    let widgets = state.config.lock().unwrap().widgets.clone();
    for w in widgets {
        if let Some(win) = app.get_webview_window(&windowing::label(&w.id)) {
            if hidden {
                let _ = win.hide();
            } else {
                let _ = win.show();
                if let Some(hwnd) = platform::hwnd_of(&win) {
                    platform::sink(hwnd);
                }
            }
        }
    }
    Ok(())
}

#[tauri::command]
pub fn hide_all(app: AppHandle) -> Result<(), String> {
    toggle_hidden(&app)
}

#[tauri::command]
pub fn quit_app(app: AppHandle) {
    app.exit(0);
}

#[tauri::command]
pub fn get_system_stats(state: State<'_, AppState>) -> crate::system::SystemStats {
    state.stats.lock().unwrap().clone()
}

#[tauri::command]
pub async fn search_city(q: String) -> Result<Vec<weather::City>, String> {
    weather::search_city(q).await
}

#[tauri::command]
pub async fn get_weather(lat: f64, lon: f64, city: String) -> Result<weather::Weather, String> {
    weather::get_weather(lat, lon, city).await
}

#[tauri::command]
pub async fn pick_photo_folder(app: AppHandle) -> Option<String> {
    photos::pick_folder(&app)
}

#[tauri::command]
pub fn list_photos(app: AppHandle, folder: String) -> Vec<String> {
    photos::list(&app, &folder)
}

#[tauri::command]
pub fn media_state() -> media::MediaState {
    media::state()
}

#[tauri::command]
pub fn media_action(action: String) -> Result<(), String> {
    media::action(&action)
}

#[tauri::command]
pub fn get_autostart(app: AppHandle) -> bool {
    app.autolaunch().is_enabled().unwrap_or(false)
}

#[tauri::command]
pub fn set_autostart(app: AppHandle, enabled: bool) -> Result<(), String> {
    if enabled {
        app.autolaunch().enable()
    } else {
        app.autolaunch().disable()
    }
    .map_err(|e| e.to_string())
}
