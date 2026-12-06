// Предметы: картинка (public/assets/items/<icon>.png), название, описание.
// memory — воспоминание, которое показывается, когда предмет подобран (задание Гульмырзы).
// Тексты воспоминаний — дословно из dialogues/gulmyrza.json.
import gulmyrza from './dialogues/gulmyrza.json';

const memories = Object.fromEntries(gulmyrza.quest.items.map((it) => [it.id, it]));

export const ITEMS = {
  cola: { name: 'Кола', icon: 'cola', description: 'Холодная, из холодильника в киоске.' },
  note: { icon: 'note', ...memories.note },
  hotdogs: { icon: 'hotdogs', ...memories.hotdogs },
  black_card: { icon: 'gym_card', ...memories.black_card },
  // мусор для Леви (не попадает в инвентарь — считается счётчиком)
  paper_ball: { name: 'Бумажный комок', icon: 'paper_ball', trash: true },
  can: { name: 'Пустая банка', icon: 'can', trash: true },
  banana_peel: { name: 'Банановая кожура', icon: 'banana_peel', trash: true },
  plastic_bag: { name: 'Пакет', icon: 'plastic_bag', trash: true },
  sock: { name: 'Грязный носок', icon: 'sock', trash: true },
  // шарики Человека-паука
  balloon_red: { name: 'Красный шарик', icon: 'balloon_red' },
  balloon_yellow: { name: 'Жёлтый шарик', icon: 'balloon_yellow' },
  balloon_blue: { name: 'Синий шарик', icon: 'balloon_blue' },
};

export const ITEM_ICONS = [...new Set(Object.values(ITEMS).map((it) => it.icon)), 'gift', 'hotdog_1', 'hotdog_2'];
