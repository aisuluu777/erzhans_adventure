// Генератор временных пиксельных ассетов.
// Запуск: npm run assets  → пишет PNG в public/assets/
// Любой файл можно заменить своим (с теми же размерами кадров), код игры менять не нужно.
// Размеры кадров и ключи описаны в src/data/assets.js

import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'public', 'assets');
const PREVIEW = process.env.PREVIEW_DIR; // необязательно: куда сохранить увеличенные превью

// ───────────────────────── утилиты ─────────────────────────
const hex = (s) => {
  const n = parseInt(s.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255];
};
const rgba = (s, a) => [...hex(s).slice(0, 3), a];
const col = (c) => (typeof c === 'string' ? hex(c) : c);
const same = (a, b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3];

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class Img {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.d = new Uint8Array(w * h * 4);
  }
  set(x, y, c) {
    x = Math.floor(x);
    y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    c = col(c);
    const a = c[3];
    if (a === 0) return;
    const i = (y * this.w + x) * 4;
    const d = this.d;
    if (a === 255) {
      d[i] = c[0];
      d[i + 1] = c[1];
      d[i + 2] = c[2];
      d[i + 3] = 255;
      return;
    }
    const sa = a / 255;
    const da = d[i + 3] / 255;
    const oa = sa + da * (1 - sa);
    for (let k = 0; k < 3; k++) d[i + k] = (c[k] * sa + d[i + k] * da * (1 - sa)) / oa;
    d[i + 3] = oa * 255;
  }
  clear(x, y) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 4;
    this.d[i] = this.d[i + 1] = this.d[i + 2] = this.d[i + 3] = 0;
  }
  get(x, y) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return [0, 0, 0, 0];
    const i = (y * this.w + x) * 4;
    return [this.d[i], this.d[i + 1], this.d[i + 2], this.d[i + 3]];
  }
  rect(x, y, w, h, c) {
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) this.set(x + xx, y + yy, c);
  }
  ellipse(cx, cy, rx, ry, c) {
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) this.set(x, y, c);
      }
  }
  blit(src, dx, dy) {
    for (let y = 0; y < src.h; y++)
      for (let x = 0; x < src.w; x++) {
        const c = src.get(x, y);
        if (c[3] > 0) this.set(dx + x, dy + y, c);
      }
  }
  mirror() {
    const o = new Img(this.w, this.h);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) o.set(this.w - 1 - x, y, this.get(x, y));
    return o;
  }
  // обводка по внешнему контуру
  outline(c) {
    const add = [];
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        if (this.get(x, y)[3] > 0) continue;
        if (
          this.get(x - 1, y)[3] > 0 ||
          this.get(x + 1, y)[3] > 0 ||
          this.get(x, y - 1)[3] > 0 ||
          this.get(x, y + 1)[3] > 0
        )
          add.push([x, y]);
      }
    for (const [x, y] of add) this.set(x, y, c);
  }
  scaled(k) {
    const o = new Img(this.w * k, this.h * k);
    for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) o.set(x, y, this.get((x / k) | 0, (y / k) | 0));
    return o;
  }
}

// заливка объединения эллипсов [cx, cy, rx, ry] со сдвигом и «ростом»
function paintShape(img, shapes, color, { dx = 0, dy = 0, grow = 0 } = {}) {
  for (let y = 0; y < img.h; y++)
    for (let x = 0; x < img.w; x++) {
      for (const [cx, cy, rx, ry] of shapes) {
        const ex = (x + 0.5 - (cx + dx)) / Math.max(0.5, rx + grow);
        const ey = (y + 0.5 - (cy + dy)) / Math.max(0.5, ry + grow);
        if (ex * ex + ey * ey <= 1) {
          img.set(x, y, color);
          break;
        }
      }
    }
}

