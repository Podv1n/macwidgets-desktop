import { useEffect, useState } from "react";
import { convertFileSrc } from "@tauri-apps/api/core";
import { api } from "../api";
import type { WidgetProps } from "./types";

export function PhotoWidget({ widget, size }: WidgetProps) {
  const s = {
    folder: "",
    intervalSec: 20,
    shuffle: false,
    ...(widget.settings ?? {}),
  };
  const [photos, setPhotos] = useState<string[]>([]);
  const [idx, setIdx] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setIdx(0);
    setFailed(false);
    if (!s.folder) {
      setPhotos([]);
      return;
    }
    let alive = true;
    api
      .photos(String(s.folder))
      .then((list) => {
        if (!alive) return;
        setPhotos(list);
        setIdx(Math.floor(Math.random() * Math.max(1, list.length)));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [s.folder]);

  useEffect(() => {
    if (photos.length < 2) return;
    const t = window.setInterval(() => {
      setIdx((i) =>
        s.shuffle
          ? Math.floor(Math.random() * photos.length)
          : (i + 1) % photos.length
      );
      setFailed(false);
    }, Math.max(5, Number(s.intervalSec) || 20) * 1000);
    return () => window.clearInterval(t);
  }, [photos, s.intervalSec, s.shuffle]);

  const pick = async () => {
    const folder = await api.pickFolder().catch(() => null);
    if (folder) {
      api
        .updateSettings(widget.id, { ...widget.settings, folder })
        .catch(() => {});
    }
  };

  if (!s.folder) {
    return (
      <div className="photo-empty">
        <div className="photo-empty-title">Фото на столе</div>
        <button onClick={pick}>Выбрать папку</button>
      </div>
    );
  }
  if (!photos.length) {
    return (
      <div className="photo-empty">
        <div className="photo-empty-title">Нет изображений</div>
        <button onClick={pick}>Другая папка</button>
      </div>
    );
  }

  const src = convertFileSrc(photos[idx % photos.length]);
  return (
    <div className="photo">
      {!failed ? (
        <img
          src={src}
          alt=""
          draggable={false}
          onError={() => setFailed(true)}
        />
      ) : (
        <div className="photo-error">Не удалось загрузить фото</div>
      )}
      <div className="photo-shade" />
      {size !== "small" && (
        <div className="photo-bar">
          <button
            onClick={() => {
              setFailed(false);
              setIdx((i) => (i - 1 + photos.length) % photos.length);
            }}
            aria-label="Предыдущее фото"
          >
            ‹
          </button>
          <span>
            {idx + 1} / {photos.length}
          </span>
          <button
            onClick={() => {
              setFailed(false);
              setIdx((i) => (i + 1) % photos.length);
            }}
            aria-label="Следующее фото"
          >
            ›
          </button>
        </div>
      )}
    </div>
  );
}
