import Phaser from 'phaser';
import { TILE, DEBUG, RENDER_ZOOM } from '../config.js';
import {
  WORLD_W, WORLD_H, WORLD_PX_W, WORLD_PX_H, PLAYER_START, WALK_BOUNDS,
  OBJECTS, PATH_GRID, pathTileIndex, grassTileIndex, buildDecor,
} from '../data/map.js';
import { OBJECT_TYPES } from '../data/objects.js';
import { NPCS } from '../data/npcs.js';
import Player from '../entities/Player.js';
import Npc from '../entities/Npc.js';
import Dialogue from '../systems/Dialogue.js';
import Interaction from '../systems/Interaction.js';
import Ambient from '../systems/Ambient.js';

// Игровой мир: парк, герой, NPC, диалоги. Стартовый экран — HTML-оверлей поверх этой сцены.
export default class GameScene extends Phaser.Scene {
  constructor() {
    super('Game');
  }

  create() {
    const overlay = this.registry.get('overlay');
    this.started = overlay.started;

    this.walls = this.physics.add.staticGroup();
    this.buildGround();
    this.buildDecor();
    this.buildObjects();

    this.player = new Player(this, PLAYER_START.x * TILE, PLAYER_START.y * TILE);
    this.npcs = NPCS.map((def) => {
      const npc = new Npc(this, def);
      this.walls.add(npc.collider);
      return npc;
    });

    this.physics.world.setBounds(WALK_BOUNDS.left, WALK_BOUNDS.top, WALK_BOUNDS.right - WALK_BOUNDS.left, WALK_BOUNDS.bottom - WALK_BOUNDS.top);
    this.physics.add.collider(this.player, this.walls);

    const cam = this.cameras.main;
    cam.setZoom(RENDER_ZOOM);
    cam.setBounds(0, 0, WORLD_PX_W, WORLD_PX_H);
    cam.startFollow(this.player, true, 0.12, 0.12);
    cam.centerOn(this.player.x, this.player.y);

    // E / Enter ловим по событию keydown (а не JustDown): быстрый тап в один кадр не потеряется
    this.pressedE = false;
    this.pressedEnter = false;
    const kb = this.input.keyboard;
    kb.on('keydown-E', (e) => !e.repeat && (this.pressedE = true));
    kb.on('keydown-ENTER', (e) => !e.repeat && (this.pressedEnter = true));

    this.ambient = new Ambient(this);
    this.dialogue = new Dialogue(overlay, this.player);
    this.dialogue.onStart = (npc) => {
      this.ambient.burst(npc.x, npc.baseY - 26);
      npc.hop();
    };
    this.interaction = new Interaction(this, overlay, this.player, this.npcs);

    overlay.onStart(() => (this.started = true));
    this.player.locked = !this.started;
  }

  update(time, delta) {
    const justE = this.pressedE;
    const justEnter = this.pressedEnter;
    this.pressedE = this.pressedEnter = false;

    if (this.started) {
      if (this.dialogue.active) {
        if (justE || justEnter) this.dialogue.advance();
      } else if (justE && this.interaction.target) {
        this.dialogue.start(this.interaction.target);
      }
      if (!this.dialogue.active) this.player.locked = false;
    }

    this.dialogue.update(delta);
    this.player.update(delta);
    this.interaction.update(time, this.started && !this.dialogue.active);
  }

  // ───── построение мира ─────
  buildGround() {
    const map = this.make.tilemap({ tileWidth: TILE, tileHeight: TILE, width: WORLD_W, height: WORLD_H });
    const tileset = map.addTilesetImage('tiles', 'tiles', TILE, TILE, 0, 0);
    const grass = map.createBlankLayer('grass', tileset, 0, 0).setDepth(0);
    const paths = map.createBlankLayer('paths', tileset, 0, 0).setDepth(0.1);
    for (let y = 0; y < WORLD_H; y++) {
      for (let x = 0; x < WORLD_W; x++) {
        grass.putTileAt(grassTileIndex(x, y), x, y);
        if (PATH_GRID[y][x]) paths.putTileAt(pathTileIndex(x, y), x, y);
      }
    }
  }

  buildDecor() {
    for (const d of buildDecor()) {
      const img = d.kind === 'tuft' ? this.add.image(d.x, d.y, 'tuft') : this.add.image(d.x, d.y, 'flowers', d.frame);
      img.setOrigin(0.5, 1).setDepth(0.3);
    }
  }

  buildObjects() {
    for (const ob of OBJECTS) {
      const type = OBJECT_TYPES[ob.type];
      const bx = ob.x * TILE;
      const by = ob.y * TILE;
      for (const part of type.parts) {
        const px = bx + (part.dx || 0);
        const py = by + (part.dy || 0);
        const s = part.anim ? this.add.sprite(px, py, part.key).play(part.anim) : this.add.image(px, py, part.key);
        s.setOrigin(0.5, 1).setDepth(type.flat ? 0.5 : by + (part.depth || 0));
        if (part.anim) s.anims.setProgress(Math.random());
        if (part.sway) this.sway(s, px);
        if (part.bob) this.bob(s, py);
      }
      for (const c of type.colliders) this.addWall(bx + c.x, by + c.y, c.w, c.h);
    }
  }

  // крона покачивается на 1–2 пикселя
  sway(sprite, baseX) {
    this.tweens.add({
      targets: sprite,
      x: { from: baseX - 0.7, to: baseX + 0.7 },
      duration: Phaser.Math.Between(1500, 2600),
      delay: Phaser.Math.Between(0, 1500),
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  bob(sprite, baseY) {
    this.tweens.add({ targets: sprite, y: baseY - 1.6, duration: 1500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  addWall(x, y, w, h) {
    const zone = this.add.zone(x + w / 2, y + h / 2, w, h);
    this.physics.add.existing(zone, true);
    this.walls.add(zone);
  }
}
