import { useEffect, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import { api } from "./api";
import type {
  Config,
  Perf,
  Theme,
  Widget,
  WidgetKind,
  WidgetSize,
} from "./types";
import { KIND_META, KIND_ORDER, SIZE_LABEL, SIZE_NAME } from "./kinds";
import { DEFAULT_PERF, DEFAULT_THEME } from "./theme";
import ThemeEditor, { ThemePreview } from "./ThemeEditor";
import WidgetSettings from "./WidgetSettings";
import { useDebounced } from "./useDebounced";

type Tab = "widgets" | "theme" | "perf";

export default function Gallery({ initialWidget }: { initialWidget?: string }) {
  const [config, setConfig] = useState<Config | null>(null);
  const [tab, setTab] = useState<Tab>("widgets");
  const [selected, setSelected] = useState<string | undefined>(initialWidget);

  useEffect(() => {
    let alive = true;
    api
      .config()
      .then((c) => alive && setConfig(c))
      .catch(() => {});
    const un = listen<Config>("config://changed", (e) => {
      if (alive) setConfig(e.payload);
    });
    const un2 = listen<string>("settings://select", (e) => {
      setSelected(e.payload);
      setTab("widgets");
    });
    return () => {
      alive = false;
      un.then((f) => f());
      un2.then((f) => f());
    };
  }, []);

  if (!config) return <div className="settings-loading">Загрузка…</div>;
  const selectedWidget = config.widgets.find((w) => w.id === selected);

  return (
    <div className="settings-app">
      <header className="settings-header">
        <div className="brand">
          <span className="brand-dot" />
          MacWidgets
        </div>
        <nav className="tabs">
          <button
            className={tab === "widgets" ? "on" : ""}
            onClick={() => setTab("widgets")}
          >
            Виджеты
          </button>
          <button
            className={tab === "theme" ? "on" : ""}
            onClick={() => setTab("theme")}
          >
            Оформление
          </button>
          <button
            className={tab === "perf" ? "on" : ""}
            onClick={() => setTab("perf")}
          >
            Производительность
          </button>
        </nav>
        <button className="ghost" onClick={() => api.hideAll()}>
          Скрыть / показать
        </button>
      </header>

      {tab === "widgets" && (
        <WidgetsTab
          config={config}
          selected={selectedWidget}
          onSelect={setSelected}
        />
      )}
      {tab === "theme" && <ThemeTab config={config} />}
      {tab === "perf" && <PerfTab config={config} />}
    </div>
  );
}

function WidgetsTab({
  config,
  selected,
  onSelect,
}: {
  config: Config;
  selected?: Widget;
  onSelect: (id: string) => void;
}) {
  const add = async (kind: WidgetKind, size: WidgetSize) => {
    try {
      const w = await api.addWidget(kind, size);
      onSelect(w.id);
    } catch {
      /* ignore */
    }
  };

  return (
    <>
      <div className="columns">
        <section className="panel">
          <h2>Добавить виджет</h2>
          <div className="kind-grid">
            {KIND_ORDER.map((kind) => {
              const meta = KIND_META[kind];
              return (
                <div className="kind-card" key={kind}>
                  <div className="kind-glyph">{meta.glyph}</div>
                  <div className="kind-name">{meta.name}</div>
                  <div className="kind-desc">{meta.desc}</div>
                  <div className="kind-sizes">
                    {meta.sizes.map((size) => (
                      <button
                        key={size}
                        title={SIZE_NAME[size]}
                        onClick={() => add(kind, size)}
                      >
                        {SIZE_LABEL[size]}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="panel">
          <h2>На рабочем столе</h2>
          {config.widgets.length === 0 && (
            <p className="muted">Пока пусто — добавьте виджет слева.</p>
          )}
          <div className="widget-list">
            {config.widgets.map((w) => {
              const meta = KIND_META[w.kind];
              return (
                <div
                  key={w.id}
                  className={`widget-row ${
                    selected?.id === w.id ? "active" : ""
                  }`}
                  onClick={() => onSelect(w.id)}
                >
                  <span className="w-glyph">{meta?.glyph ?? "▢"}</span>
                  <span className="w-name">{meta?.name ?? w.kind}</span>
                  <select
                    value={w.size}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => {
                      api
                        .setSize(w.id, e.target.value as WidgetSize)
                        .catch(() => {});
                    }}
                  >
                    {(meta?.sizes ?? ["medium"]).map((s) => (
                      <option key={s} value={s}>
                        {SIZE_LABEL[s]} · {SIZE_NAME[s]}
                      </option>
                    ))}
                  </select>
                  <button
                    className="icon-btn danger"
                    title="Удалить"
                    onClick={(e) => {
                      e.stopPropagation();
                      api.removeWidget(w.id).catch(() => {});
                    }}
                  >
                    ×
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {selected && (
        <WidgetSettings key={selected.id} widget={selected} config={config} />
      )}
    </>
  );
}

function ThemeTab({ config }: { config: Config }) {
  const [theme, setTheme] = useState<Theme>(config.theme);
  useDebounced(theme, (t) => api.setTheme(t).catch(() => {}), 250);

  return (
    <section className="panel wide">
      <div className="panel-head">
        <h2>Оформление</h2>
        <button className="ghost" onClick={() => setTheme(DEFAULT_THEME)}>
          Сбросить
        </button>
      </div>
      <div className="theme-layout">
        <ThemeEditor value={theme} onChange={setTheme} />
        <ThemePreview theme={theme} />
      </div>
      <p className="hint">
        Liquid Glass — стилизация под macOS 26: размытие, блики, тонкая кромка и
        шум. WebView2 не умеет преломлять фон окна, поэтому это визуальное
        приближение. Матовое стекло ближе к классическому acrylic.
      </p>
    </section>
  );
}

function PerfTab({ config }: { config: Config }) {
  const [perf, setPerf] = useState<Perf>(config.perf);
  const [autostart, setAutostart] = useState(false);
  useDebounced(perf, (p) => api.setPerf(p).catch(() => {}), 200);

  useEffect(() => {
    api.autostart().then(setAutostart).catch(() => {});
  }, []);

  const update = (patch: Partial<Perf>) =>
    setPerf((p) => ({ ...p, ...patch }));

  return (
    <section className="panel wide">
      <div className="panel-head">
        <h2>Производительность</h2>
        <button
          className="ghost"
          onClick={() =>
            setPerf({
              statsIntervalMs: 5000,
              blurQuality: "low",
              animations: false,
              effects: "off",
              pauseHidden: true,
            })
          }
        >
          Режим экономии
        </button>
        <button className="ghost" onClick={() => setPerf(DEFAULT_PERF)}>
          Сбросить
        </button>
      </div>

      <div className="perf-grid">
        <label className="field">
          <span>Обновление системных данных</span>
          <select
            value={perf.statsIntervalMs}
            onChange={(e) =>
              update({ statsIntervalMs: Number(e.target.value) })
            }
          >
            <option value={1000}>Каждую секунду</option>
            <option value={2000}>Каждые 2 секунды</option>
            <option value={5000}>Каждые 5 секунд</option>
            <option value={10000}>Каждые 10 секунд</option>
          </select>
        </label>

        <label className="field">
          <span>Качество размытия</span>
          <select
            value={perf.blurQuality}
            onChange={(e) =>
              update({ blurQuality: e.target.value as Perf["blurQuality"] })
            }
          >
            <option value="low">Низкое — быстрее</option>
            <option value="medium">Среднее</option>
            <option value="high">Высокое — красивее</option>
          </select>
        </label>

        <label className="field">
          <span>Эффекты Liquid Glass</span>
          <select
            value={perf.effects}
            onChange={(e) =>
              update({ effects: e.target.value as Perf["effects"] })
            }
          >
            <option value="full">Полные</option>
            <option value="reduced">Уменьшенные</option>
            <option value="off">Выключены</option>
          </select>
        </label>

        <label className="switch">
          <input
            type="checkbox"
            checked={perf.animations}
            onChange={(e) => update({ animations: e.target.checked })}
          />
          <span>Анимации</span>
        </label>

        <label className="switch">
          <input
            type="checkbox"
            checked={perf.pauseHidden}
            onChange={(e) => update({ pauseHidden: e.target.checked })}
          />
          <span>Пауза, когда рабочий стол не виден</span>
        </label>

        <label className="switch">
          <input
            type="checkbox"
            checked={autostart}
            onChange={async (e) => {
              const on = e.target.checked;
              setAutostart(on);
              try {
                await api.setAutostart(on);
              } catch {
                setAutostart(!on);
              }
            }}
          />
          <span>Запускать вместе с Windows</span>
        </label>
      </div>

      <p className="hint">
        Каждый виджет — отдельное окно WebView2, примерно 40–60 МБ. Если
        виджетов много, включите режим экономии: эффекты выключатся, системные
        данные будут обновляться реже, а при скрытом рабочем столе опрос
        остановится.
      </p>
    </section>
  );
}
