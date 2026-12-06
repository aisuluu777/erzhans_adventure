// Локации (вид сбоку). Координаты — в пикселях мира: высота 1080, ширина = ширина слоя ground,
// приведённая к высоте 1080. x, y у персонажей и предметов — точка под ногами.
//
// Слои: public/assets/locations/<id>_{sky,mid,ground,front}.png. Сейчас это заглушки из
// tools/placeholder_locations.py; нарисованные картинки кладутся под теми же именами.
// Если есть только мастер-картинка — укажите layers: ['master'] (файл <id>_master.png).
// Параллакс слоя зависит от его ширины: узкий слой (небо) прокручивается медленнее.
//
// walk — полоса, по которой можно ходить: top/bottom (y ног), minX/maxX.
// entries — где появляется герой, если пришёл из локации <ключ>.
// exits — край карты (side) → локация to; requires — условие (см. systems/conditions.js).
// npcs — кто стоит; dialogue — файл в content/dialogues.
// props — точки взаимодействия без спрайта (ноутбук, кот, холодильник): script из narrator.json,
//   heart — где показать сердечко.
// items — предметы на земле; when — условие появления.

export const LAYERS = ['sky', 'mid', 'ground', 'front'];

export const LOCATIONS = {
  home: {
    name: 'Дом',
    layers: LAYERS,
    walk: { top: 780, bottom: 1030, minX: 520, maxX: 1900 },
    entries: {
      start: { x: 980, y: 900, facing: 'down' },
      city: { x: 1760, y: 880, facing: 'left' },
    },
    exits: [{ side: 'right', to: 'city', entry: 'home', requires: { flag: 'intro_done' } }],
    props: [
      { id: 'laptop', x: 1600, y: 790, script: 'laptop', label: 'посмотреть' },
      { id: 'cat', x: 660, y: 790, script: 'cat', label: 'погладить кота', heart: { x: 660, y: 430 } },
    ],
    onEnter: [{ script: 'intro', unless: { flag: 'intro_done' }, setFlag: 'intro_done', then: 'controls' }],
  },

  city: {
    name: 'Город за стеной',
    layers: LAYERS,
    walk: { top: 780, bottom: 1030, minX: 60, maxX: 4740 },
    entries: {
      home: { x: 160, y: 900, facing: 'right' },
      park: { x: 4640, y: 900, facing: 'left' },
    },
    exits: [
      { side: 'left', to: 'home', entry: 'city' },
      {
        side: 'right',
        to: 'park',
        entry: 'city',
        requires: { all: [{ quest: 'levi_cleanup', state: 'done' }, { quest: 'spider_balloons', state: 'done' }] },
        locked: 'locked_city',
      },
    ],
    npcs: [
      { id: 'levi', dialogue: 'levi', x: 1500, y: 810 },
      { id: 'spiderman', dialogue: 'spiderman', x: 3400, y: 800 },
    ],
    onEnter: [{ comment: 'enter_city' }],
  },

  park: {
    name: 'Парк',
    layers: LAYERS,
    walk: { top: 800, bottom: 1010, minX: 60, maxX: 5700 },
    entries: {
      city: { x: 160, y: 900, facing: 'right' },
      party: { x: 5600, y: 900, facing: 'left' },
    },
    exits: [
      { side: 'left', to: 'city', entry: 'park' },
      {
        side: 'right',
        to: 'party',
        entry: 'park',
        requires: {
          all: [
            { quest: 'cola', state: 'done' },
            { quest: 'intrigue', state: 'done' },
            { quest: 'three_memories', state: 'done' },
          ],
        },
        locked: 'locked_park',
      },
    ],
    npcs: [
      { id: 'gulmyrza', dialogue: 'gulmyrza', x: 640, y: 815, facing: 'left' },
      { id: 'elhan', dialogue: 'elhan', x: 1750, y: 830 },
      { id: 'sanayat', dialogue: 'sanayat', x: 2450, y: 840, facing: 'right' },
      { id: 'ramazan', dialogue: 'ramazan', x: 3750, y: 830, facing: 'left' },
      { id: 'alibek', dialogue: 'alibek', x: 4450, y: 820, facing: 'down' },
    ],
    props: [{ id: 'fridge', x: 5457, y: 810, script: 'fridge', label: 'открыть холодильник' }],
    items: [
      { id: 'note', x: 1180, y: 975, when: { quest: 'three_memories', state: 'active' } },
      { id: 'hotdogs', x: 3260, y: 985, when: { quest: 'three_memories', state: 'active' } },
      { id: 'black_card', x: 5000, y: 950, when: { quest: 'three_memories', state: 'active' } },
    ],
    onEnter: [{ comment: 'enter_park' }],
  },

  party: {
    name: 'Праздник',
    layers: LAYERS,
    walk: { top: 800, bottom: 1035, minX: 60, maxX: 2820 },
    entries: { park: { x: 180, y: 940, facing: 'right' } },
    exits: [{ side: 'left', to: 'park', entry: 'party' }],
    // полукруг: края ближе к зрителю, середина — у стола
    npcs: [
      { id: 'levi', x: 760, y: 900 },
      { id: 'spiderman', x: 980, y: 845 },
      { id: 'alibek', x: 1200, y: 815, facing: 'down' },
      { id: 'gulmyrza', x: 1680, y: 812, facing: 'down' },
      { id: 'elhan', x: 1900, y: 830 },
      { id: 'sanayat', x: 2120, y: 860, facing: 'down' },
      { id: 'ramazan', x: 2330, y: 905, facing: 'down' },
      { id: 'narrator', sprite: 'storyteller', dialogue: 'party', x: 1440, y: 840, facing: 'down' },
    ],
    onEnter: [{ comment: 'enter_party' }],
  },
};

export const LOCATION_ORDER = ['home', 'city', 'park', 'party'];
