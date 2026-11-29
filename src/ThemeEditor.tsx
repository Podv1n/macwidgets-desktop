import type { Theme } from "./types";
import { DEFAULT_PERF, widgetVars } from "./theme";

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

function Slider({
  label,
  min,
  max,
  value,
  suffix,
  onChange,
}: {
  label: string;
  min: number;
  max: number;
  value: number;
  suffix: string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="slider-field">
      <div className="slider-head">
        <span>{label}</span>
        <span>
          {value}
          {suffix}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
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
      <div className="segmented">
        {(["liquid", "matte", "custom"] as const).map((mode) => (
          <button
            key={mode}
            className={value.mode === mode ? "on" : ""}
            onClick={() => set({ mode })}
          >
            {mode === "liquid"
              ? "Liquid Glass"
              : mode === "matte"
              ? "Матовое"
              : "Своё"}
          </button>
        ))}
      </div>
      <div className="color-grid">
        <ColorField label="Фон" value={value.bg} onChange={(bg) => set({ bg })} />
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
      <Slider
        label="Прозрачность фона"
        min={5}
        max={100}
        value={Math.round(value.bgOpacity * 100)}
        suffix="%"
        onChange={(v) => set({ bgOpacity: v / 100 })}
      />
      <Slider
        label="Размытие"
        min={0}
        max={60}
        value={Math.round(value.blur)}
        suffix="px"
        onChange={(blur) => set({ blur })}
      />
      <Slider
        label="Насыщенность"
        min={100}
        max={250}
        value={Math.round(value.saturate * 100)}
        suffix="%"
        onChange={(v) => set({ saturate: v / 100 })}
      />
      <Slider
        label="Скругление"
        min={0}
        max={44}
        value={Math.round(value.radius)}
        suffix="px"
        onChange={(radius) => set({ radius })}
      />
    </div>
  );
}

export function ThemePreview({ theme }: { theme: Theme }) {
  const vars = widgetVars(theme, DEFAULT_PERF);
  return (
    <div className="preview-stage">
      <div className="preview-bg" />
      <div
        className={`preview-widget mode-${theme.mode}`}
        style={vars}
      >
        <div className="preview-time">12:34</div>
        <div className="preview-date">суббота, 28 ноября</div>
        <div className="preview-pills">
          <i />
          <i />
          <i />
        </div>
      </div>
    </div>
  );
}
