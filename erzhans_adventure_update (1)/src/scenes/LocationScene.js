import Phaser from 'phaser';
import { VIEW_W, VIEW_H, INTERACT_DISTANCE, DEBUG } from '../config.js';
import { LOCATIONS } from '../content/locations.js';
import { QUESTS } from '../content/quests.js';
import { ITEMS } from '../content/items.js';
import narratorData from '../content/dialogues/narrator.json';
import state from '../systems/GameState.js';
import bus from '../systems/EventBus.js';
import { quests, inventory, check } from '../systems/Quests.js';
import Dialogue from '../systems/Dialogue.js';
import Narrator from '../systems/Narrator.js';
import Input from '../systems/Input.js';
import { decryptInvitation, hasInvitation } from '../systems/Invitation.js';
import CAKE from '../data/cake.json';
import Player from '../entities/Player.js';
import Npc from '../entities/Npc.js';
import Pickup from '../entities/Pickup.js';

const DIALOGUES = Object.fromEntries(
  Object.entries(import.meta.glob('../content/dialogues/*.json', { eager: true, import: 'default' })).map(([path, data]) => [
    path.split('/').pop().replace('.json', ''),
    data,
  ]),
);

const TRASH = ['paper_ball', 'can', 'banana_peel', 'plastic_bag', 'sock', 'paper_ball'];
const CLEANUP_MS = 60000;

// Одна сцена на все локации: слои фона, герой, NPC, предметы, выходы, мини-игры.
// Какая локация — берётся из GameState (location + entry); переход = перезапуск сцены.
export default class LocationScene extends Phaser.Scene {
  constructor() {
    super('Location');
  }

  create() {
    this.overlay = this.registry.get('overlay');
    this.audio = this.registry.get('audio');
    this.id = state.data.location in LOCATIONS ? state.data.location : 'home';
    this.loc = LOCATIONS[this.id];
    this.walk = { ...this.loc.walk };
    this.entered = false;
    this.transitioning = false;
    this.minigame = null;
    this.balloons = [];
    this.lockedAt = 0;

    this.buildLayers();
    const entry = this.loc.entries[state.data.entry] || Object.values(this.loc.entries)[0];
    this.player = new Player(this, entry.x, entry.y, this.walk, entry.facing);

    this.npcs = (this.loc.npcs || []).filter((d) => this.npcVisible(d)).map((d) => new Npc(this, d, this.walk));
    this.props = this.loc.props || [];
    this.pickups = [];
    this.spawnItems();

    this.dialogue = new Dialogue(this.overlay, this.audio);
    this.narrator = new Narrator(this.overlay, this.audio);
    this.inp = new Input(this, this.overlay);

    this.keyIcon = this.add.image(0, 0, 'key_e').setScale(5).setDepth(9500).setVisible(false);
    this.confetti = this.add.particles(0, 0, 'confetti', {
      frame: [0, 1, 2, 3, 4],
      lifespan: 1400,
      speed: { min: 260, max: 620 },
      angle: { min: 220, max: 320 },
      gravityY: 900,
      scale: { start: 5, end: 3 },
      rotate: { min: 0, max: 360 },
      alpha: { start: 1, end: 0 },
      emitting: false,
    });
    this.confetti.setDepth(9400);
    this.buildExitMarkers();
    this.ambient();
    this.buildCandles();
    this.buildDecor();

    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.worldW, VIEW_H);
    cam.startFollow(this.player, true, 0.09, 0);
    cam.setFollowOffset(0, 0);
    cam.centerOn(this.player.x, VIEW_H / 2);

