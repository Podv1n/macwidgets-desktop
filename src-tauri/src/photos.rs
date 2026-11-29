use std::path::PathBuf;
use tauri::{AppHandle, Manager};
use tauri_plugin_dialog::DialogExt;

pub fn pick_folder(app: &AppHandle) -> Option<String> {
    app.dialog()
        .file()
        .blocking_pick_folder()
        .and_then(|f| f.into_path().ok())
        .map(|p| p.to_string_lossy().to_string())
}

pub fn list(app: &AppHandle, folder: &str) -> Vec<String> {
    let path = PathBuf::from(folder);
    let _ = app.asset_protocol_scope().allow_directory(&path, true);
    let Ok(read) = std::fs::read_dir(&path) else {
        return Vec::new();
    };
    let mut out: Vec<String> = read
        .flatten()
        .filter_map(|entry| {
            let p = entry.path();
            let ext = p.extension()?.to_string_lossy().to_lowercase();
            if matches!(
                ext.as_str(),
                "jpg" | "jpeg" | "png" | "webp" | "gif" | "bmp"
            ) {
                Some(p.to_string_lossy().to_string())
            } else {
                None
            }
        })
        .collect();
    out.sort();
    out
}
