import { invoke } from "@tauri-apps/api/core";
import type {
  City,
  Config,
  MediaState,
  SystemStats,
  Theme,
  Weather,
  Widget,
  WidgetKind,
  WidgetSize,
  Perf,
} from "./types";

export const api = {
  config: () => invoke<Config>("get_config"),
  widget: (id: string) => invoke<Widget>("get_widget", { id }),
  addWidget: (kind: WidgetKind, size: WidgetSize) =>
    invoke<Widget>("add_widget", { kind, size }),
  removeWidget: (id: string) => invoke<void>("remove_widget", { id }),
  setSize: (id: string, size: WidgetSize) =>
    invoke<void>("set_widget_size", { id, size }),
  updateSettings: (id: string, settings: Record<string, any>) =>
    invoke<void>("update_widget_settings", { id, settings }),
  syncPosition: (id: string) => invoke<void>("sync_position", { id }),
  setTheme: (theme: Theme) => invoke<void>("set_theme", { theme }),
  setWidgetTheme: (id: string, theme: Theme | null) =>
    invoke<void>("set_widget_theme", { id, theme }),
  setPerf: (perf: Perf) => invoke<void>("set_perf", { perf }),
  alignWidgets: () => invoke<void>("align_widgets"),
  appMemory: () => invoke<number>("app_memory"),
  openSettings: (widgetId?: string) =>
    invoke<void>("open_settings", { widgetId }),
  hideAll: () => invoke<void>("hide_all"),
  quit: () => invoke<void>("quit_app"),
  stats: () => invoke<SystemStats>("get_system_stats"),
  searchCity: (q: string) => invoke<City[]>("search_city", { q }),
  weather: (lat: number, lon: number, city: string) =>
    invoke<Weather>("get_weather", { lat, lon, city }),
  pickFolder: () => invoke<string | null>("pick_photo_folder"),
  photos: (folder: string) => invoke<string[]>("list_photos", { folder }),
  media: () => invoke<MediaState>("media_state"),
  mediaAction: (action: string) =>
    invoke<void>("media_action", { action }),
  autostart: () => invoke<boolean>("get_autostart"),
  setAutostart: (enabled: boolean) =>
    invoke<void>("set_autostart", { enabled }),
};
