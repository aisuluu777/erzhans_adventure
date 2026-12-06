// Список загружаемых файлов (относительно public/assets/). Чтобы заменить графику —
// положите свой PNG с тем же именем (у листов — с тем же размером кадра).

import { CHAR_META } from './characters.js';
import { ITEM_ICONS } from '../content/items.js';
import { LOCATIONS } from '../content/locations.js';

// Лист персонажа type walk: 7 колонок (стоя + 6 кадров ходьбы) × 4 строки.
export const CHAR_ROWS = { down: 0, up: 1, right: 2, left: 3 };
export const CHAR_COLS = 7;

export const CHARACTERS = Object.keys(CHAR_META);

export const IMAGES = [
  ['key_e', 'fx/key_e.png'],
  ['spark', 'fx/spark.png'],
  ['leaf_green', 'fx/leaf_green.png'],
  ['leaf_orange', 'fx/leaf_orange.png'],
  ...ITEM_ICONS.map((icon) => [`item_${icon}`, `items/${icon}.png`]),
  ...Object.entries(LOCATIONS).flatMap(([id, loc]) => loc.layers.map((l) => [`loc_${id}_${l}`, `locations/${id}_${l}.webp`])),
];

// [ключ, файл, ширина кадра, высота кадра]
export const SHEETS = [
  ...CHARACTERS.map((k) => [k, `characters/${k}.png`, CHAR_META[k].frameWidth, CHAR_META[k].frameHeight]),
  ['narrator_portrait', 'characters/narrator_portrait.png', 360, 360],
  ['confetti', 'fx/confetti.png', 3, 3],
];
