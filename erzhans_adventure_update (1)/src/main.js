import Phaser from 'phaser';
import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/press-start-2p/cyrillic-400.css';
import './styles.css';

import { VIEW_W, VIEW_H, DEBUG } from './config.js';
import Overlay from './ui/Overlay.js';
import Audio from './systems/Audio.js';
import state from './systems/GameState.js';
import BootScene from './scenes/BootScene.js';
import LocationScene from './scenes/LocationScene.js';

const audio = new Audio();
const overlay = new Overlay(audio);
overlay.onReset = () => {
  state.clear();
  location.reload();
};

// шрифт нужен до первого текста на канвасе (подписи выходов, реплики над головой)
document.fonts.load('24px "Press Start 2P"', 'Эржан').finally(() => {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: VIEW_W,
    height: VIEW_H,
    backgroundColor: '#120e22',
    antialias: true, // фоны-заглушки переключаются на NEAREST в LocationScene
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: [BootScene, LocationScene],
    callbacks: {
      preBoot: (g) => {
        g.registry.set('overlay', overlay);
        g.registry.set('audio', audio);
      },
    },
  });
  if (DEBUG) {
    window.game = game; // для отладки: ?debug в адресе
    window.state = state;
  }
});
