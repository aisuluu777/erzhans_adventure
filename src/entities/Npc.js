import Phaser from 'phaser';
import { TILE } from '../config.js';
import { setupCharacter } from './characterSprite.js';

// NPC: стоит на месте, «дышит» (idle), поворачивается к собеседнику. Данные берутся из data/npcs.js.
export default class Npc extends Phaser.GameObjects.Sprite {
  constructor(scene, def) {
    super(scene, def.x * TILE, def.y * TILE, def.sprite, 0);
    scene.add.existing(this);
    setupCharacter(this, def.sprite); // масштаб и точка опоры (x, y) — под ногами
    // статичный «след» под ногами: герой его не сдвинет (у статичного тела Phaser размер берётся со всего спрайта, поэтому — зона)
    this.collider = scene.add.zone(this.x, this.y - 4, 12, 8);
    scene.physics.add.existing(this.collider, true);

    this.def = def;
    this.facing = def.facing || 'down';
    this.baseY = this.y;
    this.setDepth(this.y);
    this.idle();
  }

  idle() {
    this.play(`${this.def.sprite}:idle:${this.facing}`, true);
  }

  faceTowards(x, y) {
    const dx = x - this.x;
    const dy = y - this.y;
    this.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
    this.idle();
  }

  // небольшой подпрыгивающий «отклик» в начале разговора
  hop() {
    this.scene.tweens.add({ targets: this, y: this.baseY - 3, duration: 90, yoyo: true, ease: 'Quad.easeOut' });
  }
}
