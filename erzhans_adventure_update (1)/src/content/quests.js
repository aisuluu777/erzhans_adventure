// Задания. Состояния: not_started → active → ready_to_turn_in → done.
// ready_to_turn_in наступает само, когда все items лежат в инвентаре (или задание отмечено готовым
// мини-игрой). Названия — из JSON диалогов друзей, где они есть.
import alibek from './dialogues/alibek.json';
import elhan from './dialogues/elhan.json';
import gulmyrza from './dialogues/gulmyrza.json';

export const QUESTS = {
  levi_cleanup: {
    title: 'Генеральная уборка',
    giver: 'levi',
    location: 'city',
    objective: { active: 'Собери весь мусор на улице, пока не вышло время', ready_to_turn_in: 'Доложи Леви' },
  },
  spider_balloons: {
    title: 'Спасение шариков',
    giver: 'spiderman',
    location: 'city',
    items: ['balloon_red', 'balloon_yellow', 'balloon_blue'],
    objective: { active: 'Поймай три шарика над улицей', ready_to_turn_in: 'Верни шарики Человеку-пауку' },
  },
  cola: {
    title: alibek.quest.title,
    giver: 'alibek',
    location: 'park',
    items: ['cola'],
    objective: { active: 'Найди колу для Алибека', ready_to_turn_in: 'Отнеси колу Алибеку' },
  },
  intrigue: {
    title: elhan.quest.title,
    giver: 'elhan',
    location: 'park',
    objective: {},
  },
  three_memories: {
    title: gulmyrza.quest.title,
    giver: 'gulmyrza',
    location: 'park',
    items: gulmyrza.quest.items.map((it) => it.id),
    objective: { active: 'Найди три вещи в парке', ready_to_turn_in: 'Вернись к Гульмырзе' },
  },
};
