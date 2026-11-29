import { useEffect, useRef, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import logo from "./assets/logo.png";
import { api } from "./api";
import type {
  Config,
  Perf,
  SystemStats,
  Theme,
  Widget,
  WidgetKind,
  WidgetSize,
} from "./types";
import { KIND_META, KIND_ORDER, SIZE_LABEL, SIZE_NAME } from "./kinds";
import { DEFAULT_PERF, DEFAULT_THEME } from "./theme";
import ThemeEditor, { ThemePreview, type Backdrop } from "./ThemeEditor";
import WidgetSettings from "./WidgetSettings";
import { useDebounced } from "./useDebounced";
import { bytes } from "./format";
import { Icon } from "./icons";
import { ToggleRow } from "./controls";

type Tab = "widgets" | "theme" | "perf";

const TABS: { id: Tab; label: string }[] = [
  { id: "widgets", label: "Виджеты" },
  { id: "theme", label: "Оформление" },
  { id: "perf", label: "Производительность" },
];

export default function Gallery({ initialWidget }: { initialWidget?: string }) {
  const [config, setConfig] = useState<Config | null>(null);
  const [tab, setTab] = useState<Tab>("widgets");
  const [selected, setSelected] = useState<string | undefined>(initialWidget);
  const autoSelected = useRef(false);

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

  useEffect(() => {
    if (!config || autoSelected.current) return;
    autoSelected.current = true;
    if (!selected && config.widgets.length) setSelected(config.widgets[0].id);
  }, [config, selected]);

  if (!config) return <div className="settings-loading">Загрузка…</div>;
  const selectedWidget = config.widgets.find((w) => w.id === selected);
  const win = getCurrentWindow();

  return (
    <div className="settings-app">
      <header className="topbar" data-tauri-drag-region>
        <div className="brand" data-tauri-drag-region>
          <img className="brand-logo" src={logo} alt="" draggable={false} />
          <span className="brand-name">MacWidgets</span>
          <span className="brand-version">v0.1 LIQUID</span>
        </div>

        <nav className="top-tabs">
          {TABS.map((t) => (
            <button
              key={t.id}
              className={tab === t.id ? "on" : ""}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </nav>

        <div className="top-actions">
          <button
            className="hide-btn"
            title="Скрыть или показать виджеты"
            onClick={() => api.hideAll().catch(() => {})}
          >
            <Icon name="eye" size={16} />
            Скрыть / показать
          </button>
          <div className="avatar" title="MacWidgets">
            <Icon name="person" size={16} />
          </div>
          <div className="win-controls">
            <button
              title="Свернуть"
              onClick={() => win.minimize().catch(() => {})}
            >
              <Icon name="minimize" size={15} />
            </button>
            <button
              title="Развернуть"
              onClick={() => win.toggleMaximize().catch(() => {})}
            >
              <Icon name="maximize" size={14} />
            </button>
            <button
              className="close"
              title="Закрыть"
              onClick={() => win.close().catch(() => {})}
            >
              <Icon name="close" size={15} />
            </button>
          </div>
        </div>
      </header>

      <main className="studio">
        <div className="studio-inner">
          <div className="glow glow-a" />
          <div className="glow glow-b" />

          {tab === "widgets" && (
            <WidgetsTab
              config={config}
              selected={selectedWidget}
              onSelect={setSelected}
              onClose={() => setSelected(undefined)}
            />
          )}
          {tab === "theme" && <ThemeTab config={config} />}
          {tab === "perf" && <PerfTab config={config} />}

          <footer className="studio-footer">
            <span className="footer-status">
              <i />
              Acrylic Runtime активен · DirectComposition
            </span>
            <span>© 2026 MacWidgets</span>
          </footer>
        </div>
      </main>
    </div>
  );
}

function WidgetsTab({
  config,
  selected,
  onSelect,
  onClose,
}: {
  config: Config;
  selected?: Widget;
  onSelect: (id: string) => void;
  onClose: () => void;
}) {
  const [mem, setMem] = useState(0);

  useEffect(() => {
    let alive = true;
    const load = () =>
      api
        .appMemory()
        .then((v) => alive && setMem(v))
        .catch(() => {});
    load();
    const t = window.setInterval(load, 3000);
    return () => {
      alive = false;
      window.clearInterval(t);
    };
  }, []);

  const add = async (kind: WidgetKind, size: WidgetSize) => {
    try {
      const w = await api.addWidget(kind, size);
      onSelect(w.id);
    } catch {
      /* ignore */
    }
  };

  const remove = (id: string) => {
    if (selected?.id === id) onClose();
    api.removeWidget(id).catch(() => {});
  };

  return (
    <>
      <div className="studio-grid">
        <section className="panel">
          <div className="panel-title">
            <i className="title-dot" />
            <h2>Добавить виджет</h2>
            <span className="panel-badge">{KIND_ORDER.length} доступно</span>
          </div>

          <div className="kind-grid">
            {KIND_ORDER.map((kind) => {
              const meta = KIND_META[kind];
              return (
                <div
                  key={kind}
                  className={`kind-card tone-${meta.tone} ${
                    kind === "music" ? "wide" : ""
                  }`}
                >
                  <div className="kind-main">
                    <span className="kind-icon">
                      <Icon name={meta.icon} size={20} />
                    </span>
                    <div className="kind-text">
                      <div className="kind-name-row">
                        <span className="kind-name">{meta.name}</span>
                        {kind === "music" && (
                          <span className="kind-tag">Spotify &amp; Win</span>
                        )}
                      </div>
                      <div className="kind-desc">{meta.desc}</div>
                    </div>
                  </div>
                  <div className="kind-foot">
                    <span className="kind-size-label">Размер</span>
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

        <section className="panel desk-panel">
          <div className="panel-title">
            <Icon name="desktop" size={20} className="title-icon" />
            <h2>На рабочем столе</h2>
            <span className="panel-badge">{config.widgets.length}</span>
          </div>

          {config.widgets.length === 0 && (
            <p className="empty-note">Пока пусто — добавьте виджет слева.</p>
          )}

          <div className="active-list">
            {config.widgets.map((w) => {
              const meta = KIND_META[w.kind];
              return (
                <div
                  key={w.id}
                  className={`active-row ${
                    selected?.id === w.id ? "active" : ""
                  }`}
                  onClick={() => onSelect(w.id)}
                >
                  <span className={`row-icon tone-${meta.tone}`}>
                    <Icon name={meta.icon} size={18} />
                  </span>
                  <span className="row-name">{meta.name}</span>
                  <span className="row-size">
                    <select
                      value={w.size}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) =>
                        api
                          .setSize(w.id, e.target.value as WidgetSize)
                          .catch(() => {})
                      }
                    >
                      {(meta.sizes ?? ["medium"]).map((s) => (
                        <option key={s} value={s}>
                          {SIZE_LABEL[s]} · {SIZE_NAME[s]}
                        </option>
                      ))}
                    </select>
                    <Icon name="chevron" size={14} />
                  </span>
                  <button
                    className="row-remove"
                    title="Удалить виджет"
                    onClick={(e) => {
                      e.stopPropagation();
                      remove(w.id);
                    }}
                  >
                    <Icon name="close" size={15} />
                  </button>
                </div>
              );
            })}
          </div>

          <div className="desk-foot">
            <Icon name="memory" size={15} />
            <span title="Рабочий набор процесса MacWidgets">
              Память: {mem ? `~${bytes(mem)}` : "…"}
            </span>
            <button
              className="desk-action"
              title="Привязать все виджеты к сетке"
              onClick={() => api.alignWidgets().catch(() => {})}
            >
              <Icon name="grid" size={15} />
              Выровнять по сетке
            </button>
          </div>
        </section>
      </div>

      {selected && (
        <WidgetSettings
          key={selected.id}
          widget={selected}
          config={config}
          onClose={onClose}
        />
      )}
    </>
  );
}

function ThemeTab({ config }: { config: Config }) {
  const [theme, setTheme] = useState<Theme>(config.theme);
  const [backdrop, setBackdrop] = useState<Backdrop>("cosmos");
  useDebounced(theme, (t) => api.setTheme(t).catch(() => {}), 250);

  return (
    <>
      <div className="page-head">
        <span className="page-icon">
          <Icon name="palette" size={22} />
        </span>
        <div>
          <h1>Оформление</h1>
          <p>Кастомизация материалов рендеринга и световых фасок Liquid Glass</p>
        </div>
        <div className="page-actions">
          <button className="btn" onClick={() => setTheme(DEFAULT_THEME)}>
            <Icon name="refresh" size={15} />
            Сбросить
          </button>
        </div>
      </div>

      <div className="theme-layout">
        <section className="panel theme-panel">
          <ThemeEditor value={theme} onChange={setTheme} />
          <div className="info-box">
            <Icon name="info" size={16} />
            <p>
              <b>Liquid Glass</b> — визуальная стилизация под macOS Sonoma /
              Sequoia: динамическое размытие, блики, стеклянная фаска и тонкий
              микрошум. Матовое стекло ближе к классическому Windows Acrylic.
            </p>
          </div>
        </section>

        <div className="theme-side">
          <section className="panel preview-panel">
            <ThemePreview theme={theme} backdrop={backdrop} />
            <div className="preview-caption">
              <span>
                <Icon name="eye" size={14} />
                Перетаскивайте виджет для проверки преломления
              </span>
              <span className="preview-mode">DIRECTCOMPOSITION · 60 FPS</span>
            </div>
          </section>

          <section className="panel backdrop-panel">
            <div className="backdrop-label">
              <Icon name="photo" size={18} />
              <div>
                <span>Подложка предпросмотра</span>
                <small>Тестирование контраста и читаемости стекла</small>
              </div>
            </div>
            <div className="backdrop-options">
              {(
                [
                  ["cosmos", "Космос", "star"],
                  ["aurora", "Северное сияние", "aurora"],
                  ["minimal", "Минимал", "moon"],
                ] as const
              ).map(([id, label, icon]) => (
                <button
                  key={id}
                  className={backdrop === id ? "on" : ""}
                  onClick={() => setBackdrop(id)}
                >
                  <Icon name={icon} size={16} />
                  {label}
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>
    </>
  );
}

function useFps(): number {
  const [fps, setFps] = useState(0);
  useEffect(() => {
    let raf = 0;
    let frames = 0;
    let last = performance.now();
    const tick = (t: number) => {
      frames++;
      if (t - last >= 500) {
        setFps(Math.round((frames * 1000) / (t - last)));
        frames = 0;
        last = t;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return fps;
}

function PerfTab({ config }: { config: Config }) {
  const [perf, setPerf] = useState<Perf>(config.perf);
  const [autostart, setAutostart] = useState(false);
  const [stats, setStats] = useState<SystemStats | null>(null);
  const [mem, setMem] = useState(0);
  const fps = useFps();
  useDebounced(perf, (p) => api.setPerf(p).catch(() => {}), 200);

  useEffect(() => {
    api.autostart().then(setAutostart).catch(() => {});
    api.stats().then(setStats).catch(() => {});
    const un = listen<SystemStats>("system://stats", (e) => setStats(e.payload));
    return () => {
      un.then((f) => f());
    };
  }, []);

  useEffect(() => {
    let alive = true;
    const load = () =>
      api
        .appMemory()
        .then((v) => alive && setMem(v))
        .catch(() => {});
    load();
    const t = window.setInterval(load, 3000);
    return () => {
      alive = false;
      window.clearInterval(t);
    };
  }, []);

  const update = (patch: Partial<Perf>) => setPerf((p) => ({ ...p, ...patch }));
  const economy =
    perf.blurQuality === "low" &&
    perf.effects === "off" &&
    !perf.animations &&
    perf.pauseHidden;

  const toggleEconomy = () =>
    setPerf(
      economy
        ? DEFAULT_PERF
        : {
            statsIntervalMs: 5000,
            blurQuality: "low",
            animations: false,
            effects: "off",
            pauseHidden: true,
          }
    );

  const memText = bytes(mem || 0);
  const [memNum, memUnit] = memText.split(" ");
  const cpu = stats?.cpu ?? 0;
  const memPct = Math.min(100, (mem / (250 * 1024 * 1024)) * 100);

  return (
    <>
      <div className="page-head">
        <span className="page-icon">
          <Icon name="gauge" size={22} />
        </span>
        <div>
          <h1>Производительность</h1>
          <p>Тонкая настройка рендеринга, эффектов и фонового опроса</p>
        </div>
        <div className="page-actions">
          <span className={`eco-badge ${economy ? "on" : ""}`}>
            <i />
            Режим экономии: {economy ? "Включён" : "Выключен"}
          </span>
          <button className="btn" onClick={toggleEconomy}>
            <Icon name="bolt" size={15} />
            Режим экономии
          </button>
          <button className="btn" onClick={() => setPerf(DEFAULT_PERF)}>
            <Icon name="refresh" size={15} />
            Сбросить
          </button>
        </div>
      </div>

      <section className="panel">
        <div className="perf-grid">
          <label className="perf-field">
            <span className="field-head">
              <span>Обновление системных данных</span>
              <em>Опрос сенсоров</em>
            </span>
            <select
              className="select-well"
              value={perf.statsIntervalMs}
              onChange={(e) =>
                update({ statsIntervalMs: Number(e.target.value) })
              }
            >
              <option value={1000}>Каждую секунду</option>
              <option value={2000}>Каждые 2 секунды</option>
              <option value={5000}>Каждые 5 секунд (рекомендуется)</option>
              <option value={10000}>Каждые 10 секунд</option>
            </select>
          </label>

          <label className="perf-field">
            <span className="field-head">
              <span>Качество размытия</span>
              <em>Acrylic Pipeline</em>
            </span>
            <select
              className="select-well"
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

          <label className="perf-field">
            <span className="field-head">
              <span>Эффекты Liquid Glass</span>
              <em>GPU Shaders</em>
            </span>
            <select
              className="select-well"
              value={perf.effects}
              onChange={(e) =>
                update({ effects: e.target.value as Perf["effects"] })
              }
            >
              <option value="full">Полные — блики, размытие, кромка</option>
              <option value="reduced">Уменьшенные</option>
              <option value="off">Выключены</option>
            </select>
          </label>

          <ToggleRow
            icon="play"
            label="Плавные анимации интерфейса"
            desc="Переходы виджетов и галереи"
            checked={perf.animations}
            onChange={(v) => update({ animations: v })}
          />

          <ToggleRow
            icon="eye"
            label="Пауза, когда рабочий стол не виден"
            desc="Останавливать опрос при развёрнутых окнах и играх"
            checked={perf.pauseHidden}
            onChange={(v) => update({ pauseHidden: v })}
          />

          <ToggleRow
            icon="power"
            label="Запускать вместе с Windows"
            desc="Автоматический фоновый запуск при входе"
            checked={autostart}
            onChange={async (on) => {
              setAutostart(on);
              try {
                await api.setAutostart(on);
              } catch {
                setAutostart(!on);
              }
            }}
          />
        </div>
      </section>

      <div className="telemetry">
        <div className="telemetry-head">
          <Icon name="chart" size={16} />
          Телеметрия ресурсов в реальном времени
          <span>LIVE SAMPLE</span>
        </div>
        <div className="telemetry-grid">
          <div className="stat-tile">
            <div className="tile-label">
              <span>Окна</span>
              <Icon name="desktop" size={15} />
            </div>
            <div className="tile-value">{config.widgets.length}</div>
            <div className="tile-sub">Изолированный WebView2</div>
            <div className="tile-bar">
              <i style={{ width: `${Math.min(100, config.widgets.length * 10)}%` }} />
            </div>
          </div>

          <div className="stat-tile">
            <div className="tile-label">
              <span>Память</span>
              <Icon name="memory" size={15} />
            </div>
            <div className="tile-value">
              {memNum}
              <span>{memUnit}</span>
            </div>
            <div className="tile-sub">Рабочий набор процесса</div>
            <div className="tile-bar">
              <i style={{ width: `${memPct}%` }} />
            </div>
          </div>

          <div className="stat-tile">
            <div className="tile-label">
              <span>Нагрузка CPU</span>
              <Icon name="gauge" size={15} />
            </div>
            <div className="tile-value">
              {cpu.toFixed(1)}
              <span>%</span>
            </div>
            <div className="tile-sub">Средняя по системе</div>
            <div className="tile-bar">
              <i style={{ width: `${Math.min(100, cpu)}%` }} />
            </div>
          </div>

          <div className="stat-tile">
            <div className="tile-label">
              <span>Частота кадров</span>
              <Icon name="refresh" size={15} />
            </div>
            <div className="tile-value">
              {fps || "—"}
              <span>FPS</span>
            </div>
            <div className="tile-sub">requestAnimationFrame</div>
            <div className="tile-bar">
              <i style={{ width: `${Math.min(100, (fps / 60) * 100)}%` }} />
            </div>
          </div>
        </div>
      </div>

      <div className="info-box">
        <Icon name="info" size={16} />
        <p>
          Каждый виджет работает как изолированное окно WebView2. Режим экономии
          снижает частоту опроса, отключает тяжёлые эффекты размытия и
          останавливает обновление, когда рабочий стол не виден.
        </p>
      </div>
    </>
  );
}
