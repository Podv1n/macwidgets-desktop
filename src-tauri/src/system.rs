use crate::AppState;
use serde::{Deserialize, Serialize};
use std::sync::atomic::Ordering;
use std::time::{Duration, Instant};
use sysinfo::{Disks, Networks, System};
use tauri::{AppHandle, Emitter, Manager};

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct Battery {
    pub percent: u8,
    pub charging: bool,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct SystemStats {
    pub cpu: f32,
    pub mem_used: u64,
    pub mem_total: u64,
    pub disk_used: u64,
    pub disk_total: u64,
    pub net_rx: u64,
    pub net_tx: u64,
    pub battery: Option<Battery>,
}

fn battery() -> Option<Battery> {
    use windows::Win32::System::Power::{GetSystemPowerStatus, SYSTEM_POWER_STATUS};
    let mut status = SYSTEM_POWER_STATUS::default();
    unsafe {
        GetSystemPowerStatus(&mut status).ok()?;
    }
    if status.BatteryLifePercent == 255 {
        return None;
    }
    Some(Battery {
        percent: status.BatteryLifePercent,
        charging: status.ACLineStatus == 1 || (status.BatteryFlag & 8) != 0,
    })
}

fn collect(
    sys: &System,
    disks: &Disks,
    nets: &Networks,
    last: &mut Option<(u64, u64, Instant)>,
) -> SystemStats {
    let mut disk_total = 0u64;
    let mut disk_used = 0u64;
    for d in disks.iter() {
        disk_total += d.total_space();
        disk_used += d.total_space().saturating_sub(d.available_space());
    }

    let (rx_total, tx_total) = nets.iter().fold((0u64, 0u64), |(rx, tx), (_, n)| {
        (rx + n.total_received(), tx + n.total_transmitted())
    });
    let now = Instant::now();
    let (net_rx, net_tx) = if let Some((pr, pt, at)) = *last {
        let secs = now.duration_since(at).as_secs_f64().max(0.001);
        (
            ((rx_total.saturating_sub(pr)) as f64 / secs) as u64,
            ((tx_total.saturating_sub(pt)) as f64 / secs) as u64,
        )
    } else {
        (0, 0)
    };
    *last = Some((rx_total, tx_total, now));

    SystemStats {
        cpu: sys.global_cpu_usage(),
        mem_used: sys.used_memory(),
        mem_total: sys.total_memory(),
        disk_used,
        disk_total,
        net_rx,
        net_tx,
        battery: battery(),
    }
}

pub fn start(app: AppHandle) {
    std::thread::spawn(move || {
        let mut sys = System::new_all();
        let mut disks = Disks::new_with_refreshed_list();
        let mut nets = Networks::new_with_refreshed_list();
        let mut last: Option<(u64, u64, Instant)> = None;
        loop {
            let (interval, paused) = {
                let state = app.state::<AppState>();
                let cfg = state.config.lock().unwrap();
                (
                    cfg.perf.stats_interval_ms.clamp(500, 30_000),
                    cfg.perf.pause_hidden && !state.desktop_visible.load(Ordering::Relaxed),
                )
            };
            std::thread::sleep(Duration::from_millis(interval));
            if paused {
                continue;
            }
            sys.refresh_cpu_usage();
            sys.refresh_memory();
            disks.refresh(true);
            nets.refresh(true);
            let stats = collect(&sys, &disks, &nets, &mut last);
            {
                let state = app.state::<AppState>();
                *state.stats.lock().unwrap() = stats.clone();
            }
            let _ = app.emit("system://stats", stats);
        }
    });
}