// ───────────────────────── PNG ─────────────────────────
const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function encodePng(img) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(img.w, 0);
  ihdr.writeUInt32BE(img.h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const raw = Buffer.alloc((img.w * 4 + 1) * img.h);
  for (let y = 0; y < img.h; y++) {
    raw[y * (img.w * 4 + 1)] = 0;
    Buffer.from(img.d.buffer, y * img.w * 4, img.w * 4).copy(raw, y * (img.w * 4 + 1) + 1);
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
const saved = [];
function save(rel, img) {
  const file = join(OUT, rel);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, encodePng(img));
  saved.push(rel);
  if (PREVIEW) {
    const pf = join(PREVIEW, rel.replace(/\//g, '_'));
    mkdirSync(PREVIEW, { recursive: true });
    const k = Math.max(1, Math.floor(480 / Math.max(img.w, img.h)));
    writeFileSync(pf, encodePng(img.scaled(Math.min(k, 8))));
  }
}
function sheet(frames, cols) {
  const fw = frames[0].w;
  const fh = frames[0].h;
  const rows = Math.ceil(frames.length / cols);
  const s = new Img(fw * cols, fh * rows);
  frames.forEach((f, i) => s.blit(f, (i % cols) * fw, Math.floor(i / cols) * fh));
  return s;
}

// ───────────────────────── тайлы ─────────────────────────
const GRASS = { base: '#5db83c', dark: '#49a02f', light: '#7ccc4e', deep: '#3f9028' };

function grassTile(seed) {
  const r = rng(seed);
  const t = new Img(16, 16);
  t.rect(0, 0, 16, 16, GRASS.base);
  for (let i = 0; i < 16; i++) {
    const x = (r() * 16) | 0;
    const y = (r() * 15) | 0;
    t.set(x, y, GRASS.dark);
    t.set(x, y + 1, GRASS.dark);
  }
  for (let i = 0; i < 12; i++) {
    const x = (r() * 15) | 0;
    const y = (r() * 16) | 0;
    t.set(x, y, GRASS.light);
    if (r() < 0.5) t.set(x + 1, y, GRASS.light);
  }
  for (let i = 0; i < 3; i++) t.set((r() * 16) | 0, (r() * 16) | 0, GRASS.deep);
  return t;
}

// маска соседей: N=1 E=2 S=4 W=8 (бит установлен, если сосед — тоже дорожка)
function pathTile(mask, seed) {
  const r = rng(seed * 101 + mask);
  const t = new Img(16, 16);
  const tones = ['#d9a68f', '#cf9b84', '#e3b49d', '#d4a08a'];
  const mortar = '#b97f70';
  for (let row = 0; row < 4; row++) {
    const off = row % 2 ? 4 : 0;
    for (let bx = -1; bx < 3; bx++) {
      const x0 = bx * 8 + off;
      const y0 = row * 4;
      t.rect(x0, y0, 8, 4, tones[(r() * tones.length) | 0]);
      t.rect(x0 + 7, y0, 1, 4, mortar);
      t.rect(x0, y0 + 3, 8, 1, mortar);
      t.set(x0 + 1, y0, '#efc7b2');
    }
  }
  const dark = '#8f5d52';
  const curb = '#ecc6b0';
  const n = mask & 1, e = mask & 2, s = mask & 4, w = mask & 8;
  if (!n) { t.rect(0, 0, 16, 1, dark); t.rect(0, 1, 16, 1, curb); }
  if (!s) { t.rect(0, 15, 16, 1, dark); t.rect(0, 14, 16, 1, '#b97f70'); }
  if (!w) { t.rect(0, 0, 1, 16, dark); t.rect(1, 0, 1, 16, curb); }
  if (!e) { t.rect(15, 0, 1, 16, dark); t.rect(14, 0, 1, 16, '#b97f70'); }
  if (!n && !w) t.clear(0, 0);
  if (!n && !e) t.clear(15, 0);
  if (!s && !w) t.clear(0, 15);
  if (!s && !e) t.clear(15, 15);
  return t;
}

function makeTileset() {
  // индексы: 0..3 трава, 4..19 дорожка (4 + маска)
  const tiles = [];
  for (let i = 0; i < 4; i++) tiles.push(grassTile(11 + i * 7));
  for (let m = 0; m < 16; m++) tiles.push(pathTile(m, 5));
  return sheet(tiles, 10);
}

// ───────────────────────── деревья и растения ─────────────────────────
const PAL_GREEN = { deep: '#245f2a', dark: '#2f7a30', mid: '#3f9a38', light: '#5cb844', hi: '#8ad95c', out: '#1b4422' };
const PAL_PINK = { deep: '#b6507e', dark: '#d46d9a', mid: '#ec8fb5', light: '#f9b7d1', hi: '#ffe0ec', out: '#7a2f55' };

function treeCrown(pal, seed) {
  const r = rng(seed);
  const g = new Img(40, 36);
  const shapes = [[20, 21, 13, 11], [11, 21, 9, 8], [29, 21, 9, 8], [20, 12, 11, 9], [12, 14, 8, 7], [28, 14, 8, 7], [20, 25, 14, 8]];
  paintShape(g, shapes, pal.deep);
  paintShape(g, shapes, pal.dark, { dx: -1, dy: -2, grow: -1 });
  paintShape(g, shapes, pal.mid, { dx: -2, dy: -4, grow: -3 });
  paintShape(g, shapes, pal.light, { dx: -3, dy: -6, grow: -6 });
  const dark = col(pal.dark), mid = col(pal.mid), light = col(pal.light);
  for (let k = 0; k < 90; k++) {
    const x = 2 + ((r() * 36) | 0);
    const y = 2 + ((r() * 30) | 0);
    const c = g.get(x, y);
    if (same(c, light)) { g.set(x, y, pal.hi); if (r() < 0.6) g.set(x + 1, y, pal.hi); }
    else if (same(c, mid)) { g.set(x, y, pal.light); g.set(x + 1, y, pal.light); }
    else if (same(c, dark)) { g.set(x, y, pal.mid); }
  }
  for (let k = 0; k < 24; k++) {
    const x = 4 + ((r() * 32) | 0);
    const y = 22 + ((r() * 11) | 0);
    if (g.get(x, y)[3] && !same(g.get(x, y), col(pal.deep))) g.set(x, y, pal.deep);
  }
  g.outline(pal.out);
  return g;
}

function treeTrunk() {
  const g = new Img(10, 18);
  g.rect(1, 0, 8, 18, '#7b4b2b');
  g.rect(1, 0, 2, 18, '#9a6439');
  g.rect(7, 0, 2, 18, '#5a3421');
  g.rect(0, 15, 10, 3, '#7b4b2b');
  g.rect(0, 15, 2, 3, '#9a6439');
  g.rect(8, 15, 2, 3, '#5a3421');
  g.set(4, 4, '#5a3421'); g.set(4, 5, '#5a3421'); g.set(5, 9, '#9a6439'); g.set(5, 10, '#9a6439');
  g.outline('#34201a');
  return g;
}

function pineCrown(seed) {
  const r = rng(seed);
  const W = 30, H = 46;
  const g = new Img(W, H);
  const cx = W / 2;
  const widths = [5.5, 8.2, 10.8, 13.2];
  for (let t = 3; t >= 0; t--) {
    const top = 1 + t * 10;
    const hgt = 14;
    for (let j = 0; j < hgt; j++) {
      const half = widths[t] * ((j + 1) / hgt) + (j % 3 === 2 ? -0.7 : 0.5);
      for (let x = Math.floor(cx - half); x < Math.ceil(cx + half); x++) {
        const rel = (x + 0.5 - cx) / half; // -1..1
        let c = '#2f8a3c';
        if (rel < -0.35) c = '#46a84b';
        else if (rel > 0.35) c = '#226a33';
        if (j >= hgt - 2) c = rel < -0.35 ? '#2c8239' : '#1b5a2b';
        g.set(x, top + j, c);
      }
    }
    for (let k = 0; k < 5; k++) {
      const j = (r() * (hgt - 3)) | 0;
      const half = widths[t] * ((j + 1) / hgt);
      const x = Math.floor(cx - half * (0.3 + r() * 0.6));
      g.set(x, top + j, '#72c765');
    }
  }
  g.outline('#143d22');
  return g;
}

function pineTrunk() {
  const g = new Img(6, 8);
  g.rect(1, 0, 4, 8, '#6e4327');
  g.rect(1, 0, 1, 8, '#8a5a35');
  g.rect(4, 0, 1, 8, '#4f2e1c');
  g.outline('#34201a');
  return g;
}

function bush(seed) {
  const r = rng(seed);
  const g = new Img(22, 16);
  const shapes = [[11, 9, 9, 5.5], [6, 9, 5, 4.5], [16, 9, 5, 4.5], [11, 6, 6, 4.5]];
  paintShape(g, shapes, PAL_GREEN.deep);
  paintShape(g, shapes, PAL_GREEN.dark, { dx: -1, dy: -1, grow: -1 });
  paintShape(g, shapes, PAL_GREEN.mid, { dx: -1, dy: -2, grow: -2.5 });
  paintShape(g, shapes, PAL_GREEN.light, { dx: -2, dy: -3, grow: -4 });
  for (let k = 0; k < 14; k++) {
    const x = 3 + ((r() * 16) | 0);
    const y = 2 + ((r() * 10) | 0);
    if (same(g.get(x, y), col(PAL_GREEN.mid))) g.set(x, y, PAL_GREEN.hi);
  }
  g.outline(PAL_GREEN.out);
  return g;
}

function flowersSheet() {
  const colors = [['#ff5a6e', '#ffb3bd'], ['#ffd84a', '#fff19a'], ['#ffffff', '#ffe1ec'], ['#7a8cff', '#c4ceff']];
  return sheet(
    colors.map(([a, b]) => {
      const g = new Img(10, 8);
      const spots = [[2, 3], [6, 2], [4, 5], [8, 5]];
      spots.forEach(([x, y], i) => {
        g.set(x, y + 1, '#2f8a3c');
        g.set(x, y + 2, '#2f8a3c');
        g.set(x, y, i % 2 ? b : a);
        g.set(x - 1, y, i % 2 ? a : b);
        g.set(x + 1, y, i % 2 ? a : b);
        g.set(x, y - 1, i % 2 ? a : b);
      });
      return g;
    }),
    4
  );
}

function tuft() {
  const g = new Img(8, 6);
  g.rect(1, 3, 1, 3, '#3f9028'); g.rect(3, 1, 1, 5, '#49a02f'); g.rect(5, 2, 1, 4, '#3f9028'); g.rect(6, 4, 1, 2, '#49a02f');
  g.set(3, 1, '#7ccc4e'); g.set(1, 3, '#7ccc4e'); g.set(5, 2, '#7ccc4e');
  return g;
}

// ───────────────────────── объекты парка ─────────────────────────
function bench() {
  const g = new Img(34, 18);
  g.ellipse(17, 16.5, 15, 1.6, rgba('#000000', 55));
  g.rect(3, 9, 2, 7, '#3d4558');
  g.rect(29, 9, 2, 7, '#3d4558');
  g.rect(3, 0, 2, 9, '#4b5468');
  g.rect(29, 0, 2, 9, '#4b5468');
  g.rect(1, 0, 32, 1, '#dbb27a');
  g.rect(1, 1, 32, 2, '#bd8e58');
  g.rect(1, 3, 32, 1, '#8f6840');
  g.rect(0, 5, 34, 1, '#e8c28a');
  g.rect(0, 6, 34, 2, '#c99a62');
  g.rect(0, 8, 34, 1, '#98704a');
  g.rect(0, 9, 34, 1, '#6d4d33');
  for (const x of [9, 17, 25]) { g.rect(x, 1, 1, 2, '#8f6840'); g.rect(x, 6, 1, 2, '#98704a'); }
  g.outline('#3b2a1c');
  return g;
}

function lamp() {
  const g = new Img(14, 40);
  g.rect(6, 10, 2, 22, '#3d4558');
  g.rect(6, 10, 1, 22, '#66708a');
  g.rect(4, 30, 6, 3, '#3d4558');
  g.rect(3, 33, 8, 3, '#4b5468');
  g.rect(3, 33, 8, 1, '#66708a');
  g.ellipse(7, 7, 4, 5.5, '#fff3b0');
  g.ellipse(6, 6, 2, 3, '#ffffff');
  g.rect(3, 2, 8, 1, '#3d4558');
  g.rect(4, 1, 6, 1, '#4b5468');
  g.rect(5, 0, 4, 1, '#4b5468');
  g.rect(3, 11, 8, 1, '#3d4558');
  g.rect(3, 3, 1, 8, '#4b5468'); g.rect(10, 3, 1, 8, '#4b5468');
  g.outline('#262c3a');
  return g;
}

function fountain(frame) {
  const g = new Img(48, 50);
  const stone = '#c9cdd6', stoneDark = '#8d93a3', stoneMid = '#aeb3c0';
  g.ellipse(24, 40, 23, 9.5, stoneDark);
  g.ellipse(24, 37, 23, 9.5, stone);
  g.ellipse(24, 37, 20, 7.5, stoneMid);
  g.ellipse(24, 38, 19, 6.5, '#4fb0e6');
  g.ellipse(24, 38, 15, 4.5, '#6fc7f2');
  const r = rng(frame ? 77 : 33);
  for (let k = 0; k < 14; k++) {
    const a = r() * Math.PI * 2, d = 0.3 + r() * 0.65;
    g.set(24 + Math.cos(a) * 17 * d, 38 + Math.sin(a) * 5.5 * d, '#c8efff');
  }
  g.rect(21, 17, 6, 20, stoneMid);
  g.rect(21, 17, 2, 20, stone);
  g.rect(25, 17, 2, 20, stoneDark);
  g.ellipse(24, 17, 10, 3.5, stone);
  g.ellipse(24, 17, 8, 2.5, '#6fc7f2');
  g.rect(22, 6, 4, 11, stoneMid);
  g.rect(22, 6, 1, 11, stone);
  g.ellipse(24, 6, 3, 3, stone);
  g.set(23, 5, '#ffffff');
  for (const dir of [-1, 1]) {
    for (let k = 0; k < 8; k++) {
      const t = (k + frame * 0.5) / 8;
      const x = 24 + dir * 11 * t;
      const y = 5 - 9 * t + 26 * t * t;
      if (y < 17) { g.set(x, y, '#d6f4ff'); g.set(x, y + 1, '#8fd8f7'); }
    }
  }
  g.outline('#4a5063');
  return g;
}

function pond(frame) {
  const W = 84, H = 60;
  const g = new Img(W, H);
  const shapes = [[42, 30, 34, 20], [26, 28, 20, 15], [60, 34, 20, 14], [44, 22, 18, 12]];
  paintShape(g, shapes, '#8c7752', { grow: 3 });
  paintShape(g, shapes, '#cdbb8e', { grow: 2 });
  paintShape(g, shapes, '#a89368', { grow: 1 });
  paintShape(g, shapes, '#3f9fd8');
  paintShape(g, shapes, '#56b3e6', { dy: 2, grow: -4 });
  paintShape(g, shapes, '#74c6f0', { dx: -2, dy: 1, grow: -10 });
  const r = rng(5);
  for (let k = 0; k < 22; k++) {
    const x = 12 + ((r() * 60) | 0), y = 14 + ((r() * 34) | 0);
    if (!same(g.get(x, y), col('#3f9fd8')) && !same(g.get(x, y), col('#56b3e6')) && !same(g.get(x, y), col('#74c6f0'))) continue;
    const shift = frame ? 3 : 0;
    g.set(x + shift, y, '#b9e8fb');
    g.set(x + shift + 1, y, '#b9e8fb');
  }
  const pads = [[30, 26], [52, 36], [40, 40]];
  for (const [x, y] of pads) {
    g.ellipse(x, y, 4.5, 2.5, '#3a9a46');
    g.ellipse(x - 1, y - 1, 3, 1.5, '#5cc060');
    g.set(x + 3, y, '#3f9fd8');
  }
  g.set(31, 24, '#ffffff'); g.set(30, 24, '#ffb3d0'); g.set(31, 23, '#ffb3d0'); g.set(32, 24, '#ffb3d0');
  for (const [x, y, w] of [[8, 38, 5], [70, 22, 4], [34, 52, 5], [62, 50, 4], [20, 14, 4]]) {
    g.ellipse(x, y, w, w * 0.6, '#8e939d');
    g.ellipse(x - 1, y - 1, w * 0.6, w * 0.35, '#b4b9c4');
  }
  return g;
}

function flowerbed(seed) {
  const r = rng(seed);
  const g = new Img(48, 16);
  g.rect(0, 8, 48, 8, '#7e4d2e');
  g.rect(0, 8, 48, 1, '#a8703f');
  g.rect(0, 12, 48, 1, '#5e3722');
  for (let x = 0; x < 48; x += 6) g.rect(x, 9, 1, 7, '#5e3722');
  g.rect(0, 5, 48, 4, '#4b2f1e');
  const cs = ['#ff5a6e', '#ffd84a', '#ff8fb8', '#ffffff', '#ff9a3c'];
  for (let x = 1; x < 47; x += 3) {
    const h = 1 + ((r() * 4) | 0);
    g.set(x, 4 - h + 3, '#2f8a3c');
    g.set(x, 5, '#2f8a3c');
    const c = cs[(r() * cs.length) | 0];
    g.rect(x - 0, 3 - h + 2, 2, 2, c);
  }
  g.outline('#34201a');
  return g;
}

function rock(seed) {
  const g = new Img(20, 16);
  const shapes = [[10, 9, 8, 5.5], [6, 9, 5, 4], [14, 10, 5, 4]];
  paintShape(g, shapes, '#666b78');
  paintShape(g, shapes, '#8e939d', { dx: -1, dy: -1, grow: -1 });
  paintShape(g, shapes, '#b4b9c4', { dx: -2, dy: -2.5, grow: -3 });
  g.set(11, 5, '#e1e4ea'); g.set(12, 5, '#e1e4ea'); g.set(7, 8, '#6f7482');
  g.outline('#3b4252');
  return g;
}

function sign() {
  const g = new Img(18, 26);
  g.rect(3, 9, 2, 15, '#7b4b2b');
  g.rect(13, 9, 2, 15, '#7b4b2b');
  g.rect(1, 1, 16, 11, '#6d4424');
  g.rect(2, 2, 14, 9, '#cf9a5c');
  g.rect(2, 2, 14, 1, '#e5b878');
  for (let i = 0; i < 3; i++) g.rect(4, 4 + i * 2, 8 + (i % 2) * 2, 1, '#6d4424');
  g.outline('#34201a');
  return g;
}

function balloons() {
  const g = new Img(22, 40);
  const bs = [[6, 8, '#ff5a6e', '#ffb3bd'], [15, 7, '#ffd84a', '#fff19a'], [10.5, 14, '#4fb0e6', '#b4e4fa']];
  for (const [x, y, c, h] of bs) {
    g.ellipse(x, y, 5, 6.2, c);
    g.rect(Math.floor(x) - 2, Math.floor(y) - 3, 2, 2, h);
    g.set(x - 1, y + 6, c); g.set(x, y + 6, c);
  }
  for (const [x, y] of bs) {
    const y0 = Math.floor(y) + 7;
    for (let i = 0; i <= 26 - y0; i++) {
      const t = i / (26 - y0 || 1);
      g.set(Math.round(x + (11 - x) * t), y0 + i, '#e8e8f0');
    }
  }
  g.rect(8, 30, 6, 8, '#8b5a35');
  g.rect(8, 30, 6, 1, '#b07a48');
  g.rect(8, 36, 6, 2, '#5e3722');
  g.outline('#2b2030');
  return g;
}

function gift(c1, c2) {
  const g = new Img(16, 16);
  g.rect(2, 6, 12, 9, c1);
  g.rect(2, 6, 12, 2, c2);
  g.rect(7, 6, 2, 9, '#ffd84a');
  g.rect(2, 9, 12, 2, '#ffd84a');
  g.rect(2, 13, 12, 2, rgba('#000000', 40));
  g.ellipse(6, 4.5, 2.5, 2, '#ffd84a'); g.ellipse(10, 4.5, 2.5, 2, '#ffd84a');
  g.rect(7, 4, 2, 2, '#e0a800');
  g.outline('#3a2216');
  return g;
}

// ───────────────────────── эффекты и интерфейс ─────────────────────────
function leaf(c1, c2) {
  const g = new Img(5, 4);
  g.rect(1, 1, 3, 2, c1); g.set(0, 2, c1); g.set(4, 1, c1); g.set(2, 1, c2); g.set(3, 1, c2);
  return g;
}

function confetti() {
  const cs = ['#ff5a6e', '#ffd84a', '#4fb0e6', '#7ddc5a', '#ff8fd0'];
  return sheet(cs.map((c) => { const g = new Img(3, 3); g.rect(0, 0, 3, 3, c); return g; }), 5);
}

function spark() {
  const g = new Img(7, 7);
  g.rect(3, 0, 1, 7, '#fff3a0'); g.rect(0, 3, 7, 1, '#fff3a0');
  g.rect(2, 2, 3, 3, '#ffffff');
  return g;
}

function keyE() {
  const g = new Img(14, 14);
  g.rect(1, 1, 12, 11, '#f7f1e3');
  g.rect(1, 11, 12, 2, '#b9ae92');
  g.rect(2, 2, 10, 1, '#ffffff');
  const glyph = ['XXXXX', 'X....', 'X....', 'XXXX.', 'X....', 'X....', 'XXXXX'];
  glyph.forEach((row, y) => [...row].forEach((ch, x) => ch === 'X' && g.set(4 + x, 3 + y, '#3a2e4a')));
  g.outline('#2b2030');
  return g;
}

// ───────────────────────── персонажи ─────────────────────────
// Кадр 24×32, ноги в строке 28. Лист: 6 колонок (idle×2, walk×4) × 4 строки (вниз, вверх, вправо, влево).
const BUILD = {
  big: { headTop: 3, headH: 8, torsoTop: 12, torsoH: 9, torsoW: 12, sideW: 8, legTop: 21, legH: 5, legW: 4, armW: 3, armH: 8 },
  small: { headTop: 8, headH: 8, torsoTop: 16, torsoH: 6, torsoW: 8, sideW: 6, legTop: 22, legH: 4, legW: 3, armW: 2, armH: 5 },
};

function drawCharacter(p, dir, step) {
  const B = BUILD[p.build];
  const g = new Img(24, 32);
  const cx = 12;
  const passing = step === 'w1' || step === 'w3';
  const oy = (passing ? -1 : 0) + (step === 'i1' ? 1 : 0);
  const hy = B.headTop + oy;
  const ty = B.torsoTop + oy;
  const th = B.torsoH;
  const big = p.build === 'big';
  const eyeC = '#2a1c24';

  const legPair = (offA, offB, liftA, liftB, w, xA, xB) => {
    const leg = (x, lift, shade) => {
      const l = lift ? 1 : 0;
      g.rect(x, B.legTop - l, w, B.legH, shade ? p.pantsShade : p.pants);
      g.rect(x, B.legTop + B.legH - l, w, 3, p.boots);
      g.rect(x, B.legTop + B.legH - l, w, 1, p.bootsLight);
      g.rect(x, B.legTop + B.legH + 2 - l, w, 1, '#2b1a14');
    };
    leg(xB, liftB, true);
    leg(xA, liftA, false);
  };

  const hatRows = () => {
    // праздничный колпак: основание на высоте hy-1
    const widths = [10, 8, 6, 4, 2];
    widths.forEach((w, i) => {
      const y = hy - 1 - i;
      const x = cx - w / 2 + (dir === 'right' ? 0 : 0);
      g.rect(x, y, w, 1, i % 2 ? p.hatStripe : p.hat);
    });
    g.rect(cx - 1, hy - 6, 2, 1, '#ffffff');
  };

  if (dir === 'down' || dir === 'up') {
    const lw = B.legW;
    legPair(0, 0, step === 'w0', step === 'w2', lw, cx - lw, cx);
    const tw = B.torsoW;
    const tx = cx - tw / 2;
    // руки
    const armY = ty + 1;
    const drawArm = (x, side) => {
      if (p.outfit === 'vest') {
        g.rect(x, armY, B.armW, B.armH, p.skin);
        g.rect(side < 0 ? x : x + B.armW - 1, armY, 1, B.armH, p.skinShade);
        g.rect(x, armY + 1, B.armW, 1, p.skinLight);
        g.rect(x, armY + 5, B.armW, 2, p.bracer);
        g.clear(side < 0 ? x : x + B.armW - 1, armY);
      } else {
        g.rect(x, armY, B.armW, B.armH - 2, p.top);
        g.rect(x, armY + B.armH - 2, B.armW, 2, p.skin);
        g.rect(side < 0 ? x : x + B.armW - 1, armY, 1, B.armH - 2, p.topShade);
      }
    };
    drawArm(tx - B.armW, -1);
    drawArm(tx + tw, 1);
    // торс
    if (p.outfit === 'vest') {
      if (dir === 'down') {
        g.rect(tx, ty, tw, th, p.skin);
        g.rect(tx + 2, ty + 3, tw - 4, 1, p.skinShade);
        g.rect(cx - 1, ty + 4, 2, 1, p.skinShade);
        g.rect(cx, ty + 6, 1, 1, p.skinShade);
        g.rect(tx, ty, 4, th - 1, p.vest);
        g.rect(tx + tw - 4, ty, 4, th - 1, p.vest);
        g.rect(tx + 3, ty, 1, th - 1, p.vestLight);
        g.rect(tx + tw - 4, ty, 1, th - 1, p.vestLight);
        g.rect(tx, ty + th - 2, 4, 1, p.belt); // низ жилета
        g.rect(tx + tw - 4, ty + th - 2, 4, 1, p.belt);
      } else {
        g.rect(tx, ty, tw, th - 1, p.vest);
        g.rect(cx - 1, ty, 2, th - 1, p.vestLight);
        g.rect(tx, ty, tw, 1, p.vestLight);
      }
    } else {
      g.rect(tx, ty, tw, th, p.top);
      g.rect(tx, ty + th - 2, tw, 2, p.topShade);
      if (dir === 'down') {
        g.rect(cx - 1, ty, 2, 1, p.skin);
        g.rect(tx + 1, ty + 1, 1, 2, p.topLight);
      }
    }
    g.rect(tx, ty + th - 1, tw, 1, p.belt);
    if (dir === 'down') g.rect(cx - 1, ty + th - 1, 2, 1, p.buckle);
    if (p.scarf) {
      g.rect(cx - 3, ty - 1, 6, 2, p.scarf);
      if (dir === 'down') g.rect(cx - 2, ty + 1, 2, 2, p.scarf);
      else g.rect(cx - 1, ty + 1, 2, 3, p.scarf);
    }
    // голова
    const hx = cx - 4;
    if (dir === 'down') {
      g.rect(hx, hy, 8, B.headH, p.skin);
      g.rect(hx, hy + B.headH - 1, 8, 1, p.skinShade);
      g.clear(hx, hy + B.headH - 1); g.clear(hx + 7, hy + B.headH - 1);
      g.set(hx, hy + B.headH - 1, p.skinShade);
      if (p.eyes === 'slim') {
        g.rect(hx + 1, hy + 4, 2, 1, eyeC); g.rect(hx + 5, hy + 4, 2, 1, eyeC);
        g.rect(hx + 1, hy + 3, 2, 1, p.hair); g.rect(hx + 5, hy + 3, 2, 1, p.hair);
      } else {
        g.rect(hx + 2, hy + 3, 1, 2, eyeC); g.rect(hx + 5, hy + 3, 1, 2, eyeC);
        g.set(hx + 1, hy + 5, p.blush); g.set(hx + 6, hy + 5, p.blush);
      }
      g.rect(cx - 1, hy + 6, 2, 1, '#b0605a');
      if (p.hairStyle === 'short' || p.hairStyle === 'hat') { g.set(hx - 1, hy + 3, p.skin); g.set(hx + 8, hy + 3, p.skin); }
    }
    // волосы
    if (p.hairStyle === 'hat') hatRows();
    const topRows = p.hairStyle !== 'hat';
    if (dir === 'down') {
      if (topRows) { g.rect(cx - 4, hy - 2, 8, 1, p.hair); g.rect(cx - 5, hy - 1, 10, 1, p.hair); g.rect(cx - 3, hy - 2, 3, 1, p.hairShade); }
      g.rect(cx - 4, hy, 8, 1, p.hair);
      if (p.hairStyle === 'long' || p.hairStyle === 'bob') {
        g.rect(cx - 4, hy + 1, 2, 1, p.hair); g.rect(cx + 2, hy + 1, 2, 1, p.hair);
        if (p.hairStyle === 'bob') g.rect(cx - 2, hy + 1, 4, 1, p.hair);
        g.rect(cx - 6, hy, 2, B.headH + p.hairLen, p.hair);
        g.rect(cx + 4, hy, 2, B.headH + p.hairLen, p.hair);
        g.rect(cx - 6, hy, 1, B.headH + p.hairLen, p.hairShade);
        g.rect(cx + 5, hy + 2, 1, B.headH + p.hairLen - 2, p.hairShade);
      } else {
        g.rect(cx - 4, hy + 1, 2, 1, p.hair); g.rect(cx + 2, hy + 1, 2, 1, p.hair); g.rect(cx - 1, hy + 1, 2, 1, p.hairShade);
        g.rect(cx - 5, hy, 1, 3, p.hair); g.rect(cx + 4, hy, 1, 3, p.hair);
      }
    } else {
      // вид со спины
      const longBack = p.hairStyle === 'long' || p.hairStyle === 'bob';
      const bodyH = B.headH + (longBack ? p.hairLen : -2);
      if (topRows) { g.rect(cx - 4, hy - 2, 8, 1, p.hair); g.rect(cx - 5, hy - 1, 10, 1, p.hair); }
      g.rect(cx - (longBack ? 6 : 5), hy, longBack ? 12 : 10, bodyH, p.hair);
      if (longBack) { g.clear(cx - 6, hy + bodyH - 1); g.clear(cx + 5, hy + bodyH - 1); }
      for (const dx of [-3, 0, 3]) g.rect(cx + dx, hy + 1, 1, bodyH - 2, p.hairShade);
      g.rect(cx - 2, hy - 1, 2, 2, p.hairLight);
      if (!longBack) { g.rect(cx - 3, hy + bodyH, 6, 1, p.skin); }
    }
  } else {
    // боковой вид (вправо)
    const sw = B.sideW;
    const sx = cx - sw / 2;
    const lw = B.legW;
    const f = step === 'w0' ? 2 : step === 'w2' ? -2 : 0;
    legPair(0, 0, false, false, lw, cx - lw / 2 + f, cx - lw / 2 - f);
    // торс
    if (p.outfit === 'vest') {
      g.rect(sx, ty, sw, th, p.vest);
      g.rect(sx, ty, sw, 1, p.vestLight);
      g.rect(sx + sw - 2, ty + 1, 2, th - 2, p.skin);
    } else {
      g.rect(sx, ty, sw, th, p.top);
      g.rect(sx, ty + th - 2, sw, 2, p.topShade);
    }
    g.rect(sx, ty + th - 1, sw, 1, p.belt);
    g.rect(sx + sw - 3, ty + th - 1, 2, 1, p.buckle);
    if (p.scarf) { g.rect(cx - 3, ty - 1, 6, 2, p.scarf); g.rect(cx - 5, ty, 2, 3, p.scarf); }
    // рука (ближняя)
    const ax = cx - B.armW / 2 - (step === 'w0' ? 2 : step === 'w2' ? -2 : 0);
    if (p.outfit === 'vest') {
      g.rect(ax, ty + 1, B.armW, B.armH, p.skin);
      g.rect(ax, ty + 1, B.armW, 1, p.skinLight);
      g.rect(ax, ty + 6, B.armW, 2, p.bracer);
      g.rect(ax, ty + 1 + B.armH - 1, B.armW, 1, p.skinShade);
    } else {
      g.rect(ax, ty + 1, B.armW, B.armH - 2, p.top);
      g.rect(ax, ty + 1 + B.armH - 2, B.armW, 2, p.skin);
    }
    // голова
    const hx = cx - 4;
    g.rect(hx, hy, 8, B.headH, p.skin);
    g.rect(hx, hy + B.headH - 1, 8, 1, p.skinShade);
    g.set(hx + 8, hy + 5, p.skin);
    if (p.eyes === 'slim') { g.rect(hx + 5, hy + 4, 2, 1, eyeC); g.rect(hx + 5, hy + 3, 2, 1, p.hair); }
    else { g.rect(hx + 5, hy + 3, 1, 2, eyeC); g.set(hx + 6, hy + 5, p.blush); }
    g.set(hx + 6, hy + 6, '#b0605a');
    if (p.hairStyle === 'hat') hatRows();
    if (p.hairStyle !== 'hat') { g.rect(hx, hy - 2, 8, 1, p.hair); g.rect(hx - 1, hy - 1, 10, 1, p.hair); }
    g.rect(hx + 3, hy, 5, 1, p.hair);
    g.rect(hx + 5, hy + 1, 3, 1, p.hair);
    const back = p.hairStyle === 'long' || p.hairStyle === 'bob';
    g.rect(hx - 2, hy, back ? 6 : 5, back ? B.headH + p.hairLen : 5, p.hair);
    g.rect(hx - 2, hy, 1, back ? B.headH + p.hairLen : 5, p.hairShade);
    if (back) g.clear(hx - 2, hy + B.headH + p.hairLen - 1);
    g.rect(hx + 2, hy + 1, 1, back ? 6 : 3, p.hairShade);
  }

  g.outline('#2b2030');
  const out = new Img(24, 32);
  out.ellipse(12, 28.6, 8, 2.2, rgba('#000000', 70));
  out.blit(g, 0, 0);
  return out;
}

function characterSheet(p) {
  const steps = ['i0', 'i1', 'w0', 'w1', 'w2', 'w3'];
  const frames = [];
  for (const dir of ['down', 'up', 'right']) for (const s of steps) frames.push(drawCharacter(p, dir, s));
  for (const s of steps) frames.push(drawCharacter(p, 'right', s).mirror());
  return sheet(frames, 6);
}

const HERO = {
  build: 'big', outfit: 'vest', eyes: 'slim', hairStyle: 'long', hairLen: 3,
  skin: '#e9b98c', skinShade: '#c98f66', skinLight: '#f4cfa8', blush: '#e9b98c',
  hair: '#1f1c2b', hairShade: '#34304a', hairLight: '#4a4668',
  vest: '#8a5530', vestLight: '#a97040', belt: '#5a3820', buckle: '#f2c94c', bracer: '#6b4226', scarf: '#d94b4b',
  top: '#8a5530', topShade: '#6b4226', topLight: '#a97040',
  pants: '#3d5a80', pantsShade: '#2f4666', boots: '#5a3a28', bootsLight: '#7a5238',
};
const NPCS = {
  npc_mila: {
    build: 'small', outfit: 'shirt', eyes: 'round', hairStyle: 'bob', hairLen: 2,
    skin: '#f6d0b0', skinShade: '#d9a98a', skinLight: '#fde3cc', blush: '#f19a9a',
    hair: '#f0b43c', hairShade: '#c98a22', hairLight: '#ffd36e',
    top: '#e0568a', topShade: '#b83a6c', topLight: '#f58cb3', belt: '#7a3a5a', buckle: '#ffd84a',
    pants: '#7a5ab0', pantsShade: '#5f4590', boots: '#4a3040', bootsLight: '#6a4a5c',
  },
  npc_timur: {
    build: 'small', outfit: 'shirt', eyes: 'round', hairStyle: 'short', hairLen: 0,
    skin: '#e0b088', skinShade: '#bf8a62', skinLight: '#efc7a2', blush: '#e0b088',
    hair: '#5a3220', hairShade: '#3f2216', hairLight: '#7a4a2e',
    top: '#3f7fd0', topShade: '#2f62a8', topLight: '#6aa3ee', belt: '#3a3a4a', buckle: '#c8c8d0',
    pants: '#6a6a74', pantsShade: '#52525c', boots: '#3a2a22', bootsLight: '#5a4034',
  },
  npc_zakhar: {
    build: 'small', outfit: 'shirt', eyes: 'round', hairStyle: 'hat', hairLen: 0,
    skin: '#f3c7a2', skinShade: '#d39d78', skinLight: '#fbdcc0', blush: '#ef8f8f',
    hair: '#d9743a', hairShade: '#b25a28', hairLight: '#f29a5c',
    top: '#58b86a', topShade: '#3f9450', topLight: '#8bd89a', belt: '#7a5a32', buckle: '#ffd84a',
    pants: '#c9a05a', pantsShade: '#a8823f', boots: '#5a3a28', bootsLight: '#7a5238',
    hat: '#ff6fa0', hatStripe: '#ffd84a',
  },
};

// ───────────────────────── сборка ─────────────────────────
save('tiles/tiles.png', makeTileset());

save('characters/hero.png', characterSheet(HERO));
for (const [key, p] of Object.entries(NPCS)) save(`characters/${key}.png`, characterSheet(p));

save('objects/tree_crown.png', treeCrown(PAL_GREEN, 1));
save('objects/tree_crown_b.png', treeCrown(PAL_GREEN, 9));
save('objects/tree_crown_pink.png', treeCrown(PAL_PINK, 4));
save('objects/tree_trunk.png', treeTrunk());
save('objects/pine_crown.png', pineCrown(3));
save('objects/pine_trunk.png', pineTrunk());
save('objects/bush.png', bush(2));
save('objects/bush_b.png', bush(8));
save('objects/bench.png', bench());
save('objects/lamp.png', lamp());
save('objects/fountain.png', sheet([fountain(0), fountain(1)], 2));
save('objects/pond.png', sheet([pond(0), pond(1)], 2));
save('objects/flowerbed.png', flowerbed(6));
save('objects/flowerbed_b.png', flowerbed(12));
save('objects/rock.png', rock(1));
save('objects/sign.png', sign());
save('objects/balloons.png', balloons());
save('objects/gift_red.png', gift('#e0505a', '#f27a82'));
save('objects/gift_blue.png', gift('#4f8fe0', '#7fb0f2'));
save('objects/flowers.png', flowersSheet());
save('objects/tuft.png', tuft());

save('fx/leaf_green.png', leaf('#5cb844', '#8ad95c'));
save('fx/leaf_orange.png', leaf('#e08a3c', '#f2b05c'));
save('fx/confetti.png', confetti());
save('fx/spark.png', spark());
save('fx/key_e.png', keyE());

console.log(`Готово: ${saved.length} файлов → ${OUT}`);
