import { Fragment, useEffect, useState } from "react";
import { api } from "../api";
import type { CalendarEvent } from "../types";
import { capitalize, dateKey } from "../format";
import type { WidgetProps } from "./types";

function pad(n: number): string {
  return n.toString().padStart(2, "0");
}

function isoWeek(d: Date): number {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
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

  const s = { firstDay: "monday", weekNumbers: false, ...widget.settings };
  const mondayFirst = s.firstDay !== "sunday";

  const y = month.getFullYear();
  const m = month.getMonth();
  const firstDowMonday = (new Date(y, m, 1).getDay() + 6) % 7;
  const offset = mondayFirst ? firstDowMonday : (firstDowMonday + 1) % 7;
  const days = new Date(y, m + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array(offset).fill(null),
    ...Array.from({ length: days }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const rows: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));

  const dows = mondayFirst
    ? ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"]
    : ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"];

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

  const weekOfRow = (row: number) =>
    isoWeek(
      new Date(
        y,
        m,
        1 - offset + row * 7 + (mondayFirst ? 0 : 1)
      )
    );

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
      <div className={`cal-grid ${s.weekNumbers ? "with-weeks" : ""}`}>
        {s.weekNumbers && <div className="cal-dow cal-week">№</div>}
        {dows.map((d) => (
          <div key={d} className="cal-dow">
            {d}
          </div>
        ))}
        {rows.map((row, r) => (
          <Fragment key={r}>
            {s.weekNumbers && (
              <div className="cal-week">{weekOfRow(r)}</div>
            )}
            {row.map((d, i) => {
              if (d === null) return <div key={`e${r}-${i}`} />;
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
          </Fragment>
        ))}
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
