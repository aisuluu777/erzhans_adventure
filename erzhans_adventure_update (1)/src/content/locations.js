// Локации (вид сбоку). Координаты — в пикселях мира: высота 1080, ширина = ширина слоя ground,
// приведённая к высоте 1080. x, y у персонажей и предметов — точка под ногами.
//
// Слои: public/assets/locations/<id>_<слой>.webp из списка layers (можно добавить mid/front — front рисуется поверх героя).
// Нарисованные фоны (Higgsfield) собирает tools/import_locations.py в корне репозитория:
// sky — небо и дальний план (уже мира → медленный параллакс), ground — панорама во всю ширину мира.
// Если есть только мастер-картинка — укажите layers: ['master'] (файл <id>_master.png).
// Параллакс слоя зависит от его ширины: узкий слой (небо) прокручивается медленнее.
//
// walk — полоса, по которой можно ходить: top/bottom (y ног), minX/maxX.
// entries — где появляется герой, если пришёл из локации <ключ>.
// exits — край карты (side) → локация to; requires — условие (см. systems/conditions.js).
// npcs — кто стоит; dialogue — файл в content/dialogues; scale — рост относительно героя
//   (по умолчанию NPC_SCALE из config.js: именинник выше всех); after — появляется, только когда
//   пройден этот друг (сдано его задание, а если задания нет — с ним поговорили).
// props — точки взаимодействия без спрайта (ноутбук, курица, холодильник): script из narrator.json,
//   heart — где показать сердечко.
// items — предметы на земле; when — условие появления.
// decor — украшения без взаимодействия (type note — бумажка на стене с надписью text).

export const LOCATIONS = {
  home: {
    name: 'Дом',
    layers: ['ground'],
    walk: { top: 900, bottom: 1060, minX: 520, maxX: 1880 },
    entries: {
      start: { x: 980, y: 970, facing: 'down' },
      city: { x: 1760, y: 960, facing: 'left' },
    },
    exits: [{ side: 'right', to: 'city', entry: 'home', requires: { flag: 'intro_done' } }],
    props: [
      { id: 'laptop', x: 1720, y: 905, script: 'laptop', label: 'посмотреть' },
      { id: 'chicken', x: 760, y: 905, script: 'chicken', label: 'погладить курицу', heart: { x: 760, y: 560 } },
    ],
    onEnter: [{ script: 'intro', unless: { flag: 'intro_done' }, setFlag: 'intro_done', then: 'controls' }],
  },

  city: {
    name: 'Город за стеной',
    layers: ['sky', 'ground'],
    // ходят по мостовой: от бордюра (y≈915) до нижнего края
    walk: { top: 915, bottom: 1060, minX: 60, maxX: 4290 },
    entries: {
      home: { x: 160, y: 990, facing: 'right' },
      park: { x: 4190, y: 990, facing: 'left' },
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
      { id: 'levi', dialogue: 'levi', x: 1360, y: 935 },
      { id: 'spiderman', dialogue: 'spiderman', x: 3080, y: 930, after: 'levi' },
    ],
    // бумажка, приклеенная к стене рядом с Леви (взять нельзя — просто висит)
    decor: [{ type: 'note', x: 1565, y: 705, text: '3', angle: -7 }],
    onEnter: [{ comment: 'enter_city' }],
  },

  park: {
    name: 'Парк',
    layers: ['sky', 'ground'],
    walk: { top: 875, bottom: 1025, minX: 60, maxX: 7480 },
    entries: {
      city: { x: 160, y: 935, facing: 'right' },
      party: { x: 7380, y: 935, facing: 'left' },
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
    // у каждого своё место: скамейка под большим деревом, фонтан, скамейки у клумб,
    // дерево с качелями, беседка у пруда; холодильник — в киоске
    npcs: [
      { id: 'gulmyrza', dialogue: 'gulmyrza', x: 560, y: 885, facing: 'left' },
      { id: 'elhan', dialogue: 'elhan', x: 1600, y: 890, after: 'gulmyrza' },
      { id: 'sanayat', dialogue: 'sanayat', x: 2900, y: 885, facing: 'right', after: 'elhan' },
      { id: 'alibek', dialogue: 'alibek', x: 5500, y: 885, facing: 'down', after: 'sanayat' },
      { id: 'ramazan', dialogue: 'ramazan', x: 6650, y: 890, facing: 'left', after: 'alibek' },
    ],
    props: [{ id: 'fridge', x: 4300, y: 885, script: 'fridge', label: 'открыть холодильник' }],
    items: [
      { id: 'note', x: 2150, y: 975, when: { quest: 'three_memories', state: 'active' } },
      { id: 'hotdogs', x: 3600, y: 990, when: { quest: 'three_memories', state: 'active' } },
      { id: 'black_card', x: 6100, y: 960, when: { quest: 'three_memories', state: 'active' } },
    ],
    onEnter: [{ comment: 'enter_park' }],
  },

  party: {
    name: 'Праздник',
    layers: ['sky', 'ground'],
    walk: { top: 850, bottom: 1050, minX: 60, maxX: 2490 },
    entries: { park: { x: 180, y: 960, facing: 'right' } },
    exits: [{ side: 'left', to: 'park', entry: 'party' }],
    // полукруг вокруг стола с тортом (торт — x≈1275, перед ним никто не стоит, чтобы были видны свечи):
    // края ближе к зрителю, середина — у стола; Рассказчица — справа от торта
    npcs: [
      { id: 'levi', x: 560, y: 960 },
      { id: 'spiderman', x: 780, y: 915 },
      { id: 'alibek', x: 1010, y: 880, facing: 'down' },
      { id: 'narrator', sprite: 'storyteller', dialogue: 'party', x: 1480, y: 875, facing: 'down', scale: 0.82 },
      { id: 'gulmyrza', x: 1690, y: 885, facing: 'down' },
      { id: 'elhan', x: 1900, y: 910 },
      { id: 'sanayat', x: 2110, y: 945, facing: 'down' },
      { id: 'ramazan', x: 2320, y: 990, facing: 'down' },
    ],
    onEnter: [{ comment: 'enter_party' }],
  },
};

export const LOCATION_ORDER = ['home', 'city', 'park', 'party'];
