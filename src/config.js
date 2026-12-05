// Общие константы игры.
export const TILE = 16;
export const VIEW_W = 480; // размер видимого мира в «игровых» пикселях (1 тайл = 16)
export const VIEW_H = 270;
// Канвас рисуется в ZOOM раз крупнее: пиксельный мир остаётся чётким (камера ×ZOOM),
// а детализированные персонажи рисуются в высоком разрешении, без потери деталей.
export const RENDER_ZOOM = 4;

export const HERO_SPRITE = 'erzhan'; // лист главного героя из data/assets.js
export const CHAR_HEIGHT = 34; // высота фигуры персонажа в игровых пикселях (≈ 2 тайла)

export const PLAYER_SPEED = 76; // пикселей в секунду
export const PLAYER_SMOOTH = 16; // чем больше, тем резче разгон/остановка

export const INTERACT_DISTANCE = 26; // на каком расстоянии появляется подсказка «Нажмите E»
export const TYPE_SPEED = 48; // символов в секунду в диалоге

export const DEBUG = new URLSearchParams(location.search).has('debug');
