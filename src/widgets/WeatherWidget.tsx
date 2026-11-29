import { useEffect, useState } from "react";
import { api } from "../api";
import type { Weather } from "../types";
import type { WidgetProps } from "./types";

function weatherInfo(code: number, isDay: boolean): { icon: string; label: string } {
  if (code === 0) return { icon: isDay ? "☀️" : "🌙", label: "Ясно" };
  if (code === 1 || code === 2)
    return { icon: isDay ? "🌤️" : "☁️", label: "Малооблачно" };
  if (code === 3) return { icon: "☁️", label: "Облачно" };
  if (code === 45 || code === 48) return { icon: "🌫️", label: "Туман" };
  if ([51, 53, 55, 56, 57].includes(code))
    return { icon: "🌦️", label: "Морось" };
  if ([61, 63, 65, 66, 67].includes(code))
    return { icon: "🌧️", label: "Дождь" };
  if ([71, 73, 75, 77].includes(code))
    return { icon: "🌨️", label: "Снег" };
  if ([80, 81, 82].includes(code)) return { icon: "🌦️", label: "Ливень" };
  if ([85, 86].includes(code)) return { icon: "🌨️", label: "Снегопад" };
  if ([95, 96, 99].includes(code)) return { icon: "⛈️", label: "Гроза" };
  return { icon: "🌡️", label: "—" };
}

const DEFAULTS = {
  lat: 55.7558,
  lon: 37.6173,
  city: "Москва",
  showDetails: true,
  showForecast: true,
};

export function WeatherWidget({ widget, size }: WidgetProps) {
  const s = { ...DEFAULTS, ...(widget.settings ?? {}) };
  const [data, setData] = useState<Weather | null>(null);
  const [error, setError] = useState(false);
  const key = `${s.lat},${s.lon},${s.city}`;

  useEffect(() => {
    let alive = true;
    setError(false);
    const load = () => {
      api
        .weather(Number(s.lat), Number(s.lon), String(s.city))
        .then((w) => {
          if (alive) {
            setData(w);
            setError(false);
          }
        })
        .catch(() => alive && setError(true));
    };
    load();
    const t = window.setInterval(load, 15 * 60 * 1000);
    return () => {
      alive = false;
      window.clearInterval(t);
    };
  }, [key]);

  if (!data) {
    return (
      <div className="weather placeholder">
        <div className="weather-city">{s.city}</div>
        <div className="weather-temp">{error ? "—" : "…"}</div>
        <div className="weather-desc">
          {error ? "Нет данных о погоде" : "Загрузка"}
        </div>
      </div>
    );
  }

  const info = weatherInfo(data.code, data.isDay);
  return (
    <div className={`weather size-${size}`}>
      <div className="weather-top">
        <div>
          <div className="weather-city">{data.city}</div>
          <div className="weather-temp">{Math.round(data.temp)}°</div>
          <div className="weather-desc">{info.label}</div>
        </div>
        <div className="weather-icon">{info.icon}</div>
      </div>
      {size !== "small" && s.showDetails && (
        <div className="weather-details">
          <span>Ощущается {Math.round(data.feels)}°</span>
          <span>Влажность {Math.round(data.humidity)}%</span>
          <span>Ветер {Math.round(data.wind)} м/с</span>
        </div>
      )}
      {size === "large" && s.showForecast && (
        <div className="weather-daily">
          {data.daily.slice(0, 4).map((d) => {
            const di = weatherInfo(d.code, true);
            const day = new Date(`${d.date}T12:00:00`).toLocaleDateString(
              "ru-RU",
              { weekday: "short" }
            );
            return (
              <div className="weather-day" key={d.date}>
                <span>{day}</span>
                <span>{di.icon}</span>
                <span>
                  {Math.round(d.max)}° / {Math.round(d.min)}°
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
