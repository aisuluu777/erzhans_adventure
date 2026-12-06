// Общие константы игры. Все локации — вид сбоку; координаты мира — в пикселях канваса 1920×1080.
export const VIEW_W = 1920;
export const VIEW_H = 1080;

export const HERO_SPRITE = 'erzhan'; // лист главного героя (public/assets/characters)
export const CHAR_HEIGHT = 400; // рост персонажа у переднего края проходимой полосы, px
export const NPC_SCALE = 0.9; // все остальные ниже героя — именинник самый высокий (свой scale у NPC — в locations.js)
export const DEPTH_SCALE = 0.84; // у дальнего края полосы персонажи меньше (перспектива)

export const PLAYER_SPEED = 430; // px/с по горизонтали
export const PLAYER_DEPTH_SPEED = 0.55; // доля скорости при движении «в глубину» (вверх/вниз)
export const PLAYER_SMOOTH = 14; // чем больше, тем резче разгон/остановка

export const INTERACT_DISTANCE = 190; // на каком расстоянии появляется подсказка «E»
export const TYPE_SPEED = 52; // символов в секунду в диалоге

export const IDLE_COMMENT_MS = 35000; // через сколько бездействия Рассказчица что-нибудь скажет

export const DEBUG = new URLSearchParams(location.search).has('debug');
