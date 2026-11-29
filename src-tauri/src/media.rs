use base64::{engine::general_purpose::STANDARD, Engine};
use serde::Serialize;
use windows::core::Interface;
use windows::Media::Control::{
    GlobalSystemMediaTransportControlsSession,
    GlobalSystemMediaTransportControlsSessionManager,
    GlobalSystemMediaTransportControlsSessionPlaybackStatus,
};
use windows::Storage::Streams::{DataReader, IRandomAccessStream};
use windows::Win32::System::Com::{CoInitializeEx, CoUninitialize, COINIT_MULTITHREADED};

#[derive(Serialize, Clone, Debug, Default)]
#[serde(rename_all = "camelCase")]
pub struct MediaState {
    pub active: bool,
    pub title: String,
    pub artist: String,
    pub album: String,
    pub playing: bool,
    pub position: f64,
    pub duration: f64,
    pub art: Option<String>,
}

fn run_com<T: Send + 'static>(f: impl FnOnce() -> Option<T> + Send + 'static) -> Option<T> {
    std::thread::spawn(move || {
        unsafe {
            let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
        }
        let out = std::panic::catch_unwind(std::panic::AssertUnwindSafe(f))
            .ok()
            .flatten();
        unsafe {
            CoUninitialize();
        }
        out
    })
    .join()
    .ok()
    .flatten()
}

fn manager() -> Option<GlobalSystemMediaTransportControlsSessionManager> {
    GlobalSystemMediaTransportControlsSessionManager::RequestAsync()
        .ok()?
        .get()
        .ok()
}

fn thumbnail(
    props: &windows::Media::Control::GlobalSystemMediaTransportControlsSessionMediaProperties,
) -> Option<String> {
    let reference = props.Thumbnail().ok()?;
    let stream = reference.OpenReadAsync().ok()?.get().ok()?;
    let size = stream.Size().ok()? as u32;
    if size == 0 || size > 8_000_000 {
        return None;
    }
    let base: IRandomAccessStream = stream.cast().ok()?;
    let reader = DataReader::CreateDataReader(&base).ok()?;
    reader.LoadAsync(size).ok()?.get().ok()?;
    let mut buf = vec![0u8; size as usize];
    reader.ReadBytes(&mut buf).ok()?;
    let mime = if buf.starts_with(&[0x89, 0x50, 0x4E, 0x47]) {
        "image/png"
    } else if buf.starts_with(&[0xFF, 0xD8]) {
        "image/jpeg"
    } else {
        "image/png"
    };
    Some(format!("data:{mime};base64,{}", STANDARD.encode(&buf)))
}

fn state_inner() -> Option<MediaState> {
    let session: GlobalSystemMediaTransportControlsSession = manager()?.GetCurrentSession().ok()?;
    let props = session.TryGetMediaPropertiesAsync().ok()?.get().ok()?;
    let playing = session
        .GetPlaybackInfo()
        .ok()?
        .PlaybackStatus()
        .ok()?
        == GlobalSystemMediaTransportControlsSessionPlaybackStatus::Playing;
    let (position, duration) = if let Ok(timeline) = session.GetTimelineProperties() {
        let p = timeline
            .Position()
            .map(|t| t.Duration as f64 / 10_000_000.0)
            .unwrap_or(0.0);
        let d = timeline
            .EndTime()
            .map(|t| t.Duration as f64 / 10_000_000.0)
            .unwrap_or(0.0);
        (p.max(0.0), d.max(0.0))
    } else {
        (0.0, 0.0)
    };
    Some(MediaState {
        active: true,
        title: props.Title().map(|s| s.to_string()).unwrap_or_default(),
        artist: props.Artist().map(|s| s.to_string()).unwrap_or_default(),
        album: props.AlbumTitle().map(|s| s.to_string()).unwrap_or_default(),
        playing,
        position,
        duration,
        art: thumbnail(&props),
    })
}

pub fn state() -> MediaState {
    run_com(state_inner).unwrap_or_default()
}

pub fn action(action: &str) -> Result<(), String> {
    let action = action.to_string();
    run_com(move || {
        let session = manager()?.GetCurrentSession().ok()?;
        match action.as_str() {
            "play" => {
                session.TryPlayAsync().ok()?.get().ok()?;
            }
            "pause" => {
                session.TryPauseAsync().ok()?.get().ok()?;
            }
            "toggle" => {
                session.TryTogglePlayPauseAsync().ok()?.get().ok()?;
            }
            "next" => {
                session.TrySkipNextAsync().ok()?.get().ok()?;
            }
            "prev" => {
                session.TrySkipPreviousAsync().ok()?.get().ok()?;
            }
            _ => {}
        }
        Some(())
    })
    .ok_or_else(|| "Нет активного плеера".to_string())
}