    this.listeners = [];
    this.listen('item:picked', (id, item) => this.onItemPicked(id, item));
    this.listen('quest:started', (id) => {
      this.overlay.notify('Новое задание', QUESTS[id]?.title);
      this.spawnItems();
    });
    this.listen('quest:ready', () => this.refreshHud());
    this.listen('quest:completed', (id) => this.onQuestCompleted(id));
    this.listen('minigame:cleanup', () => this.startCleanup());
    this.listen('minigame:balloons', () => this.startBalloons());
    this.listen('finale:cheer', () => this.cheer());
    this.listen('finale:code', () => this.openCode());
    this.listen('finale:wish', () => this.openWish());
    this.listen('dialogue:ended', (s) => s.event?.startsWith('emote:') && this.emoteEvent(s.event));
    this.events.once('shutdown', () => this.listeners.forEach(([e, fn]) => bus.off(e, fn)));

    if (DEBUG) window.scene = this;

    if (this.overlay.started) this.enter();
    else this.overlay.onStart((mode) => this.begin(mode));
  }

  listen(event, fn) {
    bus.on(event, fn);
    this.listeners.push([event, fn]);
  }

  // титульный экран: «Новая игра» сбрасывает прогресс и начинает дома
  begin(mode) {
    this.audio.unlock();
    if (mode === 'new') {
      state.reset();
      this.scene.restart();
    } else this.enter();
  }

  enter() {
    this.entered = true;
    this.cameras.main.fadeIn(450, 0, 0, 0);
    this.audio.playMusic(this.id);
    this.overlay.showHud(true);
    this.refreshHud();
    this.player.locked = false;
    bus.emit('location:entered', this.id);

    if (this.id === 'city' && quests.state('spider_balloons') === 'active') this.startBalloons();
    for (const a of this.loc.onEnter || []) {
      if (a.script) {
        if (a.unless && check(a.unless)) continue;
        this.time.delayedCall(700, () =>
          this.playScripts([narratorData.scripts[a.script]], () => {
            if (a.setFlag) state.setFlag(a.setFlag);
            if (a.then) this.time.delayedCall(400, () => this.narrator.say(a.then));
          }),
        );
      }
      if (a.comment) this.time.delayedCall(900, () => this.narrator.say(a.comment));
    }
    this.checkProgressComments();
  }

  // предметы локации, чьё условие when выполнено (например, задание взято) и которые ещё не подобраны
  spawnItems() {
    for (const it of this.loc.items || []) {
      if (!check(it.when) || inventory.wasPicked(it.id) || this.pickups.some((p) => p.id === it.id)) continue;
      const p = new Pickup(this, it.id, it.x, it.y);
      this.pickups.push(p);
      if (this.entered) this.sparkle(it.x, it.y - 60, 6);
    }
  }

  // ───── слои фона ─────
  buildLayers() {
    const layers = this.loc.layers;
    const ground = this.textures.get(`loc_${this.id}_${layers.includes('ground') ? 'ground' : layers[0]}`).getSourceImage();
    this.worldW = Math.round(ground.width * (VIEW_H / ground.height));
    layers.forEach((l, i) => {
      const key = `loc_${this.id}_${l}`;
      const tex = this.textures.get(key);
      const img = tex.getSourceImage();
      const k = VIEW_H / img.height;
      // целый масштаб (заглушки ×3) — чёткие пиксели, дробный (нарисованные фоны) — сглаживание
      tex.setFilter(Math.abs(k - Math.round(k)) < 0.01 ? Phaser.Textures.FilterMode.NEAREST : Phaser.Textures.FilterMode.LINEAR);
      const w = img.width * k;
      // параллакс: слой проходит всю свою ширину, пока камера проходит мир
      const f = this.worldW > VIEW_W ? Math.min(1, (w - VIEW_W) / (this.worldW - VIEW_W)) : 1;
      this.add
        .image(0, 0, key)
        .setOrigin(0, 0)
        .setScale(k)
        .setScrollFactor(f, 0)
        .setDepth(l === 'front' ? 5000 : i);
    });
  }

  buildExitMarkers() {
    this.exitMarkers = (this.loc.exits || []).map((ex) => {
      const right = ex.side === 'right';
      const x = right ? this.worldW - 90 : 90;
      const y = this.walk.top - 70;
      const name = LOCATIONS[ex.to].name;
      const label = this.add
        .text(x, y - 70, right ? `${name} >` : `< ${name}`, {
          fontFamily: '"Press Start 2P"',
          fontSize: '26px',
          color: '#fff6d8',
          stroke: '#2b2030',
          strokeThickness: 8,
        })
        .setOrigin(right ? 1 : 0, 0.5)
        .setDepth(4900);
      label.x = right ? this.worldW - 40 : 40;
      this.tweens.add({ targets: label, x: label.x + (right ? 12 : -12), duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      return { ex, label };
    });
    this.updateExitMarkers();
  }

  updateExitMarkers() {
    for (const m of this.exitMarkers) m.label.setVisible(check(m.ex.requires));
  }

  ambient() {
    if (this.id === 'park') {
      this.time.addEvent({ delay: 700, loop: true, callback: () => this.spawnLeaf() });
    }
    if (this.id === 'party') {
      this.time.addEvent({
        delay: 2600,
        loop: true,
        callback: () => {
          const v = this.cameras.main.worldView;
          this.confetti.explode(14, v.x + Phaser.Math.Between(100, VIEW_W - 100), Phaser.Math.Between(150, 420));
        },
      });
    }
  }

  spawnLeaf() {
    const v = this.cameras.main.worldView;
    const x = v.x + Phaser.Math.Between(0, v.width);
    const y = Phaser.Math.Between(0, VIEW_H * 0.6);
    const leaf = this.add.image(x, y, Math.random() < 0.7 ? 'leaf_green' : 'leaf_orange').setScale(5).setDepth(5100).setAlpha(0);
    const life = Phaser.Math.Between(4500, 7000);
    this.tweens.add({
      targets: leaf,
      x: x + Phaser.Math.Between(120, 320),
      y: y + Phaser.Math.Between(160, 360),
      angle: Phaser.Math.Between(-120, 120),
      duration: life,
      ease: 'Sine.easeInOut',
      onComplete: () => leaf.destroy(),
    });
    this.tweens.add({ targets: leaf, alpha: 0.95, duration: 700, yoyo: true, hold: life - 1400 });
  }

  sparkle(x, y, scale = 4) {
    const s = this.add.image(x, y, 'spark').setDepth(9450).setScale(scale * 0.3);
    this.tweens.add({ targets: s, scale, alpha: { from: 1, to: 0 }, angle: 90, duration: 500, onComplete: () => s.destroy() });
  }

  // ───── игровой цикл ─────
  update(time, delta) {
    const dt = Math.min(delta, 50);
    const { action, pause } = this.inp.take();
    if (!this.entered) return;

    if (pause && !this.dialogue.active) this.overlay.togglePause();
    if (this.overlay.paused) return;

    if (this.overlay.modal) {
      if (action) this.overlay.closeModal();
    } else if (this.dialogue.active) {
      if (action) this.dialogue.advance();
    } else if (action && this.target && !this.transitioning) {
      this.interact(this.target);
    }

    this.dialogue.update(dt);
    const busy = this.dialogue.active || this.transitioning || !!this.overlay.modal;
    this.player.locked = busy;
    const axis = this.inp.axis();
    this.player.update(dt, axis);
    for (const n of this.npcs) n.update(time);

    this.updateMinigames(time, dt);
    this.updateTarget(time, !busy);
    if (!busy) this.checkExits(axis);
    this.narrator.update(dt, !busy, this.player.moving);
    this.updateBarks(time, busy);
    this.audio.duck(this.dialogue.active);
  }

  isBlocked(x, y) {
    // NPC — препятствие «по ногам»: эллипс 70×26
    for (const n of this.npcs) {
      const dx = (x - n.x) / 70;
      const dy = (y - n.y) / 26;
      if (dx * dx + dy * dy < 1) return true;
    }
    return false;
  }

  // ───── взаимодействие ─────
  candidates() {
    const out = [];
    for (const n of this.npcs) out.push({ kind: 'npc', obj: n, x: n.x, y: n.y, top: n.headY, label: 'поговорить' });
    for (const p of this.props) out.push({ kind: 'prop', obj: p, x: p.x, y: p.y, top: p.y - 300, label: p.label });
    for (const p of this.pickups) if (p.active) out.push({ kind: 'pickup', obj: p, x: p.x, y: p.y, top: p.headY, label: 'взять' });
    for (const b of this.balloons) {
      if (b.catchable) out.push({ kind: 'balloon', obj: b, x: b.img.x, y: this.player.y, top: b.img.y - b.img.displayHeight - 20, label: 'схватить шарик' });
    }
    return out;
  }

  updateTarget(time, enabled) {
    let best = null;
    let bestD = INTERACT_DISTANCE;
    if (enabled) {
      for (const c of this.candidates()) {
        const d = Math.hypot(c.x - this.player.x, (c.y - this.player.y) * 1.2);
        if (d < bestD) {
          best = c;
          bestD = d;
        }
      }
    }
    this.target = best;
    this.overlay.showHint(best ? best.label : null);
    this.keyIcon.setVisible(!!best);
    if (best) this.keyIcon.setPosition(best.x, best.top - 30 + Math.round(Math.sin(time / 160) * 6));
  }

  interact(t) {
    if (t.kind === 'npc') this.talkTo(t.obj);
    else if (t.kind === 'prop') this.useProp(t.obj);
    else if (t.kind === 'pickup') this.collect(t.obj);
    else if (t.kind === 'balloon') this.catchBalloon(t.obj);
  }

  ctx() {
    return { running: (q) => q === 'levi_cleanup' && this.minigame?.type === 'cleanup' };
  }

  // подобрать подходящий блок диалога (первый, чьё условие when выполнено) + цепочку then
  resolveScripts(file) {
    const data = DIALOGUES[file];
    if (!data) return [];
    const entries = Object.entries(data.dialogues || {});
    const first = entries.find(([, d]) => check(d.when, this.ctx()));
    if (!first) return [];
    const out = [first[1]];
    let next = first[1].then;
    while (next && data.dialogues[next] && out.length < 6) {
      out.push(data.dialogues[next]);
      next = data.dialogues[next].then;
    }
    return out;
  }

  // друг «пройден»: его задание сдано, а если задания у него нет — с ним уже поговорили
  npcDone(id) {
    const quest = Object.keys(QUESTS).find((q) => QUESTS[q].giver === id);
    return quest ? quests.state(quest) === 'done' : state.flag(`talked_${id}`);
  }

  // after — NPC появляется, только когда пройден предыдущий (друзья встречаются по очереди)
  npcVisible(d) {
    return check(d.when) && (!d.after || this.npcDone(d.after));
  }

  // после разговора: показать тех, кто теперь может появиться
  spawnNewNpcs() {
    const fresh = (this.loc.npcs || []).filter((d) => !this.npcs.some((n) => n.def === d) && this.npcVisible(d));
    for (const d of fresh) {
      const npc = new Npc(this, d, this.walk);
      this.npcs.push(npc);
      npc.setAlpha(0);
      npc.shadow.setAlpha(0);
      this.tweens.add({ targets: [npc, npc.shadow], alpha: 1, duration: 700 });
      this.time.delayedCall(300, () => this.sparkle(npc.x, npc.headY + 40, 8));
    }
    if (fresh.length) {
      this.audio.quest();
      this.overlay.notify('Кто-то ждёт тебя дальше', fresh[0].x > this.player.x ? 'Иди вперёд →' : '← Вернись назад');
    }
  }

  talkTo(npc) {
    const scripts = this.resolveScripts(npc.def.dialogue);
    this.player.faceTowards(npc.x, npc.y);
    npc.faceTowards(this.player.x, this.player.y);
    npc.hop();
    if (!scripts.length) {
      this.emote(npc); // всё уже сказано — просто радуется встрече
      return;
    }
    state.setFlag(`talked_${npc.def.id}`);
    this.confetti.explode(10, npc.x, npc.headY);
    this.playScripts(scripts, () => {
      npc.resetFacing();
      this.spawnNewNpcs();
    });
  }

  useProp(p) {
    let script = p.script;
    if (p.id === 'fridge') {
      if (quests.state('cola') === 'active' && !inventory.has('cola')) script = 'fridge_cola';
      else if (inventory.wasPicked('cola')) script = 'fridge_taken';
    }
    if (p.heart) this.emote({ x: p.heart.x, headY: p.heart.y });
    this.playScripts([narratorData.scripts[script]]);
  }

  playScripts(scripts, onEnd) {
    this.overlay.showHint(null);
    this.keyIcon.setVisible(false);
    this.dialogue.play(scripts, () => {
      this.refreshHud();
      onEnd?.();
      this.checkProgressComments();
    });
  }

  collect(p) {
    const item = ITEMS[p.id];
    p.active = false;
    this.sparkle(p.x, p.y - 60, 6);
    this.audio.pickup();
    p.collect();
    if (item.trash) return this.onTrash(p);
    inventory.add(p.id);
  }

  onItemPicked(id, item) {
    this.refreshHud();
    if (item?.trash) return;
    if (item?.memory) {
      this.overlay.showMemory(item, `assets/items/${item.icon}.png`, () => this.narrator.say('first_memory'));
    } else if (item) {
      this.overlay.notify('Получено', item.name, `assets/items/${item.icon}.png`);
    }
  }

  onQuestCompleted(id) {
    this.audio.quest();
    this.overlay.notify('Задание выполнено', QUESTS[id]?.title);
    const giver = this.npcs.find((n) => n.def.id === QUESTS[id]?.giver);
    if (giver) {
      this.confetti.explode(30, giver.x, giver.headY);
      this.emote(giver);
    }
    this.refreshHud();
  }

  checkProgressComments() {
    this.updateExitMarkers();
    const done = (ids) => ids.every((q) => quests.state(q) === 'done');
    if (this.id === 'city' && done(['levi_cleanup', 'spider_balloons'])) this.time.delayedCall(1200, () => this.narrator.say('city_done'));
    if (this.id === 'park' && done(['cola', 'intrigue', 'three_memories'])) this.time.delayedCall(1200, () => this.narrator.say('park_done'));
  }

  refreshHud() {
    const items = inventory.list().map((id) => ({ id, name: ITEMS[id]?.name || id, src: `assets/items/${ITEMS[id]?.icon}.png` }));
    let objectives = quests.objectives();
    // задания текущей локации — первыми
    objectives = [...objectives.filter((o) => o.location === this.id), ...objectives.filter((o) => o.location !== this.id)];
    this.overlay.updateHud({ location: this.loc.name, objectives, items });
    this.updateExitMarkers();
  }

  // ───── эмоции ─────
  emote(npc, icon = 'heart') {
    const img = this.add.image(npc.x, npc.headY - 20, icon).setDepth(9450).setScale(icon === 'heart' ? 1.3 : 0.5);
    this.tweens.add({ targets: img, y: img.y - 90, alpha: { from: 1, to: 0 }, duration: 1300, ease: 'Quad.easeOut', onComplete: () => img.destroy() });
  }

  // "emote:<npc>:<предмет>" — предмет летит от героя к NPC, затем сердечко (Алибек молча берёт колу)
  emoteEvent(ev) {
    const [, who, item] = ev.split(':');
    const npc = this.npcs.find((n) => n.def.id === who);
    if (!npc) return;
    if (item && ITEMS[item]) {
      const img = this.add.image(this.player.x, this.player.y - 220, `item_${ITEMS[item].icon}`).setDepth(9450);
      img.setScale(90 / img.height);
      this.tweens.add({
        targets: img,
        x: npc.x,
        y: npc.y - 220,
        duration: 600,
        ease: 'Quad.easeInOut',
        onComplete: () => {
          img.destroy();
          npc.hop();
          this.emote(npc);
        },
      });
    } else this.emote(npc);
  }

  // реплики над головой (Алибек: «Эржан…»), пока герой рядом и задание не начато
  updateBarks(time, busy) {
    for (const n of this.npcs) {
      const barks = DIALOGUES[n.def.dialogue]?.idleBarks;
      if (!barks || busy || this.id !== 'park') continue;
      if (quests.state('cola') !== 'not_started') continue;
      const near = Math.abs(n.x - this.player.x) < 900;
      if (!near || (n.nextBark && time < n.nextBark)) continue;
      n.nextBark = time + Phaser.Math.Between(4500, 7000);
      const text = barks[(n.barkIndex = ((n.barkIndex || 0) + 1) % barks.length)];
      const b = this.add
        .text(n.x, n.headY - 30, text, {
          fontFamily: '"Press Start 2P"',
          fontSize: '24px',
          color: '#2b2030',
          backgroundColor: '#f7f1e3',
          padding: { x: 16, y: 12 },
        })
        .setOrigin(0.5, 1)
        .setDepth(9300);
      this.tweens.add({ targets: b, y: b.y - 30, alpha: { from: 1, to: 0 }, delay: 1600, duration: 700, onComplete: () => b.destroy() });
    }
  }

  // ───── выходы ─────
  checkExits(axis) {
    for (const ex of this.loc.exits || []) {
      const atLeft = ex.side === 'left' && this.player.x <= this.walk.minX + 4 && axis.x < 0;
      const atRight = ex.side === 'right' && this.player.x >= this.walk.maxX - 4 && axis.x > 0;
      if (!atLeft && !atRight) continue;
      if (!check(ex.requires)) {
        if (this.time.now - this.lockedAt > 3500) {
          this.lockedAt = this.time.now;
          this.audio.locked();
          this.narrator.say(ex.locked || 'locked_city');
        }
        continue;
      }
      this.goTo(ex.to, ex.entry);
    }
  }

  goTo(to, entry) {
    if (this.transitioning) return;
    this.transitioning = true;
    this.overlay.showHint(null);
    if (this.minigame?.type === 'cleanup') this.stopCleanup(false);
    this.cameras.main.fadeOut(450, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      state.setLocation(to, entry);
      this.scene.restart();
    });
  }

  // ───── мини-игра Леви: собрать мусор за минуту ─────
  startCleanup() {
    if (this.minigame) return;
    const spots = [];
    const items = TRASH.map((id) => {
      let x;
      let y;
      for (let k = 0; k < 40; k++) {
        x = Phaser.Math.Between(350, 2900);
        y = Phaser.Math.Between(this.walk.top + 30, this.walk.bottom - 10);
        if (spots.every((s) => Math.abs(s.x - x) > 260) && Math.abs(x - 1360) > 140) break;
      }
      spots.push({ x, y });
      const p = new Pickup(this, id, x, y, 80);
      this.pickups.push(p);
      return p;
    });
    this.minigame = { type: 'cleanup', left: CLEANUP_MS, items, got: 0 };
    this.narrator.say('cleanup_start');
    this.refreshTimer();
  }

  onTrash() {
    const m = this.minigame;
    if (!m) return;
    m.got += 1;
    this.refreshTimer();
    if (m.got >= m.items.length) {
      this.stopCleanup(true);
      quests.markReady('levi_cleanup');
      this.audio.quest();
      this.overlay.notify('Улица чистая!', 'Доложи Леви');
    }
  }

  stopCleanup(won) {
    const m = this.minigame;
    if (!m) return;
    for (const p of m.items) if (p.active) p.destroy();
    this.pickups = this.pickups.filter((p) => !m.items.includes(p));
    this.minigame = null;
    this.overlay.setTimer(null);
    if (!won) state.setFlag('cleanup_failed');
  }

  refreshTimer() {
    const m = this.minigame;
    const s = Math.ceil(m.left / 1000);
    this.overlay.setTimer(`Мусор ${m.got}/${m.items.length} · ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, s <= 10);
  }

  // ───── мини-игра Человека-паука: поймать три шарика ─────
  startBalloons() {
    const ids = QUESTS.spider_balloons.items.filter((id) => !inventory.has(id) && !this.balloons.some((b) => b.id === id));
    ids.forEach((id, i) => {
      const img = this.add.image(0, 0, `item_${ITEMS[id].icon}`).setOrigin(0.5, 1).setDepth(4800);
      img.setScale(230 / img.height);
      this.balloons.push({ id, img, baseX: 2300 + i * 650 + Phaser.Math.Between(-100, 100), ph: Math.random() * Math.PI * 2, catchable: false });
    });
    if (ids.length) this.narrator.say('balloons_start');
  }

  catchBalloon(b) {
    this.balloons = this.balloons.filter((x) => x !== b);
    this.audio.pickup();
    this.sparkle(b.img.x, b.img.y - 120, 6);
    this.tweens.add({
      targets: b.img,
      x: this.player.x,
      y: this.player.y - 200,
      scale: b.img.scale * 0.5,
      alpha: 0,
      duration: 450,
      onComplete: () => b.img.destroy(),
    });
    inventory.add(b.id);
  }

  updateMinigames(time, dt) {
    const m = this.minigame;
    if (m?.type === 'cleanup' && !this.dialogue.active) {
      const before = Math.ceil(m.left / 1000);
      m.left -= dt;
      if (Math.ceil(m.left / 1000) !== before) {
        this.refreshTimer();
        if (m.left < 10500) this.audio.tick();
      }
      if (m.left <= 0) {
        this.stopCleanup(false);
        this.audio.wrong();
        this.narrator.say('cleanup_fail');
      }
    }
    const t = time / 1000;
    for (const b of this.balloons) {
      // шарик плавает над улицей и иногда опускается так, что можно схватить ниточку
      b.img.x = b.baseX + 360 * Math.sin(t * 0.21 + b.ph);
      b.img.y = 570 + 150 * Math.sin(t * 0.8 + b.ph * 1.7) + 8 * Math.sin(t * 3 + b.ph);
      b.img.angle = 4 * Math.sin(t * 1.3 + b.ph);
      const was = b.catchable;
      b.catchable = b.img.y > 640;
      // шарик опустился — ниточка блестит, можно хватать
      if (b.catchable && (!was || time - (b.sparkAt || 0) > 450)) {
        b.sparkAt = time;
        this.sparkle(b.img.x + Phaser.Math.Between(-12, 12), b.img.y - Phaser.Math.Between(0, 60), 3);
      }
    }
  }

  // ───── финал ─────
  cheer() {
    this.audio.fanfare();
    this.npcs.forEach((n, i) => this.time.delayedCall(i * 90, () => n.hop()));
    for (let i = 0; i < 6; i++) {
      this.time.delayedCall(i * 260, () => {
        const v = this.cameras.main.worldView;
        this.confetti.explode(40, v.x + Phaser.Math.Between(200, VIEW_W - 200), Phaser.Math.Between(300, 600));
      });
    }
  }

  // пока открыто поле ввода, Phaser не должен перехватывать клавиши (WASD, пробел, E);
  // возвращает функцию, которая включает клавиатуру обратно
  releaseKeyboard() {
    const kb = this.input.keyboard;
    kb.enabled = false;
    kb.disableGlobalCapture();
    kb.resetKeys();
    return () => {
      kb.enabled = true;
      kb.enableGlobalCapture();
    };
  }

  // украшения без взаимодействия: бумажка на стене (depth 4 — поверх фона, за людьми)
  buildDecor() {
    for (const d of this.loc.decor || []) {
      if (d.type !== 'note') continue;
      const g = this.add.graphics();
      g.fillStyle(0x000000, 0.28).fillRect(-13, -15, 30, 36); // тень на стене
      g.fillStyle(0xe4d5b5).fillRect(-15, -18, 30, 36); // бумага (тёплая, в тон заката)
      g.fillStyle(0xcdbb98).fillTriangle(15, 10, 15, 18, 7, 18); // загнутый уголок
      g.fillStyle(0xf1e9cf, 0.8).fillRect(-7, -22, 14, 7); // скотч
      const t = this.add.text(0, 1, d.text, { fontFamily: '"Press Start 2P"', fontSize: '18px', color: '#2f2238' }).setOrigin(0.5);
      this.add.container(d.x, d.y, [g, t]).setAngle(d.angle || 0).setDepth(4);
    }
  }

  // ───── финал: свечи на торте ─────
  buildCandles() {
    this.candles = [];
    if (this.id !== 'party' || state.flag('wish_made')) return;
    if (!this.textures.exists('candle_flame')) {
      const g = this.make.graphics({ x: 0, y: 0 }, false);
      g.fillStyle(0xff9a1f).fillEllipse(8, 18, 14, 24);
      g.fillStyle(0xffd23f).fillEllipse(8, 20, 9, 16);
      g.fillStyle(0xfff6d8).fillEllipse(8, 23, 5, 8);
      g.generateTexture('candle_flame', 16, 30);
      g.clear().fillStyle(0xffc860).fillCircle(32, 32, 32);
      g.generateTexture('candle_glow', 64, 64);
      g.destroy();
    }
    for (const c of CAKE.world) {
      // depth 10: поверх фона, но за людьми (у них depth = y ≥ 850)
      const glow = this.add.image(c.x, c.y - c.h * 0.5, 'candle_glow').setDepth(10).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.3).setScale(c.h / 22);
      const flame = this.add.image(c.x, c.y + 1, 'candle_flame').setOrigin(0.5, 1).setDepth(11).setScale(c.h / 26);
      const sx = flame.scaleX;
      this.tweens.add({ targets: flame, scaleX: sx * 0.8, scaleY: sx * 1.2, duration: Phaser.Math.Between(110, 220), yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.tweens.add({ targets: glow, alpha: 0.18, duration: Phaser.Math.Between(180, 320), yoyo: true, repeat: -1 });
      this.candles.push({ flame, glow, x: c.x, y: c.y });
    }
  }

  // звук выдоха уже прозвучал в окне желания
  blowCandles() {
    this.candles.forEach((c, i) => {
      this.time.delayedCall(i * 70, () => {
        this.tweens.killTweensOf([c.flame, c.glow]);
        this.tweens.add({ targets: [c.flame, c.glow], alpha: 0, scaleY: 0, duration: 220, onComplete: () => [c.flame, c.glow].forEach((o) => o.destroy()) });
        for (let k = 0; k < 3; k++) {
          const puff = this.add.circle(c.x, c.y - 4, 3, 0xe8e4f0, 0.7).setDepth(12);
          this.tweens.add({
            targets: puff,
            x: c.x + Phaser.Math.Between(-10, 10),
            y: c.y - Phaser.Math.Between(40, 70),
            scale: 3,
            alpha: 0,
            delay: k * 150,
            duration: 1300,
            ease: 'Sine.easeOut',
            onComplete: () => puff.destroy(),
          });
        }
      });
    });
    this.candles = [];
  }

  openWish() {
    if (state.flag('wish_made')) return;
    const restoreKeys = this.releaseKeyboard();
    this.overlay.openWish({
      flames: CAKE.closeup,
      blow: () => this.audio.blow(),
      onDone: () => {
        restoreKeys();
        state.setFlag('wish_made');
        this.blowCandles();
        this.time.delayedCall(700, () => this.cheer());
        this.time.delayedCall(1900, () => this.playScripts([DIALOGUES.party.scripts.after_wish]));
      },
    });
  }

  openCode() {
    const restoreKeys = this.releaseKeyboard();
    this.overlay.openCode({
      configured: hasInvitation(),
      onClose: restoreKeys,
      submit: async (code) => {
        const text = await decryptInvitation(code);
        if (text == null) {
          this.audio.wrong();
          return false;
        }
        state.setFlag('invitation_opened');
        this.cheer();
        this.overlay.showInvitation(text);
        return true;
      },
    });
  }
}
