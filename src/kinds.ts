import type { WidgetKind, WidgetSize } from "./types";
import type { IconName } from "./icons";

export interface KindMeta {
  name: string;
  desc: string;
  sizes: WidgetSize[];
  icon: IconName;
  tone: string;
}

export const KIND_META: Record<WidgetKind, KindMeta> = {
  clock: {
    name: "Часы",
    desc: "Время и дата: цифры или стрелки",
    sizes: ["small", "medium", "large"],
    icon: "clock",
    tone: "clock",
  },
  weather: {
    name: "Погода",
    desc: "Сейчас и прогноз на 5 дней",
    sizes: ["small", "medium", "large"],
    icon: "cloud",
    tone: "weather",
  },
  system: {
    name: "Система",
    desc: "CPU, память, диск, сеть, заряд",
    sizes: ["medium", "large"],
    icon: "gauge",
    tone: "system",
  },
  notes: {
    name: "Заметки",
    desc: "Быстрые записи прямо на столе",
    sizes: ["small", "medium", "large"],
    icon: "note",
    tone: "notes",
  },
  calendar: {
    name: "Календарь",
    desc: "Месяц и локальные события",
    sizes: ["medium", "large"],
    icon: "calendar",
    tone: "calendar",
  },
  photo: {
    name: "Фото",
    desc: "Слайдшоу из выбранной папки",
    sizes: ["small", "medium", "large"],
    icon: "photo",
    tone: "photo",
  },
  music: {
    name: "Музыка",
    desc: "Управление текущим аудиоплеером Windows",
    sizes: ["medium", "large"],
    icon: "music",
    tone: "music",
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
