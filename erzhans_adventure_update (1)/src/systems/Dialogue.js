import { TYPE_SPEED } from '../config.js';
import { SPEAKERS } from '../content/characters.js';
import state from './GameState.js';
import bus from './EventBus.js';
import { quests, inventory } from './Quests.js';

// Диалог: очередь «скриптов» (блоков из JSON), у каждого — реплики разных говорящих и действия,
// которые выполняются в конце блока: startsQuest, completesQuest, giveItem, setFlag, event.
// У реплики может быть своё event — срабатывает, когда реплика начинается.
export default class Dialogue {
  constructor(overlay, audio) {
    this.overlay = overlay;
    this.audio = audio;
    this.active = false;
    this.queue = [];
    this.lines = [];
    this.index = 0;
    this.chars = 0;
    this.typing = false;
    this.onEnd = null;
  }

  // scripts — один блок или массив блоков; onEnd вызывается после последнего
  play(scripts, onEnd) {
    this.queue = Array.isArray(scripts) ? [...scripts] : [scripts];
    this.onEnd = onEnd || null;
    this.active = true;
    this.nextScript();
  }

  nextScript() {
    this.script = this.queue.shift();
    if (!this.script) return this.finish();
    bus.emit('dialogue:started', this.script);
    this.lines = this.script.lines || [];
    this.index = 0;
    if (!this.lines.length) return this.endScript(); // блок без реплик — только действия
    this.overlay.openDialog();
    this.beginLine();
  }

  beginLine() {
    const line = this.lines[this.index];
    const sp = line.speaker ? SPEAKERS[line.speaker] || { name: line.speaker } : null;
    this.overlay.setSpeaker(sp, line.speaker);
    this.chars = 0;
    this.typing = true;
    this.overlay.setArrow(false);
    this.overlay.setTalking(true);
    this.render();
    this.audio?.blip(line.speaker);
    if (line.event) bus.emit(line.event, line);
  }

  render() {
    const text = this.lines[this.index].text;
    const n = Math.floor(this.chars);
    // не разрываем суррогатную пару (эмодзи)
    const cut = n > 0 && n < text.length && /[\uDC00-\uDFFF]/.test(text[n]) ? n + 1 : n;
    this.overlay.setText(text.slice(0, cut), text.slice(cut));
  }

  update(dt) {
    if (!this.active || !this.typing) return;
    const text = this.lines[this.index].text;
    const before = Math.floor(this.chars);
    this.chars = Math.min(text.length, this.chars + (dt / 1000) * TYPE_SPEED);
    if (Math.floor(this.chars) !== before) this.render();
    if (this.chars >= text.length) this.finishTyping();
  }

  finishTyping() {
    this.chars = this.lines[this.index].text.length;
    this.typing = false;
    this.render();
    this.overlay.setArrow(true);
    this.overlay.setTalking(false);
  }

  // E / Enter / тап: дописать строку → следующая → следующий блок → закрыть
  advance() {
    if (!this.active || !this.lines.length) return;
    if (this.typing) return this.finishTyping();
    this.index += 1;
    if (this.index >= this.lines.length) this.endScript();
    else this.beginLine();
  }

  endScript() {
    const s = this.script;
    if (s.startsQuest) quests.start(s.startsQuest);
    if (s.completesQuest) quests.complete(s.completesQuest);
    if (s.giveItem) inventory.add(s.giveItem);
    if (s.setFlag) state.setFlag(s.setFlag);
    bus.emit('dialogue:ended', s);
    if (s.event) bus.emit(s.event, s);
    this.nextScript();
  }

  finish() {
    this.active = false;
    this.overlay.closeDialog();
    const cb = this.onEnd;
    this.onEnd = null;
    cb?.();
  }
}
