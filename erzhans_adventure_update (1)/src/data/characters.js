// Сгенерировано: tools/build_characters.py + tools/export_to_game.py (в корне репозитория) — не править руками.
// type walk: 7 колонок (стоя + 6 кадров ходьбы) × 4 строки (вниз, вверх, вправо, влево).
// type idle: одна строка из frames кадров (персонаж стоит на месте).
// type npc: кадры 0..idleFrames-1 — дыхание, turn[направление] — кадр, повёрнутый к собеседнику.
export const CHAR_META = {
  "sanayat": {
    "type": "npc",
    "frames": 9,
    "idleFrames": 5,
    "turn": {
      "down": 5,
      "left": 6,
      "right": 7,
      "up": 8
    },
    "frameWidth": 220,
    "frameHeight": 578,
    "figure": 576,
    "feetPad": 2
  },
  "erzhan": {
    "type": "walk",
    "frameWidth": 259,
    "frameHeight": 582,
    "figure": 576,
    "feetPad": 2
  },
  "alibek": {
    "type": "npc",
    "frames": 9,
    "idleFrames": 5,
    "turn": {
      "down": 5,
      "left": 6,
      "right": 7,
      "up": 8
    },
    "frameWidth": 226,
    "frameHeight": 583,
    "figure": 576,
    "feetPad": 2
  },
  "ramazan": {
    "type": "npc",
    "frames": 9,
    "idleFrames": 5,
    "turn": {
      "down": 5,
      "left": 6,
      "right": 7,
      "up": 8
    },
    "frameWidth": 192,
    "frameHeight": 581,
    "figure": 576,
    "feetPad": 2
  },
  "gulmyrza": {
    "type": "npc",
    "frames": 9,
    "idleFrames": 5,
    "turn": {
      "down": 5,
      "left": 6,
      "right": 7,
      "up": 8
    },
    "frameWidth": 216,
    "frameHeight": 578,
    "figure": 576,
    "feetPad": 2
  },
  "storyteller": {
    "type": "npc",
    "frames": 9,
    "idleFrames": 5,
    "turn": {
      "down": 5,
      "left": 6,
      "right": 7,
      "up": 8
    },
    "frameWidth": 210,
    "frameHeight": 578,
    "figure": 576,
    "feetPad": 2
  },
  "elhan": {
    "type": "idle",
    "frames": 5,
    "frameWidth": 127,
    "frameHeight": 387,
    "figure": 384,
    "feetPad": 2
  },
  "levi": {
    "type": "idle",
    "frames": 4,
    "frameWidth": 133,
    "frameHeight": 386,
    "figure": 384,
    "feetPad": 2
  },
  "spiderman": {
    "type": "idle",
    "frames": 3,
    "frameWidth": 181,
    "frameHeight": 463,
    "figure": 384,
    "feetPad": 2
  }
};
