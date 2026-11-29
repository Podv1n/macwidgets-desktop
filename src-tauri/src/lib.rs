mod commands;
mod media;
mod photos;
mod platform;
mod store;
mod system;
mod weather;
mod windowing;

use std::fs;
use std::sync::atomic::AtomicBool;
use std::sync::Mutex;
use tauri::menu::{MenuBuilder, MenuItemBuilder};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{Manager, RunEvent};

pub struct AppState {
    pub config: Mutex<store::Config>,
    pub path: std::path::PathBuf,
    pub desktop_visible: AtomicBool,
    pub hidden: AtomicBool,
    pub stats: Mutex<system::SystemStats>,
}

pub fn persist(app: &tauri::AppHandle) {
    let state = app.state::<AppState>();
    let cfg = state.config.lock().unwrap();
    if let Err(e) = store::save(&state.path, &cfg) {
        eprintln!("save config: {e}");
    }
}

fn build_tray(app: &tauri::App) -> tauri::Result<()> {
    let gallery = MenuItemBuilder::with_id("gallery", "Галерея виджетов").build(app)?;
    let toggle = MenuItemBuilder::with_id("toggle", "Скрыть / показать виджеты").build(app)?;
    let quit = MenuItemBuilder::with_id("quit", "Выход").build(app)?;
    let menu = MenuBuilder::new(app)
        .item(&gallery)
        .item(&toggle)
        .separator()
        .item(&quit)
        .build()?;

    let mut tray = TrayIconBuilder::with_id("main")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "gallery" => {
                let _ = windowing::open_settings(app, None);
            }
            "toggle" => {
                let _ = commands::toggle_hidden(app);
            }
            "quit" => app.exit(0),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                let _ = windowing::open_settings(tray.app_handle(), None);
            }
        });

    if let Some(icon) = app.default_window_icon() {
        tray = tray.icon(icon.clone());
    }
    tray.build(app)?;
    Ok(())
}

pub fn run() {
    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            let _ = windowing::open_settings(app, None);
        }))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            None,
        ))
        .setup(|app| {
            let dir = app.path().app_data_dir()?;
            fs::create_dir_all(&dir)?;
            let path = dir.join("widgets.json");
            let cfg = store::load(&path);
            app.manage(AppState {
                config: Mutex::new(cfg.clone()),
                path,
                desktop_visible: AtomicBool::new(true),
                hidden: AtomicBool::new(false),
                stats: Mutex::new(system::SystemStats::default()),
            });
            for w in &cfg.widgets {
                if let Err(e) = windowing::create_widget_window(app.handle(), w) {
                    eprintln!("widget window {}: {e}", w.id);
                }
            }
            build_tray(app)?;
            system::start(app.handle().clone());
            platform::start_watcher(app.handle().clone());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_config,
            commands::get_widget,
            commands::add_widget,
            commands::remove_widget,
            commands::set_widget_size,
            commands::update_widget_settings,
            commands::sync_position,
            commands::set_theme,
            commands::set_widget_theme,
            commands::set_perf,
            commands::align_widgets,
            commands::app_memory,
            commands::open_settings,
            commands::hide_all,
            commands::quit_app,
            commands::get_system_stats,
            commands::search_city,
            commands::get_weather,
            commands::pick_photo_folder,
            commands::list_photos,
            commands::media_state,
            commands::media_action,
            commands::get_autostart,
            commands::set_autostart,
        ]);

    let app = builder
        .build(tauri::generate_context!())
        .expect("error while building MacWidgets");

    app.run(|_app, event| {
        if let RunEvent::ExitRequested { api, code, .. } = event {
            if code.is_none() {
                api.prevent_exit();
            }
        }
    });
}
