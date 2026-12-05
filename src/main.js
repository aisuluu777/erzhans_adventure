import Phaser from 'phaser';
import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/press-start-2p/cyrillic-400.css';
import './styles.css';

import { VIEW_W, VIEW_H, RENDER_ZOOM, DEBUG } from './config.js';
import Overlay from './ui/Overlay.js';
import BootScene from './scenes/BootScene.js';
import GameScene from './scenes/GameScene.js';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: VIEW_W * RENDER_ZOOM,
  height: VIEW_H * RENDER_ZOOM,
  backgroundColor: '#3f9028',
  pixelArt: true, // мир без сглаживания; у листов персонажей фильтр включается отдельно (BootScene)
  roundPixels: true,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  physics: { default: 'arcade', arcade: { debug: DEBUG } },
  scene: [BootScene, GameScene],
  callbacks: {
    preBoot: (g) => g.registry.set('overlay', new Overlay()),
  },
});

if (DEBUG) window.game = game; // для отладки: ?debug в адресе
