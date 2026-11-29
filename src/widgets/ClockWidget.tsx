import { useEffect, useState } from "react";
import type { WidgetProps } from "./types";
import { capitalize } from "../format";

function two(n: number): string {
  return n.toString().padStart(2, "0");
}

export function ClockWidget({ widget, size }: WidgetProps) {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(t);
  }, []);

  const s = {
    format24: true,
    seconds: false,
    analog: false,
    showDate: true,
    ...(widget.settings ?? {}),
  };
  const hours = now.getHours();
  const minutes = now.getMinutes();
  const seconds = now.getSeconds();
  const time = s.format24
    ? `${two(hours)}:${two(minutes)}${s.seconds ? `:${two(seconds)}` : ""}`
    : `${hours % 12 || 12}:${two(minutes)}${s.seconds ? `:${two(seconds)}` : ""} ${
        hours < 12 ? "AM" : "PM"
      }`;
  const date = capitalize(
    now.toLocaleDateString("ru-RU", {
      weekday: "long",
      day: "numeric",
      month: "long",
    })
  );

  if (s.analog) {
    const secA = seconds * 6;
    const minA = minutes * 6 + seconds * 0.1;
    const hrA = (hours % 12) * 30 + minutes * 0.5;
    return (
      <div className={`clock analog size-${size}`}>
        <svg viewBox="0 0 100 100" className="clock-face">
          <circle cx="50" cy="50" r="47" className="face-bg" />
          {Array.from({ length: 12 }).map((_, i) => {
            const a = ((i * 30 - 90) * Math.PI) / 180;
            return (
              <line
                key={i}
                x1={50 + Math.cos(a) * 41}
                y1={50 + Math.sin(a) * 41}
                x2={50 + Math.cos(a) * 46}
                y2={50 + Math.sin(a) * 46}
                className="tick"
              />
            );
          })}
          <line
            x1="50"
            y1="50"
            x2={50 + Math.cos(((hrA - 90) * Math.PI) / 180) * 25}
            y2={50 + Math.sin(((hrA - 90) * Math.PI) / 180) * 25}
            className="hand hour"
          />
          <line
            x1="50"
            y1="50"
            x2={50 + Math.cos(((minA - 90) * Math.PI) / 180) * 36}
            y2={50 + Math.sin(((minA - 90) * Math.PI) / 180) * 36}
            className="hand min"
          />
          <line
            x1="50"
            y1="50"
            x2={50 + Math.cos(((secA - 90) * Math.PI) / 180) * 39}
            y2={50 + Math.sin(((secA - 90) * Math.PI) / 180) * 39}
            className="hand sec"
          />
          <circle cx="50" cy="50" r="2.4" className="pin" />
        </svg>
        {s.showDate && <div className="clock-date">{date}</div>}
      </div>
    );
  }

  return (
    <div className={`clock digital size-${size}`}>
      <div className="clock-time">{time}</div>
      {s.showDate && <div className="clock-date">{date}</div>}
    </div>
  );
}
