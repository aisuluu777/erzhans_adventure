// Карта парка. Всё задаётся данными: дорожки, объекты, границы.
// Координаты объектов — в тайлах (1 тайл = 16 px), точка — «ноги» объекта (низ по центру).
import { TILE } from '../config.js';
import { OBJECT_TYPES } from './objects.js';

export const WORLD_W = 44; // в тайлах
export const WORLD_H = 32;
export const WORLD_PX_W = WORLD_W * TILE;
export const WORLD_PX_H = WORLD_H * TILE;

export const PLAYER_START = { x: 21.5, y: 29 };

// Границы, за которые герой не заходит (тело героя, в пикселях)
export const WALK_BOUNDS = { left: 20, top: 44, right: WORLD_PX_W - 20, bottom: WORLD_PX_H - 14 };

// ───── дорожки ─────
function buildPathGrid() {
  const g = Array.from({ length: WORLD_H }, () => Array(WORLD_W).fill(0));
  const fill = (x0, y0, x1, y1) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = 1;
  };
  fill(20, 3, 23, 31); // главная аллея
  fill(4, 14, 39, 17); // поперечная аллея
  fill(17, 11, 26, 20); // площадь с фонтаном
  fill(17, 3, 26, 5); // северная площадка
  fill(6, 9, 7, 13); // тропинка к пруду
  fill(34, 18, 35, 24); // тропинка к подаркам
  // скруглённые углы площадей
  for (const [x, y] of [[17, 11], [26, 11], [17, 20], [26, 20], [17, 3], [26, 3], [17, 5], [26, 5]]) g[y][x] = 0;
  return g;
}
export const PATH_GRID = buildPathGrid();

const isPath = (x, y) => (x < 0 || y < 0 || x >= WORLD_W || y >= WORLD_H ? true : PATH_GRID[y][x] === 1);

// индекс тайла в tiles.png: 0..3 трава, 4 + маска(N=1,E=2,S=4,W=8) дорожка
export function pathTileIndex(x, y) {
  const mask = (isPath(x, y - 1) ? 1 : 0) | (isPath(x + 1, y) ? 2 : 0) | (isPath(x, y + 1) ? 4 : 0) | (isPath(x - 1, y) ? 8 : 0);
  return 4 + mask;
}
export const isPathTile = (x, y) => x >= 0 && y >= 0 && x < WORLD_W && y < WORLD_H && PATH_GRID[y][x] === 1;

export function grassTileIndex(x, y) {
  return ((x * 7 + y * 13 + ((x * y) % 5)) >>> 0) % 4;
}

// ───── объекты ─────
const o = (type, x, y) => ({ type, x, y });

const HAND_PLACED = [
  // центр парка
  o('fountain', 22, 17),
  o('lamp', 17.5, 12.6), o('lamp', 26.5, 12.6), o('lamp', 17.5, 19.6), o('lamp', 26.5, 19.6),
  // входные фонари
  o('lamp', 19, 30.6), o('lamp', 25, 30.6),
  // скамейки
  o('bench', 10, 13.9), o('bench', 33, 13.9), o('bench', 12, 19.7), o('bench', 30, 19.7),
  o('bench', 14.4, 5.7), o('bench', 29.6, 5.7),
  // клумбы
  o('flowerbed', 14.5, 23.5), o('flowerbed_b', 29.5, 23.5), o('flowerbed', 31, 9.6),
  // пруд
  o('pond', 7, 8),
  // северо-запад
  o('tree', 13, 7.5), o('tree_pink', 3.6, 10.8), o('pine', 15.2, 4.2), o('bush', 11.5, 11.8), o('rock', 11.6, 6.6),
  // северо-восток
  o('tree_b', 33, 8), o('pine', 29, 4.4), o('tree_pink', 37.4, 11.4), o('bush', 27.8, 11.2), o('rock', 37.6, 6.6), o('bush_b', 35.5, 11.8),
  // юго-запад
  o('tree', 7, 23.6), o('tree_b', 12.6, 27.6), o('pine', 4.6, 21), o('pine', 16, 28.4), o('bush', 9.3, 21), o('rock', 5.2, 26.6), o('bush_b', 8.6, 28.6),
  // юго-восток
  o('tree', 38, 22), o('tree_pink', 30.4, 27.6), o('pine', 41, 26), o('pine', 27, 26.4), o('bush_b', 32.2, 21.8), o('bush', 38.6, 29),
  // подарки и шарики
  o('gift_red', 34.3, 25.5), o('gift_blue', 35.7, 25.6), o('balloons', 35, 27.4),
  o('balloons', 18.6, 4.9), o('balloons', 25.4, 4.9),
  // указатель у входа
  o('sign', 25.2, 27.2),
];

// ───── лесная кромка по краям карты ─────
function borderTrees() {
  const list = [];
  let s = 12345;
  const rand = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let x = 1; x < WORLD_W; x += 2) list.push(o(rand() < 0.25 ? 'tree_b' : 'pine', x + rand() * 0.5, 2.1 + rand() * 0.25));
  for (let y = 4.5; y < WORLD_H - 1; y += 2.2) {
    list.push(o('pine', 0.9 + rand() * 0.4, y + rand() * 0.4));
    list.push(o(rand() < 0.3 ? 'tree' : 'pine', WORLD_W - 1.1 - rand() * 0.4, y + 1 + rand() * 0.4));
  }
  for (let x = 1.5; x < WORLD_W - 1; x += 2) {
    if (x > 17.5 && x < 26.5) continue; // вход в парк
    list.push(o(rand() < 0.25 ? 'tree_b' : 'pine', x + rand() * 0.5, 31.6 + rand() * 0.2));
  }
  return list;
}

export const OBJECTS = [...HAND_PLACED, ...borderTrees()];

// ───── мелкий декор (цветы, трава) — без столкновений ─────
export function buildDecor() {
  const blockers = [];
  for (const ob of OBJECTS) {
    for (const c of OBJECT_TYPES[ob.type].colliders) {
      blockers.push({ x: ob.x * TILE + c.x - 10, y: ob.y * TILE + c.y - 10, w: c.w + 20, h: c.h + 24 });
    }
  }
  let s = 777;
  const rand = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const decor = [];
  let tries = 0;
  while (decor.length < 110 && tries++ < 3000) {
    const x = 30 + rand() * (WORLD_PX_W - 60);
    const y = 50 + rand() * (WORLD_PX_H - 80);
    if (isPathTile(Math.floor(x / TILE), Math.floor(y / TILE))) continue;
    if (isPathTile(Math.floor((x - 5) / TILE), Math.floor(y / TILE)) || isPathTile(Math.floor((x + 5) / TILE), Math.floor(y / TILE))) continue;
    if (blockers.some((b) => x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h)) continue;
    decor.push({ kind: rand() < 0.45 ? 'tuft' : 'flowers', frame: Math.floor(rand() * 4), x: Math.round(x), y: Math.round(y) });
  }
  return decor;
}
