import Phaser from 'phaser';
import { CHAR_META } from '../data/characters.js';
import { setupCharacter, applyDepth, faceFrom, figureHeight } from './characterSprite.js';

// NPC стоит на месте и «дышит». У листа ходьбы (type walk) поворачивается к собеседнику;
// у idle-листа (Эльхан, Леви, Человек-паук) проигрывается анимация ожидания.
export default class Npc extends Phaser.GameObjects.Sprite {
  constructor(scene, def, walk) {
    const key = def.sprite || def.id;
    super(scene, def.x, def.y, key, 0);
    scene.add.existing(this);
    this.def = def;
    this.key = key;
    this.walk = walk;
    this.baseScale = setupCharacter(this, key);
    this.idleType = CHAR_META[key].type === 'idle';
    this.facing = def.facing || 'down';
    this.baseY = def.y;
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
    if (this.idleType) return;
    this.facing = faceFrom(x - this.x, (y - this.y) * 0.3);
    this.idle();
  }

  resetFacing() {
    this.facing = this.def.facing || 'down';
    this.idle();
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
