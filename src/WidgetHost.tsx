import { useEffect, useRef, useState } from "react";
import type { ComponentType } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { listen } from "@tauri-apps/api/event";
import { api } from "./api";
import type { Config, Widget } from "./types";
import { themeClass, widgetVars } from "./theme";
import { ClockWidget } from "./widgets/ClockWidget";
import { WeatherWidget } from "./widgets/WeatherWidget";
import { SystemWidget } from "./widgets/SystemWidget";
import { NotesWidget } from "./widgets/NotesWidget";
import { CalendarWidget } from "./widgets/CalendarWidget";
import { PhotoWidget } from "./widgets/PhotoWidget";
import { MusicWidget } from "./widgets/MusicWidget";
import type { WidgetProps } from "./widgets/types";

const COMPONENTS: Record<string, ComponentType<WidgetProps>> = {
  clock: ClockWidget,
  weather: WeatherWidget,
  system: SystemWidget,
  notes: NotesWidget,
  calendar: CalendarWidget,
  photo: PhotoWidget,
  music: MusicWidget,
};

export default function WidgetHost({ id }: { id: string }) {
  const [config, setConfig] = useState<Config | null>(null);

  useEffect(() => {
    let alive = true;
    api
      .config()
      .then((c) => alive && setConfig(c))
      .catch(() => {});
    const un = listen<Config>("config://changed", (e) => {
      if (alive) setConfig(e.payload);
    });
    return () => {
      alive = false;
      un.then((f) => f());
    };
  }, []);

  const widget = config?.widgets.find((w) => w.id === id);
  if (!config || !widget) return null;
  return <WidgetFrame key={widget.id} widget={widget} config={config} />;
}

function WidgetFrame({ widget, config }: { widget: Widget; config: Config }) {
  const theme = widget.themeOverride ?? config.theme;
  const root = useRef<HTMLDivElement>(null);
  const Component = COMPONENTS[widget.kind] ?? ClockWidget;

  useEffect(() => {
    const win = getCurrentWindow();
    let timer: number | undefined;
    let armed = false;
    let stop = false;
    const arm = window.setTimeout(() => {
      armed = true;
    }, 900);
    const un = win.onMoved(() => {
      if (!armed || stop) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        api.syncPosition(widget.id).catch(() => {});
      }, 350);
    });
    return () => {
      stop = true;
      window.clearTimeout(timer);
      window.clearTimeout(arm);
      un.then((f) => f());
    };
  }, [widget.id]);

  const drag = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const el = e.target as HTMLElement;
    if (el.closest("button, input, textarea, select, a, [data-no-drag]")) return;
    getCurrentWindow()
      .startDragging()
      .catch(() => {});
  };

  const sheen = (e: React.PointerEvent) => {
    if (
      theme.mode !== "liquid" ||
      config.perf.effects === "off" ||
      !root.current
    )
      return;
    const r = root.current.getBoundingClientRect();
    root.current.style.setProperty(
      "--mx",
      `${((e.clientX - r.left) / r.width) * 100}%`
    );
    root.current.style.setProperty(
      "--my",
      `${((e.clientY - r.top) / r.height) * 100}%`
    );
  };

  return (
    <div
      ref={root}
      className={themeClass(theme, config.perf)}
      style={widgetVars(theme, config.perf)}
      data-size={widget.size}
      onPointerDown={drag}
      onPointerUp={() => {
        window.setTimeout(() => {
          api.syncPosition(widget.id).catch(() => {});
        }, 350);
      }}
      onPointerMove={sheen}
      onContextMenu={(e) => {
        e.preventDefault();
        api.openSettings(widget.id).catch(() => {});
      }}
      onDoubleClick={() => api.openSettings(widget.id).catch(() => {})}
    >
      <div className="glass">
        <div className="content">
          <Component widget={widget} config={config} size={widget.size} />
        </div>
      </div>
    </div>
  );
}
