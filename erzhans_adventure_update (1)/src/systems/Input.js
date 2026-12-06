// Управление: клавиатура (стрелки/WASD, E/Enter/Пробел, Esc) и сенсорный джойстик с кнопкой E (overlay).
// action и pause ловятся по событию нажатия, чтобы быстрый тап в один кадр не потерялся.
export default class Input {
  constructor(scene, overlay) {
    this.overlay = overlay;
    const kb = scene.input.keyboard;
    this.cursors = kb.createCursorKeys();
    this.wasd = kb.addKeys({ up: 'W', down: 'S', left: 'A', right: 'D' });
    this.action = false;
    this.pause = false;
    const act = (e) => {
      if (!e.repeat) this.action = true;
    };
    kb.on('keydown-E', act);
    kb.on('keydown-ENTER', act);
    kb.on('keydown-SPACE', act);
    kb.on('keydown-ESC', () => (this.pause = true));
    this.offTouch = overlay.onTouchAction(() => (this.action = true));
    scene.events.once('shutdown', () => {
      kb.removeAllListeners();
      this.offTouch();
    });
  }

  axis() {
    const c = this.cursors;
    const w = this.wasd;
    let x = (c.right.isDown || w.right.isDown ? 1 : 0) - (c.left.isDown || w.left.isDown ? 1 : 0);
    let y = (c.down.isDown || w.down.isDown ? 1 : 0) - (c.up.isDown || w.up.isDown ? 1 : 0);
    const t = this.overlay.stick;
    if (!x && !y && (t.x || t.y)) {
      x = t.x;
      y = t.y;
    }
    return { x, y };
  }

  // забрать нажатия этого кадра
  take() {
    const r = { action: this.action, pause: this.pause };
    this.action = this.pause = false;
    return r;
  }
}
