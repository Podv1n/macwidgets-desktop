import { useEffect, useRef, useState } from "react";
import { api } from "./api";
import type { City, Config, Theme, Widget, WidgetKind } from "./types";
import { KIND_META, SIZE_NAME } from "./kinds";
import ThemeEditor from "./ThemeEditor";
import { useDebounced } from "./useDebounced";
import { Icon } from "./icons";
import { Segmented, ToggleRow } from "./controls";

type Setter = (patch: Record<string, any>) => void;

const METRICS = [
  ["cpu", "CPU"],
  ["mem", "Память"],
  ["disk", "Диск"],
  ["net", "Сеть"],
  ["battery", "Батарея"],
] as const;

// "Сбросить" restores display options only. Notes text, calendar events and the
// photo folder are user content and must survive a reset.
const RESET_KEYS: Record<WidgetKind, string[]> = {
  clock: ["format24", "seconds", "analog", "showDate"],
  weather: ["showDetails", "showForecast"],
  system: ["metrics", "showGraph"],
  notes: ["fontSize"],
  calendar: ["firstDay", "weekNumbers"],
  photo: ["intervalSec", "shuffle"],
  music: ["showArt", "showProgress"],
};

function ClockSettings({ widget, set }: { widget: Widget; set: Setter }) {
  const s = {
    format24: true,
    seconds: false,
    analog: false,
    showDate: true,
    ...widget.settings,
  };
  return (
    <>
      <div className="settings-field">
        <span className="settings-label">Формат времени</span>
        <Segmented
          value={s.format24 ? "24" : "12"}
          options={[
            { value: "24", label: "24 часа" },
            { value: "12", label: "12 часов" },
          ]}
          onChange={(v) => set({ format24: v === "24" })}
        />
      </div>
      <div className="toggle-stack">
        <ToggleRow
          icon="clock"
          label="Секунды"
          checked={s.seconds}
          onChange={(v) => set({ seconds: v })}
        />
        <ToggleRow
          icon="gauge"
          label="Аналоговый циферблат"
          checked={s.analog}
          onChange={(v) => set({ analog: v })}
        />
        <ToggleRow
          icon="calendar"
          label="Показывать дату"
          checked={s.showDate}
          onChange={(v) => set({ showDate: v })}
        />
      </div>
    </>
  );
}

