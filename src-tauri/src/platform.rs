use crate::store::{hex_rgb, Theme};
use crate::AppState;
use raw_window_handle::{HasWindowHandle, RawWindowHandle};
use std::ffi::c_void;
use std::sync::atomic::Ordering;
use tauri::{AppHandle, Manager, WebviewWindow};
use windows::Win32::Foundation::{BOOL, HWND};
use windows::Win32::Graphics::Dwm::{
    DwmSetWindowAttribute, DWMWA_USE_IMMERSIVE_DARK_MODE, DWMWA_WINDOW_CORNER_PREFERENCE,
    DWM_WINDOW_CORNER_PREFERENCE,
};
use windows::Win32::System::LibraryLoader::{GetModuleHandleW, GetProcAddress};
use windows::Win32::UI::WindowsAndMessaging::{
    GetClassNameW, GetForegroundWindow, GetShellWindow, GetSystemMetrics, GetWindowLongPtrW,
    IsIconic, SetWindowLongPtrW, SetWindowPos, ShowWindow, GWL_EXSTYLE, SM_CXSCREEN, SM_CYSCREEN,
    SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE, SW_SHOWNOACTIVATE, WS_EX_TOOLWINDOW,
};

const WCA_ACCENT_POLICY: u32 = 19;
const ACCENT_ENABLE_ACRYLICBLURBEHIND: i32 = 4;

#[repr(C)]
struct AccentPolicy {
    accent_state: i32,
    accent_flags: i32,
    gradient_color: u32,
    animation_id: i32,
}

#[repr(C)]
struct WindowCompositionAttributeData {
    attribute: u32,
    data: *mut c_void,
    size: usize,
}

// SetWindowCompositionAttribute is undocumented: user32.dll exports it, but the
// import library does not, so it has to be resolved at runtime.
type SetWindowCompositionAttributeFn =
    unsafe extern "system" fn(HWND, *mut WindowCompositionAttributeData) -> i32;

fn set_window_composition_attribute() -> Option<SetWindowCompositionAttributeFn> {
    static FN: std::sync::OnceLock<Option<SetWindowCompositionAttributeFn>> =
        std::sync::OnceLock::new();
    *FN.get_or_init(|| unsafe {
        let user32 = GetModuleHandleW(windows::core::w!("user32.dll")).ok()?;
        let proc = GetProcAddress(user32, windows::core::s!("SetWindowCompositionAttribute"))?;
        Some(std::mem::transmute::<
            unsafe extern "system" fn() -> isize,
            SetWindowCompositionAttributeFn,
        >(proc))
    })
}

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
    let (r, g, b) = hex_rgb(&theme.bg);
    let alpha = (theme.bg_opacity.clamp(0.03, 0.98) * 255.0) as u32;
    let color = (alpha << 24) | ((b as u32) << 16) | ((g as u32) << 8) | (r as u32);
    let mut policy = AccentPolicy {
        accent_state: ACCENT_ENABLE_ACRYLICBLURBEHIND,
        accent_flags: 2,
        gradient_color: color,
        animation_id: 0,
    };
    let mut data = WindowCompositionAttributeData {
        attribute: WCA_ACCENT_POLICY,
        data: &mut policy as *mut AccentPolicy as *mut c_void,
        size: std::mem::size_of::<AccentPolicy>(),
    };
    unsafe {
        if let Some(f) = set_window_composition_attribute() {
            f(hwnd, &mut data);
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
    round_corners(hwnd);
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
