import { CHAR_HEIGHT, DEPTH_SCALE } from '../config.js';
import { CHAR_META } from '../data/characters.js';

// Масштаб персонажа: CHAR_HEIGHT у переднего края полосы, меньше — у дальнего (перспектива).
export function depthScale(y, walk) {
  const t = Math.min(1, Math.max(0, (y - walk.top) / (walk.bottom - walk.top)));
  return DEPTH_SCALE + (1 - DEPTH_SCALE) * t;
}

// Точка опоры — под ногами; возвращает базовый масштаб (без перспективы).
export function setupCharacter(sprite, key) {
  const m = CHAR_META[key];
  sprite.setOrigin(0.5, 1 - m.feetPad / m.frameHeight);
  return CHAR_HEIGHT / m.figure;
}

export function applyDepth(sprite, walk) {
  sprite.setScale(sprite.baseScale * depthScale(sprite.y, walk));
  sprite.setDepth(sprite.y);
}

// видимая высота фигуры (без шариков над головой и т.п.)
export function figureHeight(sprite) {
  return CHAR_META[sprite.texture.key].figure * sprite.scaleY;
}

export function faceFrom(dx, dy) {
  return Math.abs(dx) > Math.abs(dy) * 0.6 ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
}
