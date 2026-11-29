export type WidgetKind =
  | "clock"
  | "weather"
  | "system"
  | "notes"
  | "calendar"
  | "photo"
  | "music";

export type WidgetSize = "small" | "medium" | "large";
export type ThemeMode = "liquid" | "matte" | "custom";
export type BlurQuality = "low" | "medium" | "high";
export type Effects = "full" | "reduced" | "off";

export interface Theme {
  mode: ThemeMode;
  bg: string;
  bgOpacity: number;
  blur: number;
  saturate: number;
  accent: string;
  text: string;
  radius: number;
  sheen: boolean;
}

export interface Perf {
  statsIntervalMs: number;
  blurQuality: BlurQuality;
  animations: boolean;
  effects: Effects;
  pauseHidden: boolean;
}

export interface Widget {
  id: string;
  kind: WidgetKind;
  size: WidgetSize;
  x: number;
  y: number;
  w: number;
  h: number;
  settings: Record<string, any>;
  themeOverride: Theme | null;
}

export interface Config {
  version: number;
  grid: number;
  theme: Theme;
  perf: Perf;
  widgets: Widget[];
}

export interface Battery {
  percent: number;
  charging: boolean;
}

export interface SystemStats {
  cpu: number;
  memUsed: number;
  memTotal: number;
  diskUsed: number;
  diskTotal: number;
  netRx: number;
  netTx: number;
  battery: Battery | null;
}

export interface Daily {
  date: string;
  code: number;
  max: number;
  min: number;
}

export interface Weather {
  temp: number;
  feels: number;
  humidity: number;
  wind: number;
  code: number;
  isDay: boolean;
  city: string;
  daily: Daily[];
}

export interface City {
  name: string;
  country?: string;
  admin1?: string;
  latitude: number;
  longitude: number;
}

export interface MediaState {
  active: boolean;
  title: string;
  artist: string;
  album: string;
  playing: boolean;
  position: number;
  duration: number;
  art: string | null;
}

export interface CalendarEvent {
  date: string;
  title: string;
}
