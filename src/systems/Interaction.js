import { INTERACT_DISTANCE } from '../config.js';

// Ищет ближайшего NPC рядом с героем, показывает подсказку и значок «E» над его головой.
// Одновременно подсвечивается только один NPC — ближайший.
export default class Interaction {
  constructor(scene, overlay, player, npcs) {
    this.overlay = overlay;
    this.player = player;
    this.npcs = npcs;
    this.target = null;
    this.icon = scene.add.image(0, 0, 'key_e').setDepth(9500).setVisible(false);
  }

  update(time, enabled) {
    let best = null;
    let bestDist = INTERACT_DISTANCE;
    if (enabled) {
      for (const npc of this.npcs) {
        const d = Math.hypot(npc.x - this.player.x, npc.y - this.player.y);
        if (d < bestDist) {
          best = npc;
          bestDist = d;
        }
      }
    }
    this.target = best;
    this.overlay.showHint(!!best);
    this.icon.setVisible(!!best);
    if (best) this.icon.setPosition(best.x, best.baseY - 42 + Math.round(Math.sin(time / 160) * 1.5));
  }
}
