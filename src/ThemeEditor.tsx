import { useEffect, useState } from "react";
import type { Theme } from "./types";
import { DEFAULT_PERF, widgetVars } from "./theme";
import { capitalize } from "./format";
import { Icon } from "./icons";
import { RangeField, ToggleRow } from "./controls";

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
  return (
    <label className="color-field">
      <span>{label}</span>
      <div className="color-input">
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        <code>{value.toUpperCase()}</code>
      </div>
    </label>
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
          label="Размытие (Blur)"
          min={0}
          max={60}
          value={Math.round(value.blur)}
          suffix=" px"
          onChange={(blur) => set({ blur })}
        />
        <RangeField
          label="Насыщенность подложки"
          min={100}
          max={250}
          value={Math.round(value.saturate * 100)}
          suffix="%"
          onChange={(v) => set({ saturate: v / 100 })}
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
  const vars = widgetVars(theme, DEFAULT_PERF);
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(t);
  }, []);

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
    <div className={`preview-stage bg-${backdrop}`}>
      <div className="preview-stars" />
      <div
        className={`preview-widget mode-${theme.mode} ${
          theme.sheen ? "" : "sheen-off"
        }`}
        style={vars}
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
