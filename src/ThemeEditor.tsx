import { useEffect, useRef, useState } from "react";
import type { Theme } from "./types";
import { DEFAULT_PERF, widgetVars } from "./theme";
import { capitalize } from "./format";
import { Icon } from "./icons";
import { ColorPicker, RangeField, ToggleRow } from "./controls";

export type Backdrop = "cosmos" | "aurora" | "minimal";

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <div className="color-field">
      <span>{label}</span>
      <button
        ref={trigger}
        type="button"
        className="color-trigger"
        onClick={() =>
          setAnchor(
            anchor ? null : trigger.current!.getBoundingClientRect()
          )
        }
      >
        <i style={{ background: value }} />
        <code>{value.toUpperCase()}</code>
      </button>
      {anchor && (
        <ColorPicker
          value={value}
          anchor={anchor}
          trigger={trigger.current}
          onChange={onChange}
          onClose={() => setAnchor(null)}
        />
      )}
    </div>
  );
}

export default function ThemeEditor({
  value,
  onChange,
}: {
  value: Theme;
  onChange: (t: Theme) => void;
}) {
  const set = (patch: Partial<Theme>) => onChange({ ...value, ...patch });
  return (
    <div className="theme-editor">
      <div className="theme-group">
        <span className="settings-label">Пресет материала</span>
        <div className="seg">
          {(
            [
              ["liquid", "Liquid Glass"],
              ["matte", "Матовое"],
              ["custom", "Своё"],
            ] as const
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              className={value.mode === mode ? "on" : ""}
              onClick={() => set({ mode })}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="theme-group">
        <span className="settings-label">Палитра элементов</span>
        <div className="color-grid">
          <ColorField
            label="Фон"
            value={value.bg}
            onChange={(bg) => set({ bg })}
          />
          <ColorField
            label="Акцент"
            value={value.accent}
            onChange={(accent) => set({ accent })}
          />
          <ColorField
            label="Текст"
            value={value.text}
            onChange={(text) => set({ text })}
          />
        </div>
      </div>

      <div className="theme-sliders">
        <RangeField
          label="Прозрачность фона"
          min={5}
          max={100}
          value={Math.round(value.bgOpacity * 100)}
          suffix="%"
          onChange={(v) => set({ bgOpacity: v / 100 })}
        />
        <RangeField
          label="Скругление углов"
          min={0}
          max={44}
          value={Math.round(value.radius)}
          suffix=" px"
          onChange={(radius) => set({ radius })}
        />
      </div>

      <ToggleRow
        icon="sparkle"
        label="Стеклянная фаска и отблеск"
        desc="Specular highlight по верхнему краю"
        checked={value.sheen}
        onChange={(sheen) => set({ sheen })}
      />
      <p className="settings-hint">
        Прозрачность, скругление и фаска применяются сразу. Радиус размытия
        подложки задаёт Windows — он одинаковый для всех виджетов.
      </p>
    </div>
  );
}

export function ThemePreview({
  theme,
  backdrop,
}: {
  theme: Theme;
  backdrop: Backdrop;
}) {
  // Windows controls the backdrop blur radius, so the preview shows the same
  // fixed blur instead of the stored (no longer editable) theme values.
  const vars = widgetVars({ ...theme, blur: 26, saturate: 1.35 }, DEFAULT_PERF);
  const [now, setNow] = useState(new Date());
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const stage = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    x: number;
    y: number;
    ox: number;
    oy: number;
  } | null>(null);

  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(t);
  }, []);

  const clamp = (v: number, max: number) => Math.max(-max, Math.min(max, v));

  const follow = (e: React.PointerEvent) => {
    if (!box.current) return;
    const r = box.current.getBoundingClientRect();
    box.current.style.setProperty(
      "--mx",
      `${((e.clientX - r.left) / r.width) * 100}%`
    );
    box.current.style.setProperty(
      "--my",
      `${((e.clientY - r.top) / r.height) * 100}%`
    );
  };

  const down = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
    follow(e);
  };

  const move = (e: React.PointerEvent) => {
    follow(e);
    if (!drag.current || !stage.current || !box.current) return;
    const maxX = (stage.current.clientWidth - box.current.offsetWidth) / 2 - 12;
    const maxY =
      (stage.current.clientHeight - box.current.offsetHeight) / 2 - 12;
    setOffset({
      x: clamp(drag.current.ox + e.clientX - drag.current.x, Math.max(0, maxX)),
      y: clamp(drag.current.oy + e.clientY - drag.current.y, Math.max(0, maxY)),
    });
  };

  const time = now.toLocaleTimeString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const date = capitalize(
    now.toLocaleDateString("ru-RU", {
      weekday: "long",
      day: "numeric",
      month: "long",
    })
  );

  return (
    <div ref={stage} className={`preview-stage bg-${backdrop}`}>
      <div className="preview-art" />
      <div
        ref={box}
        className={`preview-widget mode-${theme.mode} ${
          theme.sheen ? "" : "sheen-off"
        }`}
        style={{ ...vars, transform: `translate(${offset.x}px, ${offset.y}px)` }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
        onDoubleClick={() => setOffset({ x: 0, y: 0 })}
      >
        <div className="pv-top">
          <span className="pv-label">
            <Icon name="clock" size={14} />
            ВРЕМЯ И ДАТА
          </span>
          <span className="pv-pill">
            Секунды: {now.getSeconds().toString().padStart(2, "0")}
          </span>
        </div>
        <div className="pv-time">{time}</div>
        <div className="pv-date">{date}</div>
        <div className="pv-foot">
          <span>
            <Icon name="location" size={13} />
            Локальное время
          </span>
          <span className="pv-dots">
            <i />
            <i />
            <i />
          </span>
        </div>
      </div>
    </div>
  );
}
