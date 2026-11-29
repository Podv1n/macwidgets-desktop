import type { WidgetKind, WidgetSize } from "./types";

export interface KindMeta {
  name: string;
  desc: string;
  sizes: WidgetSize[];
  glyph: string;
}

export const KIND_META: Record<WidgetKind, KindMeta> = {
  clock: {
    name: "Часы",
    desc: "Время и дата, цифровые или аналоговые",
    sizes: ["small", "medium", "large"],
    glyph: "◷",
  },
  weather: {
    name: "Погода",
    desc: "Сейчас и прогноз на 3 дня",
    sizes: ["small", "medium", "large"],
    glyph: "☁",
  },
  system: {
    name: "Система",
    desc: "CPU, память, диск, сеть, батарея",
    sizes: ["medium", "large"],
    glyph: "▤",
  },
  notes: {
    name: "Заметки",
    desc: "Быстрые записи прямо на столе",
    sizes: ["small", "medium", "large"],
    glyph: "✎",
  },
  calendar: {
    name: "Календарь",
    desc: "Месяц и локальные события",
    sizes: ["medium", "large"],
    glyph: "▦",
  },
  photo: {
    name: "Фото",
    desc: "Слайдшоу из выбранной папки",
    sizes: ["small", "medium", "large"],
    glyph: "▣",
  },
  music: {
    name: "Музыка",
    desc: "Управление текущим плеером Windows",
    sizes: ["medium", "large"],
    glyph: "♫",
  },
};

export const KIND_ORDER: WidgetKind[] = [
  "clock",
  "weather",
  "system",
  "notes",
  "calendar",
  "photo",
  "music",
];

export const SIZE_LABEL: Record<WidgetSize, string> = {
  small: "S",
  medium: "M",
  large: "L",
};

export const SIZE_NAME: Record<WidgetSize, string> = {
  small: "маленький",
  medium: "средний",
  large: "большой",
};
