import { useEffect, useState } from "react";
import { api } from "../api";
import type { CalendarEvent } from "../types";
import { capitalize, dateKey } from "../format";
import type { WidgetProps } from "./types";

function pad(n: number): string {
  return n.toString().padStart(2, "0");
}

export function CalendarWidget({ widget, size }: WidgetProps) {
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selected, setSelected] = useState(() => dateKey(new Date()));
  const [draft, setDraft] = useState("");
  const [events, setEvents] = useState<CalendarEvent[]>(() =>
    Array.isArray(widget.settings.events) ? widget.settings.events : []
  );

  useEffect(() => {
    setEvents(
      Array.isArray(widget.settings.events) ? widget.settings.events : []
    );
  }, [widget.settings.events]);

  const update = (next: CalendarEvent[]) => {
    setEvents(next);
    api
      .updateSettings(widget.id, { ...widget.settings, events: next })
      .catch(() => {});
  };

  const y = month.getFullYear();
  const m = month.getMonth();
  const firstDow = (new Date(y, m, 1).getDay() + 6) % 7;
  const days = new Date(y, m + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array(firstDow).fill(null),
    ...Array.from({ length: days }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const today = dateKey(new Date());
  const dayEvents = events.filter((e) => e.date === selected);
  const monthLabel = capitalize(
    month.toLocaleDateString("ru-RU", { month: "long", year: "numeric" })
  );

  const add = () => {
    const title = draft.trim();
    if (!title) return;
    update([...events, { date: selected, title }]);
    setDraft("");
  };

  return (
    <div className={`cal size-${size}`}>
      <div className="cal-head">
        <button onClick={() => setMonth(new Date(y, m - 1, 1))} aria-label="Предыдущий месяц">
          ‹
        </button>
        <span>{monthLabel}</span>
        <button onClick={() => setMonth(new Date(y, m + 1, 1))} aria-label="Следующий месяц">
          ›
        </button>
      </div>
      <div className="cal-grid">
        {["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((d) => (
          <div key={d} className="cal-dow">
            {d}
          </div>
        ))}
        {cells.map((d, i) => {
          if (d === null) return <div key={`e${i}`} />;
          const key = `${y}-${pad(m + 1)}-${pad(d)}`;
          const has = events.some((e) => e.date === key);
          return (
            <div
              key={key}
              className={`cal-day ${key === today ? "today" : ""} ${
                key === selected ? "sel" : ""
              }`}
              data-no-drag
              onClick={() => setSelected(key)}
            >
              {d}
              {has && <i className="dot" />}
            </div>
          );
        })}
      </div>

      {size === "large" ? (
        <div className="cal-events">
          {dayEvents.map((ev) => (
            <div key={`${ev.date}-${ev.title}`} className="cal-event">
              <span>{ev.title}</span>
              <button
                onClick={() =>
                  update(events.filter((e) => e !== ev))
                }
                aria-label="Удалить событие"
              >
                ×
              </button>
            </div>
          ))}
          <div className="cal-add">
            <input
              value={draft}
              placeholder="Событие…"
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && add()}
            />
            <button onClick={add} aria-label="Добавить событие">
              +
            </button>
          </div>
        </div>
      ) : (
        dayEvents.length > 0 && (
          <div className="cal-line">{dayEvents.map((e) => e.title).join(" · ")}</div>
        )
      )}
    </div>
  );
}
