import Phaser from 'phaser';
import { PLAYER_SPEED, PLAYER_DEPTH_SPEED, PLAYER_SMOOTH, HERO_SPRITE } from '../config.js';
import { setupCharacter, applyDepth, faceFrom } from './characterSprite.js';

// Главный герой (вид сбоку): влево-вправо по локации и немного «в глубину» по полосе пола.
// Физики нет: позиция ограничивается полосой walk и препятствиями (scene.isBlocked).
export default class Player extends Phaser.GameObjects.Sprite {
  constructor(scene, x, y, walk, facing = 'down') {
    super(scene, x, y, HERO_SPRITE, 0);
    this.key = HERO_SPRITE;
    scene.add.existing(this);
    this.baseScale = setupCharacter(this, this.key);
    this.walk = walk;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.locked = true; // управление выключено (титульный экран, диалог, переход)
    applyDepth(this, walk);
    this.playAnim('idle');
  }

  get moving() {
    return Math.hypot(this.vx, this.vy) > 20;
  }

  update(dt, axis) {
    let { x: dx, y: dy } = this.locked ? { x: 0, y: 0 } : axis;
    const len = Math.hypot(dx, dy);
    if (len > 1) {
      dx /= len;
      dy /= len;
    }
    const k = 1 - Math.exp(-PLAYER_SMOOTH * (dt / 1000));
    this.vx += (dx * PLAYER_SPEED - this.vx) * k;
    this.vy += (dy * PLAYER_SPEED * PLAYER_DEPTH_SPEED - this.vy) * k;
    if (Math.abs(this.vx) < 1) this.vx = 0;
    if (Math.abs(this.vy) < 1) this.vy = 0;

    const s = dt / 1000;
    const w = this.walk;
    const nx = Phaser.Math.Clamp(this.x + this.vx * s, w.minX, w.maxX);
    if (!this.scene.isBlocked(nx, this.y)) this.x = nx;
    else this.vx = 0;
    const ny = Phaser.Math.Clamp(this.y + this.vy * s, w.top, w.bottom);
    if (!this.scene.isBlocked(this.x, ny)) this.y = ny;
    else this.vy = 0;

    if (dx || dy) this.facing = faceFrom(dx, dy);
    this.playAnim(this.moving && !this.locked ? 'walk' : 'idle');
    applyDepth(this, w);
  }

  playAnim(action) {
    this.anims.play(`${this.key}:${action}:${this.facing}`, true);
  }

  faceTowards(x, y) {
    this.facing = faceFrom(x - this.x, (y - this.y) * 0.3);
    this.playAnim('idle');
  }
}
