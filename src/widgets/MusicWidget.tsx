import { useEffect, useState } from "react";
import { api } from "../api";
import type { MediaState } from "../types";
import { mmss } from "../format";
import type { WidgetProps } from "./types";

export function MusicWidget({ widget, size }: WidgetProps) {
  const [media, setMedia] = useState<MediaState | null>(null);
  const s = { showArt: true, showProgress: true, ...(widget.settings ?? {}) };

  useEffect(() => {
    let alive = true;
    const load = () => {
      api
        .media()
        .then((m) => alive && setMedia(m))
        .catch(() => {});
    };
    load();
    const t = window.setInterval(load, 2000);
    return () => {
      alive = false;
      window.clearInterval(t);
    };
  }, []);

  const act = async (action: string) => {
    try {
      await api.mediaAction(action);
    } catch {
      /* no active player */
    }
    window.setTimeout(() => {
      api
        .media()
        .then(setMedia)
        .catch(() => {});
    }, 250);
  };

  if (!media?.active) {
    return (
      <div className="music empty">
        <div className="music-title">Нет активного плеера</div>
        <div className="muted">Включите музыку в любом приложении</div>
      </div>
    );
  }

  const pct =
    media.duration > 0
      ? Math.max(0, Math.min(100, (media.position / media.duration) * 100))
      : 0;

  return (
    <div className={`music size-${size} ${s.showArt ? "" : "no-art"}`}>
      {s.showArt && (
        <div className="music-art">
          {media.art ? (
            <img src={media.art} alt="" draggable={false} />
          ) : (
            <div className="music-art-ph">♫</div>
          )}
        </div>
      )}
      <div className="music-body">
        <div className="music-title" title={media.title}>
          {media.title || "Без названия"}
        </div>
        <div className="music-artist" title={media.artist}>
          {media.artist || "—"}
        </div>
        {s.showProgress && (
          <>
            <div className="music-progress">
              <i style={{ width: `${pct}%` }} />
            </div>
            <div className="music-times">
              <span>{mmss(media.position)}</span>
              <span>{mmss(media.duration)}</span>
            </div>
          </>
        )}
        <div className="music-controls">
          <button onClick={() => act("prev")} aria-label="Предыдущий трек">
            ⏮
          </button>
          <button
            className="primary"
            onClick={() => act("toggle")}
            aria-label={media.playing ? "Пауза" : "Играть"}
          >
            {media.playing ? "⏸" : "▶"}
          </button>
          <button onClick={() => act("next")} aria-label="Следующий трек">
            ⏭
          </button>
        </div>
      </div>
    </div>
  );
}
