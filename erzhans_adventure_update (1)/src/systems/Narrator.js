import state from './GameState.js';
import narrator from '../content/dialogues/narrator.json';
import { IDLE_COMMENT_MS } from '../config.js';

// Комментарии Рассказчицы: короткие реплики с портретом, не останавливают игру и сами исчезают.
// Тексты — content/dialogues/narrator.json → comments. once: true — показать один раз за игру.
export default class Narrator {
  constructor(overlay, audio) {
    this.overlay = overlay;
    this.audio = audio;
    this.idleMs = 0;
    this.idleIndex = 0;
  }

  say(key) {
    const c = narrator.comments[key];
    if (!c) return;
    if (c.once && state.flag(`comment_${key}`)) return;
    if (c.once) state.setFlag(`comment_${key}`);
    let text = this.overlay.touch && c.touch ? c.touch : c.text;
    if (Array.isArray(text)) text = text[this.idleIndex++ % text.length];
    this.overlay.toast(text);
    this.audio?.blip('narrator');
  }

  // вызывается каждый кадр; active — герой может ходить, moving — двигается ли
  update(dt, active, moving) {
    if (!active || moving) {
      this.idleMs = 0;
      return;
    }
    this.idleMs += dt;
    if (this.idleMs > IDLE_COMMENT_MS) {
      this.idleMs = 0;
      this.say('idle');
    }
  }
}
