import Phaser from 'phaser';
import { IMAGES, SHEETS, CHARACTERS, CHAR_ROWS, CHAR_COLS } from '../data/assets.js';

// Загрузка ассетов и создание анимаций.
export default class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload() {
    this.load.setPath('assets/');
    for (const [key, file] of IMAGES) this.load.image(key, file);
    for (const [key, file, frameWidth, frameHeight] of SHEETS) {
      this.load.spritesheet(key, file, { frameWidth, frameHeight });
    }
  }

  create() {
    for (const key of CHARACTERS) {
      this.textures.get(key).setFilter(Phaser.Textures.FilterMode.LINEAR); // персонажи — сглаженные, мир — пиксельный
      this.createCharacterAnims(key);
    }
    this.anims.create({ key: 'fountain-flow', frames: this.anims.generateFrameNumbers('fountain', { start: 0, end: 1 }), frameRate: 3, repeat: -1 });
    this.anims.create({ key: 'pond-shimmer', frames: this.anims.generateFrameNumbers('pond', { start: 0, end: 1 }), frameRate: 1.2, repeat: -1 });
    this.scene.start('Game');
  }

  // ключи: `${персонаж}:idle:${направление}` и `${персонаж}:walk:${направление}`
  createCharacterAnims(key) {
    for (const [dir, row] of Object.entries(CHAR_ROWS)) {
      const base = row * CHAR_COLS;
      this.anims.create({ key: `${key}:idle:${dir}`, frames: [{ key, frame: base }], frameRate: 1, repeat: -1 });
      this.anims.create({
        key: `${key}:walk:${dir}`,
        frames: this.anims.generateFrameNumbers(key, { start: base + 1, end: base + 6 }),
        frameRate: 8,
        repeat: -1,
      });
    }
  }
}
