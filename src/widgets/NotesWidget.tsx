import { useEffect, useRef, useState } from "react";
import { api } from "../api";
import type { WidgetProps } from "./types";

export function NotesWidget({ widget }: WidgetProps) {
  const [text, setText] = useState<string>(widget.settings.text ?? "");
  const first = useRef(true);

  const size = ["small", "normal", "large"].includes(widget.settings.fontSize)
    ? widget.settings.fontSize
    : "normal";

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = window.setTimeout(() => {
      api
        .updateSettings(widget.id, { ...widget.settings, text })
        .catch(() => {});
    }, 500);
    return () => window.clearTimeout(t);
  }, [text]);

  return (
    <textarea
      className={`notes font-${size}`}
      value={text}
      onChange={(e) => setText(e.target.value)}
      placeholder="Заметка…"
      spellCheck={false}
    />
  );
}
