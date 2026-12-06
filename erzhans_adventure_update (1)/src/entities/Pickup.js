import Phaser from 'phaser';
import { ITEMS } from '../content/items.js';

// Предмет на земле: картинка покачивается, под ней светится пятно, иногда вспыхивает искра.
export default class Pickup extends Phaser.GameObjects.Container {
  constructor(scene, id, x, y, height = 90) {
    super(scene, x, y);
    scene.add.existing(this);
    this.id = id;
    this.item = ITEMS[id];
    const glow = scene.add.ellipse(0, 0, height * 1.3, height * 0.32, 0xfff2a8, 0.35);
    this.img = scene.add.image(0, -8, `item_${this.item.icon}`).setOrigin(0.5, 1);
    this.img.setScale(height / this.img.height);
    this.add([glow, this.img]);
    this.setDepth(y - 1);
    scene.tweens.add({ targets: this.img, y: -22, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    scene.tweens.add({ targets: glow, alpha: 0.15, duration: 900, yoyo: true, repeat: -1 });
    this.sparkle = scene.time.addEvent({
      delay: Phaser.Math.Between(1400, 2400),
      loop: true,
      callback: () => scene.sparkle?.(x + Phaser.Math.Between(-30, 30), y - Phaser.Math.Between(30, height)),
    });
  }

  get headY() {
    return this.y - this.img.displayHeight - 30;
  }

  collect(onDone) {
    this.sparkle.remove();
    this.scene.tweens.killTweensOf(this.img);
    this.scene.tweens.add({
      targets: this,
      y: this.y - 120,
      alpha: 0,
      duration: 420,
      ease: 'Quad.easeOut',
      onComplete: () => {
        this.destroy();
        onDone?.();
      },
    });
  }
}
