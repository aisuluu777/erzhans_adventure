import Phaser from 'phaser';

// Лёгкая «жизнь» мира: падающие листья и конфетти при начале разговора.
export default class Ambient {
  constructor(scene) {
    this.scene = scene;

    scene.time.addEvent({ delay: 650, loop: true, callback: () => this.spawnLeaf() });

    this.confetti = scene.add.particles(0, 0, 'confetti', {
      frame: [0, 1, 2, 3, 4],
      lifespan: 900,
      speed: { min: 40, max: 120 },
      angle: { min: 215, max: 325 },
      gravityY: 240,
      scale: { start: 1.3, end: 0.7 },
      alpha: { start: 1, end: 0 },
      emitting: false,
    });
    this.confetti.setDepth(9400);
  }

  // листик появляется в пределах экрана, плавно проявляется, дрейфует и исчезает
  spawnLeaf() {
    const cam = this.scene.cameras.main;
    const view = cam.worldView; // видимая часть мира (канвас крупнее из-за zoom камеры)
    const x = view.x + Phaser.Math.Between(0, view.width);
    const y = view.y + Phaser.Math.Between(0, view.height * 0.7);
    const leaf = this.scene.add.image(x, y, Math.random() < 0.7 ? 'leaf_green' : 'leaf_orange').setDepth(9000).setAlpha(0);
    const life = Phaser.Math.Between(4200, 6500);
    this.scene.tweens.add({
      targets: leaf,
      x: x + Phaser.Math.Between(30, 80),
      y: y + Phaser.Math.Between(30, 70),
      angle: Phaser.Math.Between(-90, 90),
      duration: life,
      ease: 'Sine.easeInOut',
      onComplete: () => leaf.destroy(),
    });
    this.scene.tweens.add({ targets: leaf, alpha: 0.95, duration: 600, yoyo: true, hold: life - 1200 });
  }

  // всплеск конфетти и искра над NPC
  burst(x, y) {
    this.confetti.explode(18, x, y);
    const spark = this.scene.add.image(x, y, 'spark').setDepth(9400);
    this.scene.tweens.add({
      targets: spark,
      scale: { from: 0.4, to: 2 },
      alpha: { from: 1, to: 0 },
      duration: 420,
      onComplete: () => spark.destroy(),
    });
  }
}
