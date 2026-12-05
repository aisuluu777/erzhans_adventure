import { CHAR_HEIGHT } from '../config.js';
import { CHAR_META } from '../data/characters.js';

// Общая настройка спрайта персонажа: масштаб до CHAR_HEIGHT (игровых пикселей) и точка опоры «под ногами».
// Листы рисуются в высоком разрешении, поэтому реальный размер на экране = масштаб × RENDER_ZOOM.
export function setupCharacter(sprite, key) {
  const m = CHAR_META[key];
  const scale = CHAR_HEIGHT / m.figure;
  sprite.setScale(scale);
  sprite.setOrigin(0.5, 1 - m.feetPad / m.frameHeight);
  return { meta: m, scale };
}

// Тело-«ноги» движущегося персонажа: размеры w×h заданы в игровых пикселях.
export function setFeetBody(sprite, key, w, h) {
  const { meta, scale } = setupCharacter(sprite, key);
  sprite.body.setSize(w / scale, h / scale);
  sprite.body.setOffset((meta.frameWidth - w / scale) / 2, meta.frameHeight - meta.feetPad - h / scale);
}
