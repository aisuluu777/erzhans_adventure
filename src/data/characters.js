// Сгенерировано tools/build_characters.py — не править руками.
// type walk: 7 колонок (стоя + 6 кадров ходьбы) × 4 строки (вниз, вверх, вправо, влево).
// type idle: одна строка из frames кадров (персонаж стоит на месте).
// type turn: одна строка, кадр на направление в порядке order (повернуть NPC к Эржану).
// type npc: кадры 0..idleFrames-1 — дыхание, turn[направление] — номер кадра поворота.
export const CHAR_META = {
  "sanayat": {
    "type": "walk",
    "frameWidth": 175,
    "frameHeight": 398,
    "figure": 384,
    "feetPad": 2
  },
  "erzhan": {
    "type": "walk",
    "frameWidth": 183,
    "frameHeight": 388,
    "figure": 384,
    "feetPad": 2
  },
  "alibek": {
    "type": "walk",
    "frameWidth": 192,
    "frameHeight": 390,
    "figure": 384,
    "feetPad": 2
  },
  "ramazan": {
    "type": "walk",
    "frameWidth": 184,
    "frameHeight": 388,
    "figure": 384,
    "feetPad": 2
  },
  "gulmyrza": {
    "type": "walk",
    "frameWidth": 344,
    "frameHeight": 408,
    "figure": 384,
    "feetPad": 2
  },
  "erzhan_hd": {
    "type": "walk",
    "frameWidth": 259,
    "frameHeight": 582,
    "figure": 576,
    "feetPad": 2
  },
  "storyteller": {
    "type": "walk",
    "frameWidth": 349,
    "frameHeight": 408,
    "figure": 384,
    "feetPad": 2
  },
  "erzhan_idle": {
    "type": "idle",
    "frames": 3,
    "frameWidth": 190,
    "frameHeight": 579,
    "figure": 576,
    "feetPad": 2
  },
  "elhan": {
    "type": "idle",
    "frames": 5,
    "frameWidth": 190,
    "frameHeight": 580,
    "figure": 576,
    "feetPad": 2
  },
  "levi": {
    "type": "idle",
    "frames": 4,
    "frameWidth": 200,
    "frameHeight": 578,
    "figure": 576,
    "feetPad": 2
  },
  "spiderman": {
    "type": "idle",
    "frames": 3,
    "frameWidth": 272,
    "frameHeight": 694,
    "figure": 576,
    "feetPad": 2
  },
  "alibek_hd": {
    "type": "idle",
    "frames": 5,
    "frameWidth": 196,
    "frameHeight": 583,
    "figure": 576,
    "feetPad": 2
  },
  "ramazan_hd": {
    "type": "idle",
    "frames": 5,
    "frameWidth": 184,
    "frameHeight": 581,
    "figure": 576,
    "feetPad": 2
  },
  "sanayat_hd": {
    "type": "idle",
    "frames": 5,
    "frameWidth": 214,
    "frameHeight": 578,
    "figure": 576,
    "feetPad": 2
  },
  "gulmyrza_hd": {
    "type": "idle",
    "frames": 5,
    "frameWidth": 199,
    "frameHeight": 578,
    "figure": 576,
    "feetPad": 2
  },
  "narrator_hd": {
    "type": "idle",
    "frames": 5,
    "frameWidth": 205,
    "frameHeight": 578,
    "figure": 576,
    "feetPad": 2
  },
  "alibek_turn": {
    "type": "turn",
    "frames": 4,
    "order": [
      "down",
      "left",
      "right",
      "up"
    ],
    "frameWidth": 226,
    "frameHeight": 578,
    "figure": 576,
    "feetPad": 2
  },
  "ramazan_turn": {
    "type": "turn",
    "frames": 4,
    "order": [
      "down",
      "left",
      "right",
      "up"
    ],
    "frameWidth": 192,
    "frameHeight": 578,
    "figure": 576,
    "feetPad": 2
  },
  "sanayat_turn": {
    "type": "turn",
    "frames": 4,
    "order": [
      "down",
      "left",
      "right",
      "up"
    ],
    "frameWidth": 220,
    "frameHeight": 578,
    "figure": 576,
    "feetPad": 2
  },
  "gulmyrza_turn": {
    "type": "turn",
    "frames": 4,
    "order": [
      "down",
      "left",
      "right",
      "up"
    ],
    "frameWidth": 216,
    "frameHeight": 578,
    "figure": 576,
    "feetPad": 2
  },
  "narrator_turn": {
    "type": "turn",
    "frames": 4,
    "order": [
      "down",
      "left",
      "right",
      "up"
    ],
    "frameWidth": 210,
    "frameHeight": 578,
    "figure": 576,
    "feetPad": 2
  },
  "alibek_npc": {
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
  "ramazan_npc": {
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
  "sanayat_npc": {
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
  "gulmyrza_npc": {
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
  "narrator_npc": {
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
  }
};
