import Phaser from 'phaser';
import { PLAYER_SPEED, PLAYER_SMOOTH, HERO_SPRITE } from '../config.js';
import { setupCharacter, setFeetBody } from './characterSprite.js';

// Главный герой: движение с плавным разгоном, анимации по направлению, столкновения по «ногам».
export default class Player extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, x, y) {
    super(scene, x, y, HERO_SPRITE, 0);
    this.key = HERO_SPRITE;
    scene.add.existing(this);
    setupCharacter(this, this.key); // масштаб и точка опоры (x, y) — под ногами
    scene.physics.add.existing(this);
    setFeetBody(this, this.key, 10, 6);
    this.setCollideWorldBounds(true);

    this.facing = 'down';
    this.locked = true; // true — управление выключено (стартовый экран, диалог)

    const kb = scene.input.keyboard;
    this.cursors = kb.createCursorKeys();
    this.wasd = kb.addKeys({ up: 'W', down: 'S', left: 'A', right: 'D' });
    this.play(`${this.key}:idle:down`);
  }

  update(dt) {
    const c = this.cursors;
    const w = this.wasd;
    let dx = 0;
    let dy = 0;
    if (!this.locked) {
      dx = (c.right.isDown || w.right.isDown ? 1 : 0) - (c.left.isDown || w.left.isDown ? 1 : 0);
      dy = (c.down.isDown || w.down.isDown ? 1 : 0) - (c.up.isDown || w.up.isDown ? 1 : 0);
    }

    // плавный разгон и торможение
    const len = Math.hypot(dx, dy) || 1;
    const k = 1 - Math.exp(-PLAYER_SMOOTH * (dt / 1000));
    const vx = this.body.velocity.x + ((dx / len) * PLAYER_SPEED - this.body.velocity.x) * k;
    const vy = this.body.velocity.y + ((dy / len) * PLAYER_SPEED - this.body.velocity.y) * k;
    this.body.setVelocity(vx, vy);

    if (dx !== 0) this.facing = dx > 0 ? 'right' : 'left';
    else if (dy !== 0) this.facing = dy > 0 ? 'down' : 'up';

    this.playAnim(Math.hypot(vx, vy) > 10 && !this.locked ? 'walk' : 'idle');
    this.setDepth(this.y);
  }

  playAnim(action) {
    this.anims.play(`${this.key}:${action}:${this.facing}`, true);
  }

  // повернуться к точке (например, к собеседнику)
  faceTowards(x, y) {
    const dx = x - this.x;
    const dy = y - this.y;
    this.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
  }
}
