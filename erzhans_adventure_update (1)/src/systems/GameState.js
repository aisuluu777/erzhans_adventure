import bus from './EventBus.js';

// Единый объект прогресса + автосохранение в localStorage.
// Версия схемы растёт, если формат меняется несовместимо — старое сохранение тогда игнорируется.
const KEY = 'erzhans-adventure-save';
const VERSION = 1;

function fresh() {
  return {
    v: VERSION,
    location: 'home',
    entry: 'start',
    quests: {}, // id → 'active' | 'done'  (ready_to_turn_in вычисляется по инвентарю)
    inventory: [], // id предметов
    picked: {}, // id предметов, которые уже подобраны (на карте больше не появляются)
    flags: {}, // произвольные флаги сюжета: intro_done, talked_<npc>, comment_<id>…
  };
}

class GameState {
  constructor() {
    this.data = fresh();
  }

  hasSave() {
    try {
      const raw = localStorage.getItem(KEY);
      return !!raw && JSON.parse(raw).v === VERSION;
    } catch {
      return false;
    }
  }

  load() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY));
      if (d && d.v === VERSION) this.data = { ...fresh(), ...d };
    } catch {
      this.data = fresh();
    }
  }

  reset() {
    this.data = fresh();
    this.save();
  }

  // стереть сохранение совсем (кнопка «Начать заново»)
  clear() {
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* нечего стирать */
    }
    this.data = fresh();
  }

  save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.data));
    } catch {
      /* приватный режим и т.п. — играем без сохранения */
    }
    bus.emit('state:changed');
  }

  flag(name) {
    return !!this.data.flags[name];
  }

  setFlag(name, value = true) {
    this.data.flags[name] = value;
    this.save();
  }

  setLocation(id, entry) {
    this.data.location = id;
    this.data.entry = entry;
    this.save();
  }
}

const state = new GameState();
export default state;
