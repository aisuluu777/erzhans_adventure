import Phaser from 'phaser';
import { NPC_SCALE } from '../config.js';
import { CHAR_META } from '../data/characters.js';
import { setupCharacter, applyDepth, faceFrom, figureHeight } from './characterSprite.js';

// NPC стоит на месте и «дышит». Лист type npc (друзья, Рассказчица): анимация дыхания,
// а в разговоре — кадр, повёрнутый к собеседнику. Лист ходьбы (type walk) поворачивается к собеседнику;
// у idle-листа (Эльхан, Леви, Человек-паук) проигрывается только анимация ожидания.
export default class Npc extends Phaser.GameObjects.Sprite {
  constructor(scene, def, walk) {
    const key = def.sprite || def.id;
    super(scene, def.x, def.y, key, 0);
    scene.add.existing(this);
    this.def = def;
    this.key = key;
    this.walk = walk;
    // рост относительно героя: scale из locations.js, иначе NPC_SCALE — именинник выше всех
    this.baseScale = setupCharacter(this, key) * (def.scale ?? NPC_SCALE);
    this.type = CHAR_META[key].type;
    this.idleType = this.type === 'idle' || this.type === 'npc';
    this.talking = false;
    this.facing = def.facing || 'down';
    this.baseY = def.y;
    this.groundY = def.y;
    this.breath = Math.random() * Math.PI * 2;
    applyDepth(this, walk);
    this.idle();
    if (this.idleType) this.anims.setProgress(Math.random());
  }

  get headY() {
    return this.y - figureHeight(this);
  }

  idle() {
    this.play(this.idleType ? `${this.key}:idle` : `${this.key}:idle:${this.facing}`, true);
  }

  faceTowards(x, y) {
    if (this.type === 'npc') {
      // сбоку от собеседника — повернуться в профиль, иначе — лицом к зрителю
      const dx = x - this.x;
      const dir = Math.abs(dx) > 30 ? (dx > 0 ? 'right' : 'left') : 'down';
      this.talking = true;
      this.play(`${this.key}:face:${dir}`, true);
      return;
    }
    if (this.idleType) return;
    this.facing = faceFrom(x - this.x, (y - this.y) * 0.3);
    this.idle();
  }

  resetFacing() {
    this.facing = this.def.facing || 'down';
    this.talking = false;
    this.idle();
    if (this.type === 'npc') this.anims.setProgress(Math.random());
  }

  // небольшой «отклик» в начале разговора
  hop() {
    this.scene.tweens.add({ targets: this, y: this.baseY - 18, duration: 110, yoyo: true, ease: 'Quad.easeOut' });
  }

  update(time) {
    applyDepth(this, this.walk);
    if (!this.idleType) this.scaleY *= 1 + 0.008 * Math.sin(time / 700 + this.breath); // дыхание
  }
}
