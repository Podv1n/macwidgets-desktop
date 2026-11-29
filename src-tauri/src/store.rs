use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::fs;
use std::path::Path;

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Theme {
    pub mode: String,
    pub bg: String,
    pub bg_opacity: f64,
    pub blur: f64,
    pub saturate: f64,
    pub accent: String,
    pub text: String,
    pub radius: f64,
    #[serde(default = "default_true")]
    pub sheen: bool,
}

fn default_true() -> bool {
    true
}

impl Default for Theme {
    fn default() -> Self {
        Self {
            mode: "liquid".into(),
            bg: "#141417".into(),
            bg_opacity: 0.42,
            blur: 32.0,
            saturate: 1.7,
            accent: "#0a84ff".into(),
            text: "#ffffff".into(),
            radius: 26.0,
            sheen: true,
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Perf {
    pub stats_interval_ms: u64,
    pub blur_quality: String,
    pub animations: bool,
    pub effects: String,
    pub pause_hidden: bool,
}

impl Default for Perf {
    fn default() -> Self {
        Self {
            stats_interval_ms: 2000,
            blur_quality: "medium".into(),
            animations: true,
            effects: "full".into(),
            pause_hidden: true,
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Widget {
    pub id: String,
    pub kind: String,
    pub size: String,
    pub x: f64,
    pub y: f64,
    pub w: f64,
    pub h: f64,
    pub settings: Value,
    pub theme_override: Option<Theme>,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Config {
    pub version: u32,
    pub grid: f64,
    pub theme: Theme,
    pub perf: Perf,
    pub widgets: Vec<Widget>,
}

impl Default for Config {
    fn default() -> Self {
        let mut cfg = Self {
            version: 1,
            grid: 20.0,
            theme: Theme::default(),
            perf: Perf::default(),
            widgets: Vec::new(),
        };
        cfg.widgets.push(Widget {
            id: uuid::Uuid::new_v4().to_string(),
            kind: "clock".into(),
            size: "medium".into(),
            x: 80.0,
            y: 80.0,
            w: 360.0,
            h: 180.0,
            settings: serde_json::json!({}),
            theme_override: None,
        });
        cfg.widgets.push(Widget {
            id: uuid::Uuid::new_v4().to_string(),
            kind: "weather".into(),
            size: "medium".into(),
            x: 300.0,
            y: 80.0,
            w: 360.0,
            h: 180.0,
            settings: serde_json::json!({}),
            theme_override: None,
        });
        cfg
    }
}

pub fn dims(size: &str) -> (f64, f64) {
    match size {
        "small" => (180.0, 180.0),
        "large" => (360.0, 360.0),
        _ => (360.0, 180.0),
    }
}

pub fn load(path: &Path) -> Config {
    let mut cfg: Config = fs::read_to_string(path)
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default();
    // The old 16px grid did not divide the 180/360 widget sizes, so widget
    // edges never lined up on the desktop.
    if (cfg.grid - 16.0).abs() < f64::EPSILON {
        cfg.grid = 20.0;
    }
    cfg
}

pub fn save(path: &Path, cfg: &Config) -> Result<(), String> {
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    }
    let data = serde_json::to_string_pretty(cfg).map_err(|e| e.to_string())?;
    let tmp = path.with_extension("json.tmp");
    fs::write(&tmp, data).map_err(|e| e.to_string())?;
    fs::rename(&tmp, path)
        .or_else(|_| {
            let _ = fs::remove_file(path);
            fs::rename(&tmp, path)
        })
        .map_err(|e| e.to_string())
}

pub fn hex_rgb(hex: &str) -> (u8, u8, u8) {
    let h = hex.trim_start_matches('#');
    let slice = if h.len() >= 6 { &h[..6] } else { "141417" };
    let v = u32::from_str_radix(slice, 16).unwrap_or(0x141417);
    (
        ((v >> 16) & 255) as u8,
        ((v >> 8) & 255) as u8,
        (v & 255) as u8,
    )
}

pub fn effective_theme(cfg: &Config, w: &Widget) -> Theme {
    w.theme_override.clone().unwrap_or_else(|| cfg.theme.clone())
}

pub fn snap(v: f64, grid: f64) -> f64 {
    if grid > 0.0 {
        (v / grid).round() * grid
    } else {
        v
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn snaps_to_grid() {
        assert_eq!(snap(23.0, 16.0), 16.0);
        assert_eq!(snap(25.0, 16.0), 32.0);
        assert_eq!(snap(10.0, 0.0), 10.0);
    }

    #[test]
    fn sizes() {
        assert_eq!(dims("small"), (180.0, 180.0));
        assert_eq!(dims("large"), (360.0, 360.0));
        assert_eq!(dims("medium"), (360.0, 180.0));
    }

    #[test]
    fn parses_colors() {
        assert_eq!(hex_rgb("#0a84ff"), (10, 132, 255));
        assert_eq!(hex_rgb("bad"), (20, 20, 23));
    }
}
