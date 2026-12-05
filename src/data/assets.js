// Список загружаемых файлов. Чтобы заменить графику — положите свой PNG
// с тем же именем в public/assets/ (и тем же размером кадра).

import { CHAR_META } from './characters.js';

// Лист персонажа (собирается tools/build_characters.py): 7 колонок (стоя + 6 кадров ходьбы) × 4 строки.
export const CHAR_ROWS = { down: 0, up: 1, right: 2, left: 3 };
export const CHAR_COLS = 7;

export const CHARACTERS = Object.keys(CHAR_META);

export const IMAGES = [
  ['tiles', 'tiles/tiles.png'],
  ['tree_crown', 'objects/tree_crown.png'],
  ['tree_crown_b', 'objects/tree_crown_b.png'],
  ['tree_crown_pink', 'objects/tree_crown_pink.png'],
  ['tree_trunk', 'objects/tree_trunk.png'],
  ['pine_crown', 'objects/pine_crown.png'],
  ['pine_trunk', 'objects/pine_trunk.png'],
  ['bush', 'objects/bush.png'],
  ['bush_b', 'objects/bush_b.png'],
  ['bench', 'objects/bench.png'],
  ['lamp', 'objects/lamp.png'],
  ['flowerbed', 'objects/flowerbed.png'],
  ['flowerbed_b', 'objects/flowerbed_b.png'],
  ['rock', 'objects/rock.png'],
  ['sign', 'objects/sign.png'],
  ['balloons', 'objects/balloons.png'],
  ['gift_red', 'objects/gift_red.png'],
  ['gift_blue', 'objects/gift_blue.png'],
  ['tuft', 'objects/tuft.png'],
  ['leaf_green', 'fx/leaf_green.png'],
  ['leaf_orange', 'fx/leaf_orange.png'],
  ['spark', 'fx/spark.png'],
  ['key_e', 'fx/key_e.png'],
];

// [ключ, файл, ширина кадра, высота кадра]
export const SHEETS = [
  ...CHARACTERS.map((k) => [k, `characters/${k}.png`, CHAR_META[k].frameWidth, CHAR_META[k].frameHeight]),
  ['fountain', 'objects/fountain.png', 48, 50],
  ['pond', 'objects/pond.png', 84, 60],
  ['flowers', 'objects/flowers.png', 10, 8],
  ['confetti', 'fx/confetti.png', 3, 3],
];
