// Типы объектов парка.
// parts     — из каких картинок состоит объект (origin = низ по центру, dx/dy — смещение от точки на земле)
// sway      — крона покачивается; anim — ключ анимации из BootScene; flat — плоский объект (всегда под персонажами)
// colliders — прямоугольники столкновений относительно точки на земле (x, y, w, h)
const tree = (crown) => ({
  parts: [{ key: 'tree_trunk' }, { key: crown, dy: -12, depth: 1, sway: true }],
  colliders: [{ x: -4, y: -6, w: 8, h: 6 }],
});

export const OBJECT_TYPES = {
  tree: tree('tree_crown'),
  tree_b: tree('tree_crown_b'),
  tree_pink: tree('tree_crown_pink'),
  pine: {
    parts: [{ key: 'pine_trunk' }, { key: 'pine_crown', dy: -6, depth: 1, sway: true }],
    colliders: [{ x: -3, y: -5, w: 6, h: 5 }],
  },
  bush: { parts: [{ key: 'bush' }], colliders: [{ x: -8, y: -6, w: 16, h: 6 }] },
  bush_b: { parts: [{ key: 'bush_b' }], colliders: [{ x: -8, y: -6, w: 16, h: 6 }] },
  bench: { parts: [{ key: 'bench' }], colliders: [{ x: -16, y: -9, w: 32, h: 8 }] },
  lamp: { parts: [{ key: 'lamp' }], colliders: [{ x: -4, y: -6, w: 8, h: 5 }] },
  fountain: {
    parts: [{ key: 'fountain', anim: 'fountain-flow' }],
    colliders: [{ x: -20, y: -22, w: 40, h: 16 }],
  },
  pond: {
    flat: true,
    parts: [{ key: 'pond', anim: 'pond-shimmer' }],
    colliders: [
      { x: -32, y: -38, w: 64, h: 22 },
      { x: -22, y: -46, w: 44, h: 38 },
    ],
  },
  flowerbed: { parts: [{ key: 'flowerbed' }], colliders: [{ x: -23, y: -8, w: 46, h: 8 }] },
  flowerbed_b: { parts: [{ key: 'flowerbed_b' }], colliders: [{ x: -23, y: -8, w: 46, h: 8 }] },
  rock: { parts: [{ key: 'rock' }], colliders: [{ x: -8, y: -6, w: 16, h: 6 }] },
  sign: { parts: [{ key: 'sign' }], colliders: [{ x: -7, y: -4, w: 14, h: 4 }] },
  balloons: { parts: [{ key: 'balloons', bob: true }], colliders: [{ x: -4, y: -5, w: 8, h: 5 }] },
  gift_red: { parts: [{ key: 'gift_red' }], colliders: [{ x: -6, y: -6, w: 12, h: 6 }] },
  gift_blue: { parts: [{ key: 'gift_blue' }], colliders: [{ x: -6, y: -6, w: 12, h: 6 }] },
};
