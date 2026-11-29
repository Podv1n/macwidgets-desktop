import type { CSSProperties } from "react";
import type { Perf, Theme } from "./types";

export const DEFAULT_THEME: Theme = {
  mode: "liquid",
  bg: "#141417",
  bgOpacity: 0.42,
  blur: 32,
  saturate: 1.7,
  accent: "#0a84ff",
  text: "#ffffff",
  radius: 26,
  sheen: true,
};

export const DEFAULT_PERF: Perf = {
  statsIntervalMs: 2000,
  blurQuality: "medium",
  animations: true,
  effects: "full",
  pauseHidden: true,
};

export function hexRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const v = parseInt(h.length >= 6 ? h.slice(0, 6) : "141417", 16);
  if (Number.isNaN(v)) return [20, 20, 23];
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

export function rgba(hex: string, alpha: number): string {
  const [r, g, b] = hexRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function blurPx(theme: Theme, perf: Perf): number {
  const q =
    perf.blurQuality === "low" ? 0.45 : perf.blurQuality === "high" ? 1.5 : 1;
  const effectScale = perf.effects === "off" ? 0 : perf.effects === "reduced" ? 0.6 : 1;
  return Math.min(theme.blur * q * effectScale, 56);
}

export function widgetVars(theme: Theme, perf: Perf): CSSProperties {
  return {
    "--w-bg": rgba(theme.bg, theme.bgOpacity),
    "--w-blur": `${blurPx(theme, perf)}px`,
    "--w-saturate": `${theme.saturate}`,
    "--w-accent": theme.accent,
    "--w-accent-soft": rgba(theme.accent, 0.2),
    "--w-text": theme.text,
    "--w-radius": `${theme.radius}px`,
    "--w-border":
      theme.mode === "liquid" ? (theme.sheen ? "0.22" : "0.1") : "0.12",
    "--w-sheen":
      theme.sheen && theme.mode === "liquid"
        ? "rgba(255,255,255,0.22)"
        : "transparent",
  } as CSSProperties;
}

export function themeClass(theme: Theme, perf: Perf): string {
  const classes = ["widget-root", `mode-${theme.mode}`, `effects-${perf.effects}`];
  if (!theme.sheen) classes.push("sheen-off");
  if (!perf.animations) classes.push("no-anim");
  return classes.join(" ");
}
