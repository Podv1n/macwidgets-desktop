use crate::store::Theme;
use crate::AppState;
use raw_window_handle::{HasWindowHandle, RawWindowHandle};
use std::ffi::c_void;
use std::sync::atomic::Ordering;
use tauri::{AppHandle, Manager, WebviewWindow};
use windows::Win32::Foundation::{BOOL, HWND, RECT};
use windows::Win32::Graphics::Dwm::{
    DwmEnableBlurBehindWindow, DwmSetWindowAttribute, DWMWA_USE_IMMERSIVE_DARK_MODE,
    DWMWA_WINDOW_CORNER_PREFERENCE, DWM_BLURBEHIND, DWM_BB_BLURREGION, DWM_BB_ENABLE,
    DWM_WINDOW_CORNER_PREFERENCE,
};
use windows::Win32::Graphics::Gdi::{CreateRoundRectRgn, DeleteObject, SetWindowRgn};
use windows::Win32::UI::HiDpi::GetDpiForWindow;
use windows::Win32::UI::WindowsAndMessaging::{
    GetClassNameW, GetClientRect, GetForegroundWindow, GetShellWindow, GetSystemMetrics,
    GetWindowLongPtrW, IsIconic, SetWindowLongPtrW, SetWindowPos, ShowWindow, GWL_EXSTYLE,
    SM_CXSCREEN, SM_CYSCREEN, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE, SW_SHOWNOACTIVATE,
    WS_EX_TOOLWINDOW,
};

pub fn hwnd_of(window: &WebviewWindow) -> Option<HWND> {
    let handle = window.window_handle().ok()?;
    match handle.as_raw() {
        RawWindowHandle::Win32(h) => Some(HWND(h.hwnd.get() as *mut c_void)),
        _ => None,
    }
}

pub fn sink(hwnd: HWND) {
    // HWND_BOTTOM would put the window *behind* the wallpaper. Inserting right
    // after the desktop window keeps widgets above it but below every app.
    let after = unsafe { GetShellWindow() };
    unsafe {
        let _ = SetWindowPos(
            hwnd,
            after,
            0,
            0,
            0,
            0,
            SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE,
        );
    }
}

pub fn apply_glass(hwnd: HWND, theme: &Theme) {
    apply_shape(hwnd, theme.radius);
}

// Windows rounds windows at its own fixed radius, and the acrylic accent layer
// ignores window regions, so a theme radius could never show through. Blur
// behind accepts a region: the blur (and with it the glass silhouette) follows
// the theme radius, while the CSS layer supplies tint, border and highlight.
fn apply_shape(hwnd: HWND, radius: f64) {
    unsafe {
        let pref = DWM_WINDOW_CORNER_PREFERENCE(1);
        let _ = DwmSetWindowAttribute(
            hwnd,
            DWMWA_WINDOW_CORNER_PREFERENCE,
            &pref as *const _ as *const c_void,
            std::mem::size_of::<DWM_WINDOW_CORNER_PREFERENCE>() as u32,
        );
        let mut rect = RECT::default();
        if GetClientRect(hwnd, &mut rect).is_err() {
            return;
        }
        let w = rect.right - rect.left;
        let h = rect.bottom - rect.top;
        if w <= 0 || h <= 0 {
            return;
        }
        let dpi = GetDpiForWindow(hwnd);
        let scale = if dpi > 0 { dpi as f64 / 96.0 } else { 1.0 };
        let d = (radius * scale * 2.0)
            .clamp(0.0, w.min(h) as f64)
            .round() as i32;

        let blur = CreateRoundRectRgn(0, 0, w + 1, h + 1, d, d);
        if !blur.0.is_null() {
            let bb = DWM_BLURBEHIND {
                dwFlags: DWM_BB_ENABLE | DWM_BB_BLURREGION,
                fEnable: BOOL::from(true),
                hRgnBlur: blur,
                fTransitionOnMaximized: BOOL::from(false),
            };
            let _ = DwmEnableBlurBehindWindow(hwnd, &bb);
            let _ = DeleteObject(blur);
        }

        let shape = CreateRoundRectRgn(0, 0, w + 1, h + 1, d, d);
        if !shape.0.is_null() {
            let _ = SetWindowRgn(hwnd, shape, BOOL::from(true));
        }
    }
}

fn round_corners(hwnd: HWND) {
    let pref = DWM_WINDOW_CORNER_PREFERENCE(2);
    unsafe {
        let _ = DwmSetWindowAttribute(
            hwnd,
            DWMWA_WINDOW_CORNER_PREFERENCE,
            &pref as *const _ as *const c_void,
            std::mem::size_of::<DWM_WINDOW_CORNER_PREFERENCE>() as u32,
        );
    }
}

pub fn init_widget(hwnd: HWND, theme: &Theme) {
    unsafe {
        let ex = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
        SetWindowLongPtrW(hwnd, GWL_EXSTYLE, ex | WS_EX_TOOLWINDOW.0 as isize);
    }
    apply_glass(hwnd, theme);
    sink(hwnd);
}

pub fn init_settings(hwnd: HWND) {
    round_corners(hwnd);
    let dark: BOOL = BOOL(1);
    unsafe {
        let _ = DwmSetWindowAttribute(
            hwnd,
            DWMWA_USE_IMMERSIVE_DARK_MODE,
            &dark as *const _ as *const c_void,
            4,
        );
    }
}

// GetSystemMetrics uses the same DPI awareness as this process, unlike
// Monitor::size(), which stays physical and breaks centering on scaled Windows.
pub fn screen_size() -> (i32, i32) {
    unsafe { (GetSystemMetrics(SM_CXSCREEN), GetSystemMetrics(SM_CYSCREEN)) }
}

fn class_name(hwnd: HWND) -> String {
    let mut buf = [0u16; 64];
    let n = unsafe { GetClassNameW(hwnd, &mut buf) };
    if n <= 0 {
        return String::new();
    }
    String::from_utf16_lossy(&buf[..n as usize])
}

fn is_desktop(hwnd: HWND) -> bool {
    if hwnd.0.is_null() {
        return true;
    }
    if hwnd == unsafe { GetShellWindow() } {
        return true;
    }
    matches!(
        class_name(hwnd).as_str(),
        "Progman" | "WorkerW" | "Shell_TrayWnd" | "NotifyIconOverflowWindow"
    )
}

pub fn start_watcher(app: AppHandle) {
    std::thread::spawn(move || loop {
        std::thread::sleep(std::time::Duration::from_millis(500));
        let state = app.state::<AppState>();
        let fg = unsafe { GetForegroundWindow() };
        let desktop = is_desktop(fg);
        state.desktop_visible.store(desktop, Ordering::Relaxed);
        if state.hidden.load(Ordering::Relaxed) {
            continue;
        }
        let widgets = state.config.lock().unwrap().widgets.clone();
        for w in widgets {
            let Some(win) = app.get_webview_window(&crate::windowing::label(&w.id)) else {
                continue;
            };
            let Some(hwnd) = hwnd_of(&win) else { continue };
            // Only re-stack when the desktop or one of our own widgets is in
            // front; otherwise an app owns the foreground and widgets stay put.
            if !desktop && fg != hwnd {
                continue;
            }
            if desktop && unsafe { IsIconic(hwnd) }.as_bool() {
                unsafe {
                    let _ = ShowWindow(hwnd, SW_SHOWNOACTIVATE);
                }
            }
            sink(hwnd);
        }
    });
}
