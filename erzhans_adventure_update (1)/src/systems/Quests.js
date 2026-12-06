import state from './GameState.js';
import bus from './EventBus.js';
import { QUESTS } from '../content/quests.js';
import { ITEMS } from '../content/items.js';

// Инвентарь: id предметов в state.data.inventory.
export const inventory = {
  has: (id) => state.data.inventory.includes(id),
  list: () => [...state.data.inventory],
  wasPicked: (id) => !!state.data.picked[id],

  add(id) {
    if (this.has(id)) return;
    state.data.inventory.push(id);
    state.data.picked[id] = true;
    state.save();
    bus.emit('item:picked', id, ITEMS[id]);
    for (const qid of Object.keys(QUESTS)) {
      if (QUESTS[qid].items?.includes(id) && quests.state(qid) === 'ready_to_turn_in') bus.emit('quest:ready', qid);
    }
  },

  remove(id) {
    const inv = state.data.inventory;
    const i = inv.indexOf(id);
    if (i < 0) return;
    inv.splice(i, 1);
    state.save();
    bus.emit('item:removed', id);
  },
};

// Задания: not_started → active → ready_to_turn_in → done.
export const quests = {
  state(id) {
    const s = state.data.quests[id];
    if (!s) return 'not_started';
    if (s === 'done') return 'done';
    if (s === 'ready') return 'ready_to_turn_in';
    const items = QUESTS[id]?.items;
    if (items?.length && items.every((it) => inventory.has(it))) return 'ready_to_turn_in';
    return 'active';
  },

  start(id) {
    if (this.state(id) !== 'not_started') return;
    state.data.quests[id] = 'active';
    state.save();
    bus.emit('quest:started', id);
  },

  // для заданий без предметов (мини-игры): отметить, что можно сдавать
  markReady(id) {
    if (this.state(id) !== 'active') return;
    state.data.quests[id] = 'ready';
    state.save();
    bus.emit('quest:ready', id);
  },

  complete(id) {
    if (this.state(id) === 'done') return;
    for (const it of QUESTS[id]?.items || []) inventory.remove(it);
    state.data.quests[id] = 'done';
    state.save();
    bus.emit('quest:completed', id);
  },

  // текущие цели для HUD: [{ title, text }]
  objectives() {
    const out = [];
    for (const [id, q] of Object.entries(QUESTS)) {
      const s = this.state(id);
      if (s !== 'active' && s !== 'ready_to_turn_in') continue;
      let text = q.objective?.[s] || '';
      if (s === 'active' && q.items?.length > 1) {
        const n = q.items.filter((it) => inventory.has(it)).length;
        text += ` (${n}/${q.items.length})`;
      }
      out.push({ id, title: q.title, text, location: q.location });
    }
    return out;
  },
};

// Условия из JSON/локаций: { quest, state }, { flag }, { notFlag }, { running }, { all: [...] }, { any: [...] }.
// Несколько ключей в одном объекте — «и». ctx.running(questId) — идёт ли мини-игра этого задания.
export function check(cond, ctx = {}) {
  if (!cond) return true;
  if (cond.all && !cond.all.every((c) => check(c, ctx))) return false;
  if (cond.any && !cond.any.some((c) => check(c, ctx))) return false;
  if (cond.quest && cond.state) {
    const states = Array.isArray(cond.state) ? cond.state : [cond.state];
    if (!states.includes(quests.state(cond.quest))) return false;
  }
  if ('running' in cond && !!ctx.running?.(cond.quest) !== cond.running) return false;
  if (cond.flag && !state.flag(cond.flag)) return false;
  if (cond.notFlag && state.flag(cond.notFlag)) return false;
  return true;
}
