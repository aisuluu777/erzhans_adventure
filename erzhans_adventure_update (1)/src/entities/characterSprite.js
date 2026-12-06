import { CHAR_HEIGHT, DEPTH_SCALE } from '../config.js';
import { CHAR_META } from '../data/characters.js';

// Масштаб персонажа: CHAR_HEIGHT у переднего края полосы, меньше — у дальнего (перспектива).
export function depthScale(y, walk) {
  const t = Math.min(1, Math.max(0, (y - walk.top) / (walk.bottom - walk.top)));
  return DEPTH_SCALE + (1 - DEPTH_SCALE) * t;
}

// Точка опоры — под ногами; возвращает базовый масштаб (без перспективы).
// Под ногами — мягкая тень: без неё персонаж на нарисованном фоне кажется висящим в воздухе.
export function setupCharacter(sprite, key) {
  const m = CHAR_META[key];
  sprite.setOrigin(0.5, 1 - m.feetPad / m.frameHeight);
  sprite.shadow = sprite.scene.add.ellipse(sprite.x, sprite.y, SHADOW_W, SHADOW_H, 0x1a1020, 0.32);
  sprite.once('destroy', () => sprite.shadow.destroy());
  return CHAR_HEIGHT / m.figure;
}

const SHADOW_W = 150;
const SHADOW_H = 30;

// groundY — где земля под персонажем (при подпрыгивании тень остаётся на месте)
export function applyDepth(sprite, walk) {
  const k = depthScale(sprite.y, walk);
  sprite.setScale(sprite.baseScale * k);
  sprite.setDepth(sprite.y);
  const gy = sprite.groundY ?? sprite.y;
  sprite.shadow.setPosition(sprite.x, gy - 4).setScale(k).setDepth(gy - 1).setVisible(sprite.visible);
}

// видимая высота фигуры (без шариков над головой и т.п.)
export function figureHeight(sprite) {
  return CHAR_META[sprite.texture.key].figure * sprite.scaleY;
}

export function faceFrom(dx, dy) {
  return Math.abs(dx) > Math.abs(dy) * 0.6 ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
}
