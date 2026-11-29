import { useState } from "react";
import { api } from "./api";
import type { City, Theme, Widget, Config } from "./types";
import { KIND_META, SIZE_NAME } from "./kinds";
import ThemeEditor from "./ThemeEditor";
import { useDebounced } from "./useDebounced";

function ClockSettings({
  widget,
  set,
}: {
  widget: Widget;
  set: (patch: Record<string, any>) => void;
}) {
  const s = {
    format24: true,
    seconds: false,
    analog: false,
    showDate: true,
    ...widget.settings,
  };
  return (
    <div className="check-grid">
      <label className="switch">
        <input
          type="checkbox"
          checked={s.format24}
          onChange={(e) => set({ format24: e.target.checked })}
        />
        <span>24-часовой формат</span>
      </label>
      <label className="switch">
        <input
          type="checkbox"
          checked={s.seconds}
          onChange={(e) => set({ seconds: e.target.checked })}
        />
        <span>Секунды</span>
      </label>
      <label className="switch">
        <input
          type="checkbox"
          checked={s.analog}
          onChange={(e) => set({ analog: e.target.checked })}
        />
        <span>Аналоговый циферблат</span>
      </label>
      <label className="switch">
        <input
          type="checkbox"
          checked={s.showDate}
          onChange={(e) => set({ showDate: e.target.checked })}
        />
        <span>Показывать дату</span>
      </label>
    </div>
  );
}

function WeatherSettings({
  widget,
  set,
}: {
  widget: Widget;
  set: (patch: Record<string, any>) => void;
}) {
  const s = {
    city: "Москва",
    lat: 55.7558,
    lon: 37.6173,
    ...widget.settings,
  };
  const [q, setQ] = useState("");
  const [results, setResults] = useState<City[]>([]);
  const [busy, setBusy] = useState(false);

  const search = async () => {
    if (!q.trim()) return;
    setBusy(true);
    try {
      setResults(await api.searchCity(q.trim()));
    } catch {
      setResults([]);
    }
    setBusy(false);
  };

  return (
    <div className="city-settings">
      <div className="current-city">
        Сейчас: <b>{s.city}</b>
      </div>
      <div className="search-row">
        <input
          value={q}
          placeholder="Город"
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && search()}
        />
        <button onClick={search} disabled={busy}>
          {busy ? "…" : "Найти"}
        </button>
      </div>
      {results.map((c, i) => (
        <button
          key={`${c.latitude}-${c.longitude}-${i}`}
          className="city-result"
          onClick={() => {
            set({ city: c.name, lat: c.latitude, lon: c.longitude });
            setResults([]);
            setQ("");
          }}
        >
          {c.name}
          {c.admin1 ? `, ${c.admin1}` : ""}
          {c.country ? `, ${c.country}` : ""}
        </button>
      ))}
    </div>
  );
}

function PhotoSettings({
  widget,
  set,
}: {
  widget: Widget;
  set: (patch: Record<string, any>) => void;
}) {
  const s = { folder: "", intervalSec: 20, shuffle: false, ...widget.settings };
  return (
    <div className="photo-settings">
      <div className="folder-row">
        <span className="folder-path" title={s.folder}>
          {s.folder || "Папка не выбрана"}
        </span>
        <button
          onClick={async () => {
            const folder = await api.pickFolder().catch(() => null);
            if (folder) set({ folder });
          }}
        >
          Выбрать
        </button>
      </div>
      <label className="field">
        <span>Интервал смены, сек</span>
        <input
          type="number"
          min={5}
          value={s.intervalSec}
          onChange={(e) => set({ intervalSec: Number(e.target.value) })}
        />
      </label>
      <label className="switch">
        <input
          type="checkbox"
          checked={s.shuffle}
          onChange={(e) => set({ shuffle: e.target.checked })}
        />
        <span>Случайный порядок</span>
      </label>
    </div>
  );
}

export default function WidgetSettings({
  widget,
  config,
}: {
  widget: Widget;
  config: Config;
}) {
  const meta = KIND_META[widget.kind];
  const [override, setOverride] = useState(!!widget.themeOverride);
  const [theme, setTheme] = useState<Theme>(widget.themeOverride ?? config.theme);

  const set = (patch: Record<string, any>) => {
    api
      .updateSettings(widget.id, { ...widget.settings, ...patch })
      .catch(() => {});
  };

  useDebounced(
    theme,
    (t) => {
      if (override) api.setWidgetTheme(widget.id, t).catch(() => {});
    },
    200
  );

  const toggleOverride = (on: boolean) => {
    setOverride(on);
    api.setWidgetTheme(widget.id, on ? theme : null).catch(() => {});
  };

  return (
    <section className="panel wide">
      <div className="panel-head">
        <h2>Настройки · {meta.name}</h2>
        <span className="badge">{SIZE_NAME[widget.size]}</span>
      </div>
      <div className="settings-two">
        <div className="widget-specific">
          {widget.kind === "clock" && <ClockSettings widget={widget} set={set} />}
          {widget.kind === "weather" && (
            <WeatherSettings widget={widget} set={set} />
          )}
          {widget.kind === "photo" && <PhotoSettings widget={widget} set={set} />}
          {["system", "notes", "calendar", "music"].includes(widget.kind) && (
            <p className="muted">
              У этого виджета нет отдельных настроек — всё делается прямо на
              виджете.
            </p>
          )}
        </div>
        <div className="override">
          <label className="switch">
            <input
              type="checkbox"
              checked={override}
              onChange={(e) => toggleOverride(e.target.checked)}
            />
            <span>Своё оформление</span>
          </label>
          {override && <ThemeEditor value={theme} onChange={setTheme} />}
          {!override && (
            <p className="muted">Используется общая тема из вкладки «Оформление».</p>
          )}
        </div>
      </div>
    </section>
  );
}
