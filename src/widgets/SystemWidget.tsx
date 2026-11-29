import { useEffect, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import { api } from "../api";
import type { SystemStats } from "../types";
import { bytes, rate } from "../format";
import type { WidgetProps } from "./types";

const DEFAULT_METRICS = ["cpu", "mem", "disk", "net", "battery"];

function Metric({
  label,
  value,
  pct,
}: {
  label: string;
  value: string;
  pct: number;
}) {
  return (
    <div className="metric">
      <div className="metric-head">
        <span>{label}</span>
        <span>{value}</span>
      </div>
      <div className="bar">
        <i style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} />
      </div>
    </div>
  );
}

function Spark({ data }: { data: number[] }) {
  const pts = data
    .map((v, i) => {
      const x = (i / Math.max(1, data.length - 1)) * 100;
      const y = 30 - (Math.min(100, Math.max(0, v)) / 100) * 28;
      return `${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(" ");
  return (
    <svg className="spark" viewBox="0 0 100 30" preserveAspectRatio="none">
      <polyline points={pts} fill="none" stroke="var(--w-accent)" strokeWidth="1.4" />
    </svg>
  );
}

export function SystemWidget({ widget, size }: WidgetProps) {
  const [stats, setStats] = useState<SystemStats | null>(null);
  const [hist, setHist] = useState<number[]>([]);

  const s = {
    metrics: DEFAULT_METRICS,
    showGraph: true,
    ...(widget.settings ?? {}),
  };
  const metrics: string[] = Array.isArray(s.metrics) ? s.metrics : DEFAULT_METRICS;
  const has = (m: string) => metrics.includes(m);

  useEffect(() => {
    let alive = true;
    api
      .stats()
      .then((s) => {
        if (alive) {
          setStats(s);
          setHist([s.cpu]);
        }
      })
      .catch(() => {});
    const un = listen<SystemStats>("system://stats", (e) => {
      if (!alive) return;
      setStats(e.payload);
      setHist((h) => [...h.slice(-39), e.payload.cpu]);
    });
    return () => {
      alive = false;
      un.then((f) => f());
    };
  }, []);

  if (!stats) return <div className="empty">Загрузка…</div>;

  const mem = stats.memTotal ? (stats.memUsed / stats.memTotal) * 100 : 0;
  const disk = stats.diskTotal ? (stats.diskUsed / stats.diskTotal) * 100 : 0;

  return (
    <div className={`sys size-${size}`}>
      {has("cpu") && (
        <Metric label="CPU" value={`${Math.round(stats.cpu)}%`} pct={stats.cpu} />
      )}
      {has("mem") && (
        <Metric
          label="Память"
          value={`${bytes(stats.memUsed)} / ${bytes(stats.memTotal)}`}
          pct={mem}
        />
      )}
      {has("disk") && (
        <Metric
          label="Диск"
          value={`${bytes(stats.diskUsed)} / ${bytes(stats.diskTotal)}`}
          pct={disk}
        />
      )}
      {size === "large" && s.showGraph && <Spark data={hist} />}
      {(has("net") || (has("battery") && stats.battery)) && (
        <div className="sys-foot">
          {has("net") && <span>↓ {rate(stats.netRx)}</span>}
          {has("net") && <span>↑ {rate(stats.netTx)}</span>}
          {has("battery") && stats.battery && (
            <span>
              {stats.battery.charging ? "⚡" : "🔋"} {stats.battery.percent}%
            </span>
          )}
        </div>
      )}
    </div>
  );
}
