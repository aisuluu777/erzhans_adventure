import Phaser from 'phaser';
import { IMAGES, SHEETS, CHARACTERS, CHAR_ROWS, CHAR_COLS } from '../data/assets.js';
import { CHAR_META } from '../data/characters.js';
import { SPEAKERS } from '../content/characters.js';
import state from '../systems/GameState.js';

// Загрузка ассетов, анимации персонажей, портреты для окна диалога.
export default class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload() {
    const overlay = this.registry.get('overlay');
    this.load.on('progress', (p) => overlay.setLoading(p));
    this.load.setPath('assets/');
    for (const [key, file] of IMAGES) this.load.image(key, file);
    for (const [key, file, frameWidth, frameHeight] of SHEETS) {
      this.load.spritesheet(key, file, { frameWidth, frameHeight });
    }
  }

  create() {
    for (const key of CHARACTERS) {
      this.textures.get(key).setFilter(Phaser.Textures.FilterMode.LINEAR);
      this.createCharacterAnims(key);
    }
    // мелкие пиксельные картинки (значок E, искра, конфетти) — без сглаживания
    for (const key of ['key_e', 'spark', 'confetti', 'leaf_green', 'leaf_orange']) {
      this.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
    }
    this.makeHeart();
    this.registry.get('overlay').portraits = this.makePortraits();

    state.load();
    this.registry.get('overlay').ready(state.hasSave());
    this.scene.start('Location');
  }

  // ключи: `${персонаж}:idle:${направление}` и `${персонаж}:walk:${направление}`;
  // у idle-листов (стоят на месте) — `${персонаж}:idle`; у npc-листов ещё `${персонаж}:face:${направление}`
  createCharacterAnims(key) {
    const m = CHAR_META[key];
    if (m.type === 'idle' || m.type === 'npc') {
      const n = m.type === 'npc' ? m.idleFrames : m.frames;
      const frames = this.anims.generateFrameNumbers(key, { start: 0, end: n - 1 });
      this.anims.create({ key: `${key}:idle`, frames: [...frames, ...frames.slice(1, -1).reverse()], frameRate: 4, repeat: -1 });
      // npc: кадр, повёрнутый к собеседнику — `${персонаж}:face:${направление}`
      for (const [dir, frame] of Object.entries(m.turn || {})) {
        this.anims.create({ key: `${key}:face:${dir}`, frames: [{ key, frame }], frameRate: 1, repeat: -1 });
      }
      return;
    }
    for (const [dir, row] of Object.entries(CHAR_ROWS)) {
      const base = row * CHAR_COLS;
      this.anims.create({ key: `${key}:idle:${dir}`, frames: [{ key, frame: base }], frameRate: 1, repeat: -1 });
      this.anims.create({
        key: `${key}:walk:${dir}`,
        frames: this.anims.generateFrameNumbers(key, { start: base + 1, end: base + 6 }),
        frameRate: 9,
        repeat: -1,
      });
    }
  }

  makeHeart() {
    const g = this.make.graphics({ x: 0, y: 0 }, false);
    const px = [
      '.##.##.',
      '#######',
      '#######',
      '.#####.',
      '..###..',
      '...#...',
    ];
    px.forEach((row, y) =>
      [...row].forEach((c, x) => {
        if (c !== '#') return;
        g.fillStyle(y === 1 && x === 1 ? 0xffc0c8 : 0xe8344e);
        g.fillRect(x * 8, y * 8, 8, 8);
      }),
    );
    g.generateTexture('heart', 56, 48);
    g.destroy();
  }

  // портрет = голова и плечи из первого кадра листа (для окна диалога)
  makePortraits() {
    const out = {};
    for (const [id, sp] of Object.entries(SPEAKERS)) {
      if (!sp.sprite || sp.portrait || !this.textures.exists(sp.sprite)) continue;
      const m = CHAR_META[sp.sprite];
      const frame = this.textures.getFrame(sp.sprite, 0);
      const src = frame.source.image;
      const c = document.createElement('canvas');
      c.width = frame.cutWidth;
      c.height = frame.cutHeight;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(src, frame.cutX, frame.cutY, frame.cutWidth, frame.cutHeight, 0, 0, frame.cutWidth, frame.cutHeight);
      const top = m.frameHeight - m.feetPad - m.figure;
      // центр головы — середина непрозрачных пикселей в верхних 12% фигуры
      const probe = ctx.getImageData(0, top, c.width, Math.round(m.figure * 0.12)).data;
      let sum = 0;
      let n = 0;
      for (let i = 3; i < probe.length; i += 4) {
        if (probe[i] > 128) {
          sum += ((i - 3) / 4) % c.width;
          n++;
        }
      }
      const cx = n ? sum / n : c.width / 2;
      const size = m.figure * 0.4;
      const out1 = document.createElement('canvas');
      out1.width = out1.height = 200;
      const o = out1.getContext('2d');
      o.imageSmoothingQuality = 'high';
      o.drawImage(c, cx - size / 2, top - size * 0.06, size, size, 0, 0, 200, 200);
      out[id] = out1.toDataURL();
    }
    return out;
  }
}
