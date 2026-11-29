import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { Icon, type IconName } from "./icons";

export function ToggleRow({
  icon,
  label,
  desc,
  checked,
  onChange,
}: {
  icon?: IconName;
  label: ReactNode;
  desc?: ReactNode;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="toggle-row">
      {icon && (
        <span className="toggle-icon">
          <Icon name={icon} size={17} />
        </span>
      )}
      <span className="toggle-copy">
        <span>{label}</span>
        {desc && <small>{desc}</small>}
      </span>
      <span className="switch">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
        />
        <i />
      </span>
    </label>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="seg">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          className={value === o.value ? "on" : ""}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function RangeField({
  label,
  value,
  min,
  max,
  suffix,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  suffix: string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="range-field">
      <span className="range-head">
        <span>{label}</span>
        <b>
          {value}
          {suffix}
        </b>
      </span>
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

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace(/[^0-9a-f]/gi, "").padEnd(6, "0").slice(0, 6);
  const v = parseInt(h, 16) || 0;
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  return (
    "#" +
    [r, g, b]
      .map((n) =>
        Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0")
      )
      .join("")
  );
}

function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const rr = r / 255;
  const gg = g / 255;
  const bb = b / 255;
  const max = Math.max(rr, gg, bb);
  const d = max - Math.min(rr, gg, bb);
  let h = 0;
  if (d > 0) {
    if (max === rr) h = ((gg - bb) / d) % 6;
    else if (max === gg) h = (bb - rr) / d + 2;
    else h = (rr - gg) / d + 4;
    h = (h * 60 + 360) % 360;
  }
  return [h, max > 0 ? d / max : 0, max];
}

function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  const [r, g, b] =
    h < 60
      ? [c, x, 0]
      : h < 120
      ? [x, c, 0]
      : h < 180
      ? [0, c, x]
      : h < 240
      ? [0, x, c]
      : h < 300
      ? [x, 0, c]
      : [c, 0, x];
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}

const CP_WIDTH = 264;
const CP_HEIGHT = 316;

export function ColorPicker({
  value,
  anchor,
  trigger,
  onChange,
  onClose,
}: {
  value: string;
  anchor: DOMRect;
  trigger: HTMLElement | null;
  onChange: (hex: string) => void;
  onClose: () => void;
}) {
  const [hsv, setHsv] = useState<[number, number, number]>(() =>
    rgbToHsv(...hexToRgb(value))
  );
  const [draft, setDraft] = useState(value.toUpperCase());
  const pop = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const hue = useRef<HTMLDivElement>(null);
  const drag = useRef<"sv" | "hue" | null>(null);

  const left = Math.max(
    10,
    Math.min(anchor.left, window.innerWidth - CP_WIDTH - 10)
  );
  const top =
    anchor.bottom + CP_HEIGHT + 10 > window.innerHeight
      ? Math.max(10, anchor.top - CP_HEIGHT - 8)
      : anchor.bottom + 8;

  useEffect(() => {
    const down = (e: PointerEvent) => {
      const t = e.target as Node;
      if (pop.current?.contains(t) || trigger?.contains(t)) return;
      onClose();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    window.addEventListener("resize", onClose);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
      window.removeEventListener("resize", onClose);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const emit = (h: number, s: number, v: number) => {
    setHsv([h, s, v]);
    const hex = rgbToHex(...hsvToRgb(h, s, v));
    setDraft(hex.toUpperCase());
    onChange(hex);
  };

  const pickSv = (e: React.PointerEvent) => {
    const r = area.current!.getBoundingClientRect();
    emit(
      hsv[0],
      clamp01((e.clientX - r.left) / r.width),
      clamp01(1 - (e.clientY - r.top) / r.height)
    );
  };

  const pickHue = (e: React.PointerEvent) => {
    const r = hue.current!.getBoundingClientRect();
    emit(
      Math.min(359.9, clamp01((e.clientX - r.left) / r.width) * 360),
      hsv[1],
      hsv[2]
    );
  };

  const commitHex = () => {
    const clean = draft.startsWith("#") ? draft : `#${draft}`;
    if (/^#[0-9a-f]{6}$/i.test(clean)) {
      const [r, g, b] = hexToRgb(clean);
      setHsv(rgbToHsv(r, g, b));
      setDraft(clean.toUpperCase());
      onChange(clean.toLowerCase());
    } else {
      setDraft(rgbToHex(...hsvToRgb(...hsv)).toUpperCase());
    }
  };

  const [r, g, b] = hsvToRgb(...hsv);
  const hex = rgbToHex(r, g, b);

  return createPortal(
    <div ref={pop} className="cp-pop" style={{ left, top }}>
      <div
        ref={area}
        className="cp-area"
        style={{ backgroundColor: `hsl(${hsv[0]} 100% 50%)` }}
        onPointerDown={(e) => {
          drag.current = "sv";
          e.currentTarget.setPointerCapture(e.pointerId);
          pickSv(e);
        }}
        onPointerMove={(e) => drag.current === "sv" && pickSv(e)}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      >
        <span className="cp-white" />
        <span className="cp-black" />
        <i
          className="cp-knob"
          style={{ left: `${hsv[1] * 100}%`, top: `${(1 - hsv[2]) * 100}%` }}
        />
      </div>

      <div
        ref={hue}
        className="cp-hue"
        onPointerDown={(e) => {
          drag.current = "hue";
          e.currentTarget.setPointerCapture(e.pointerId);
          pickHue(e);
        }}
        onPointerMove={(e) => drag.current === "hue" && pickHue(e)}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      >
        <i
          className="cp-hue-knob"
          style={{ left: `${(hsv[0] / 360) * 100}%`, background: hex }}
        />
      </div>

      <div className="cp-bottom">
        <span className="cp-swatch" style={{ background: hex }} />
        <label className="cp-hex">
          <input
            value={draft}
            spellCheck={false}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commitHex}
            onKeyDown={(e) => e.key === "Enter" && commitHex()}
          />
        </label>
      </div>

      <div className="cp-rgb">
        {(
          [
            ["R", r],
            ["G", g],
            ["B", b],
          ] as const
        ).map(([ch, val]) => (
          <label key={ch} className="cp-num">
            <input
              value={Math.round(val)}
              inputMode="numeric"
              onChange={(e) => {
                const n = Math.min(
                  255,
                  parseInt(e.target.value.replace(/\D/g, ""), 10) || 0
                );
                const next: [number, number, number] =
                  ch === "R" ? [n, g, b] : ch === "G" ? [r, n, b] : [r, g, n];
                emit(...rgbToHsv(...next));
              }}
            />
            <span>{ch}</span>
          </label>
        ))}
      </div>
    </div>,
    document.body
  );
}
