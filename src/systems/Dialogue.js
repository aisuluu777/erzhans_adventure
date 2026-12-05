import { TYPE_SPEED } from '../config.js';

// Диалог с одним NPC: реплики по очереди, «печатающийся» текст, закрытие после последней.
export default class Dialogue {
  constructor(overlay, player) {
    this.overlay = overlay;
    this.player = player;
    this.active = false;
    this.npc = null;
    this.lines = [];
    this.index = 0;
    this.chars = 0;
    this.typing = false;
    this.onStart = null; // колбэк для эффектов
  }

  start(npc) {
    if (this.active) return;
    this.active = true;
    this.npc = npc;
    this.lines = npc.def.lines;
    this.index = 0;
    this.player.locked = true;
    this.player.faceTowards(npc.x, npc.y);
    npc.faceTowards(this.player.x, this.player.y);
    this.overlay.openDialog(npc.def.name);
    this.beginLine();
    this.onStart?.(npc);
  }

  beginLine() {
    this.chars = 0;
    this.typing = true;
    this.overlay.setArrow(false);
    this.render();
  }

  render() {
    const line = this.lines[this.index];
    const n = Math.floor(this.chars);
    this.overlay.setText(line.slice(0, n), line.slice(n));
  }

  update(dt) {
    if (!this.active || !this.typing) return;
    const line = this.lines[this.index];
    const before = Math.floor(this.chars);
    this.chars = Math.min(line.length, this.chars + (dt / 1000) * TYPE_SPEED);
    if (Math.floor(this.chars) !== before) this.render();
    if (this.chars >= line.length) this.finishTyping();
  }

  finishTyping() {
    this.chars = this.lines[this.index].length;
    this.typing = false;
    this.render();
    this.overlay.setArrow(true);
  }

  // E или Enter: дописать строку → следующая строка → закрыть
  advance() {
    if (!this.active) return;
    if (this.typing) {
      this.finishTyping();
      return;
    }
    this.index += 1;
    if (this.index >= this.lines.length) this.end();
    else this.beginLine();
  }

  end() {
    this.active = false;
    this.overlay.closeDialog();
    this.npc.facing = this.npc.def.facing || 'down';
    this.npc.idle();
    this.npc = null;
    this.player.locked = false;
  }
}