function WeatherSettings({ widget, set }: { widget: Widget; set: Setter }) {
  const s = {
    city: "Москва",
    lat: 55.7558,
    lon: 37.6173,
    showDetails: true,
    showForecast: true,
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
    <>
      <div className="settings-field span-2">
        <span className="settings-label">
          Город <em className="settings-hint">сейчас: {s.city}</em>
        </span>
        <div className="well">
          <Icon name="search" size={15} />
          <input
            value={q}
            placeholder="Найти город"
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && search()}
          />
          <button className="well-btn" onClick={search} disabled={busy}>
            {busy ? "…" : "Найти"}
          </button>
        </div>
        {results.length > 0 && (
          <div className="city-results">
            {results.map((c, i) => (
              <button
                key={`${c.latitude}-${c.longitude}-${i}`}
                className="city-result"
                onClick={() => {
                  set({
                    city: c.name,
                    lat: c.latitude,
                    lon: c.longitude,
                  });
                  setResults([]);
                  setQ("");
                }}
              >
                <Icon name="location" size={14} />
                <span>
                  {c.name}
                  {c.admin1 ? `, ${c.admin1}` : ""}
                  {c.country ? `, ${c.country}` : ""}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
      <ToggleRow
        icon="droplet"
        label="Детали погоды"
        desc="Ощущается, влажность и ветер"
        checked={s.showDetails}
        onChange={(v) => set({ showDetails: v })}
      />
      <ToggleRow
        icon="calendar"
        label="Прогноз на дни"
        desc="Показывается в крупном размере"
        checked={s.showForecast}
        onChange={(v) => set({ showForecast: v })}
      />
    </>
  );
}

function SystemSettings({ widget, set }: { widget: Widget; set: Setter }) {
  const s = {
    metrics: METRICS.map(([id]) => id) as string[],
    showGraph: true,
    ...widget.settings,
  };
  const metrics: string[] = Array.isArray(s.metrics)
    ? s.metrics
    : METRICS.map(([id]) => id);

  const toggle = (id: string) => {
    const on = metrics.includes(id);
    if (on && metrics.length === 1) return;
    set({
      metrics: on ? metrics.filter((m) => m !== id) : [...metrics, id],
    });
  };

  return (
    <>
      <div className="settings-field span-2">
        <span className="settings-label">Метрики</span>
        <div className="chips">
          {METRICS.map(([id, label]) => (
            <button
              key={id}
              className={`chip ${metrics.includes(id) ? "on" : ""}`}
              onClick={() => toggle(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <span className="settings-hint">Должна остаться хотя бы одна метрика</span>
      </div>
      <ToggleRow
        icon="chart"
        label="График CPU"
        desc="История последних измерений, крупный размер"
        checked={s.showGraph}
        onChange={(v) => set({ showGraph: v })}
      />
    </>
  );
}

function NotesSettings({ widget, set }: { widget: Widget; set: Setter }) {
  const s = { fontSize: "normal", ...widget.settings };
  return (
    <div className="settings-field span-2">
      <span className="settings-label">Размер текста</span>
      <Segmented
        value={s.fontSize}
        options={[
          { value: "small", label: "Мелкий" },
          { value: "normal", label: "Обычный" },
          { value: "large", label: "Крупный" },
        ]}
        onChange={(v) => set({ fontSize: v })}
      />
    </div>
  );
}

function CalendarSettings({ widget, set }: { widget: Widget; set: Setter }) {
  const s = { firstDay: "monday", weekNumbers: false, ...widget.settings };
  return (
    <>
      <div className="settings-field">
        <span className="settings-label">Первый день недели</span>
        <Segmented
          value={s.firstDay}
          options={[
            { value: "monday", label: "Понедельник" },
            { value: "sunday", label: "Воскресенье" },
          ]}
          onChange={(v) => set({ firstDay: v })}
        />
      </div>
      <ToggleRow
        icon="calendar"
        label="Показывать номера недель"
        desc="Колонка с номером недели слева"
        checked={s.weekNumbers}
        onChange={(v) => set({ weekNumbers: v })}
      />
    </>
  );
}

function PhotoSettings({ widget, set }: { widget: Widget; set: Setter }) {
  const s = { folder: "", intervalSec: 20, shuffle: false, ...widget.settings };
  return (
    <>
      <div className="settings-field span-2">
        <span className="settings-label">Папка с фотографиями</span>
        <div className="well">
          <Icon name="folder" size={15} />
          <span className="well-text" title={s.folder}>
            {s.folder || "Папка не выбрана"}
          </span>
          <button
            className="well-btn"
            onClick={async () => {
              const folder = await api.pickFolder().catch(() => null);
              if (folder) set({ folder });
            }}
          >
            Выбрать
          </button>
        </div>
      </div>
      <label className="range-field">
        <span className="range-head">
          <span>Интервал смены</span>
          <b>{s.intervalSec} с</b>
        </span>
        <input
          type="range"
          min={5}
          max={120}
          step={5}
          value={s.intervalSec}
          onChange={(e) => set({ intervalSec: Number(e.target.value) })}
        />
      </label>
      <ToggleRow
        icon="shuffle"
        label="Случайный порядок"
        checked={s.shuffle}
        onChange={(v) => set({ shuffle: v })}
      />
    </>
  );
}

function MusicSettings({ widget, set }: { widget: Widget; set: Setter }) {
  const s = { showArt: true, showProgress: true, ...widget.settings };
  return (
    <>
      <ToggleRow
        icon="photo"
        label="Показывать обложку"
        checked={s.showArt}
        onChange={(v) => set({ showArt: v })}
      />
      <ToggleRow
        icon="play"
        label="Показывать прогресс"
        desc="Полоса и время трека"
        checked={s.showProgress}
        onChange={(v) => set({ showProgress: v })}
      />
    </>
  );
}

export default function WidgetSettings({
  widget,
  config,
  onClose,
}: {
  widget: Widget;
  config: Config;
  onClose: () => void;
}) {
  const meta = KIND_META[widget.kind];
  const [override, setOverride] = useState(!!widget.themeOverride);
  const [theme, setTheme] = useState<Theme>(
    widget.themeOverride ?? config.theme
  );
  const settingsRef = useRef<Record<string, any>>(widget.settings ?? {});

  useEffect(() => {
    settingsRef.current = widget.settings ?? {};
  }, [widget.settings]);

  const set: Setter = (patch) => {
    settingsRef.current = { ...settingsRef.current, ...patch };
    api.updateSettings(widget.id, settingsRef.current).catch(() => {});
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
    <section className="panel settings-panel">
      <div className="settings-head">
        <div className="settings-title">
          <span className={`kind-icon tone-${meta.tone}`}>
            <Icon name={meta.icon} size={17} />
          </span>
          <h2>Настройки · {meta.name}</h2>
          <span className="meta-badge">Размер: {SIZE_NAME[widget.size]}</span>
          <span className="meta-badge id">
            ID #{widget.kind.slice(0, 3).toUpperCase()}-
            {widget.id.slice(0, 4).toUpperCase()}
          </span>
        </div>
        <label className="override-pill">
          <span className="switch">
            <input
              type="checkbox"
              checked={override}
              onChange={(e) => toggleOverride(e.target.checked)}
            />
            <i />
          </span>
          <span className="override-copy">
            <span>Своё оформление</span>
            <small>
              {override
                ? "Только для этого виджета"
                : "Общая тема из вкладки «Оформление»"}
            </small>
          </span>
        </label>
      </div>

      <div className="settings-body-grid">
        {widget.kind === "clock" && <ClockSettings widget={widget} set={set} />}
        {widget.kind === "weather" && (
          <WeatherSettings widget={widget} set={set} />
        )}
        {widget.kind === "system" && (
          <SystemSettings widget={widget} set={set} />
        )}
        {widget.kind === "notes" && <NotesSettings widget={widget} set={set} />}
        {widget.kind === "calendar" && (
          <CalendarSettings widget={widget} set={set} />
        )}
        {widget.kind === "photo" && <PhotoSettings widget={widget} set={set} />}
        {widget.kind === "music" && <MusicSettings widget={widget} set={set} />}
      </div>

      {override && (
        <div className="override-editor">
          <ThemeEditor value={theme} onChange={setTheme} />
        </div>
      )}

      <div className="settings-actions">
        <button
          className="btn"
          onClick={() => {
            const next = { ...settingsRef.current };
            for (const key of RESET_KEYS[widget.kind] ?? []) delete next[key];
            settingsRef.current = next;
            api.updateSettings(widget.id, next).catch(() => {});
          }}
        >
          <Icon name="refresh" size={15} />
          Сбросить
        </button>
        <button className="btn primary" onClick={onClose}>
          <Icon name="check" size={16} />
          Готово
        </button>
      </div>
    </section>
  );
}
