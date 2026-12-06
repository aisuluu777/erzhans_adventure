"""Торт на празднике: убирает нарисованные огоньки свечей с фона (в игре горят «живые», их задувают),
делает крупный план торта для окна желания и пишет координаты свечей в GAME/src/data/cake.json.

Вызывается из tools/import_locations.py; отдельно:  python3 tools/cake.py
"""
import json, os
import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'art-source', 'locations')
GAME = os.path.join(ROOT, 'erzhans_adventure_update (1)')
SRC_H = 1344  # высота исходников праздника
H = 1080  # высота мира в игре

# Свечи в координатах исходника party_ground_src (3168×1344): x, верх свечи (где фитиль), высота пламени,
# 'sky' — пламя на фоне неба (стирается в пурпур и вырезается), иначе — на торте (закрашивается соседями)
CANDLES = [
    # верхний ярус — 5 высоких свечей
    (1557, 709, 12, 'sky'), (1573, 709, 12, 'sky'), (1587, 709, 18, 'sky'), (1603, 709, 12, 'sky'), (1617, 709, 12, 'sky'),
    # нижний ярус — 7 маленьких
    (1533, 766, 12, 'sky'), (1555, 766, 12, 'cake'), (1571, 766, 12, 'cake'), (1586, 766, 12, 'cake'),
    (1602, 766, 12, 'cake'), (1621, 766, 12, 'cake'), (1643, 766, 12, 'sky'),
]
HALF_W = 6
CLOSEUP = (1484, 668, 1696, 818)  # кадр крупного плана в координатах исходника
CLOSEUP_SCALE = 4
WICK = (58, 34, 30)
CAKE_SIDE = (150, 60, 52)


def erase_flames(im):
    """RGB-исходник фона с огоньками → без огоньков (фитили остаются)."""
    a = np.asarray(im.convert('RGB')).astype(np.int16)
    for x, top, h, bg in CANDLES:
        if bg == 'sky':
            a[top - h - 3:top, x - HALF_W:x + HALF_W + 1] = (255, 0, 255)
            continue
        # на торте: огонёк и его ореол (жёлтое) перекрашиваем в цвет коржа, остальное не трогаем;
        # сверху — не выше 13 px над свечой, чтобы не задеть подтёки глазури
        reg = a[top - 13:top, x - HALF_W - 3:x + HALF_W + 4]
        R, G, B = reg[..., 0], reg[..., 1], reg[..., 2]
        glow = (R > 160) & (G > 95) & (R - B > 60)
        base = np.median(reg[~glow], axis=0) if (~glow).any() else np.array(CAKE_SIDE)
        reg[glow] = base
    out = Image.fromarray(a.clip(0, 255).astype(np.uint8))
    d = ImageDraw.Draw(out)
    for x, top, h, bg in CANDLES:
        d.rectangle((x - 1, top - 4, x, top - 1), fill=WICK)
    return out


def flames_json():
    k = H / SRC_H
    cx0, cy0, cx1, cy1 = CLOSEUP
    return {
        'world': [{'x': round(x * k), 'y': round(top * k) - 2, 'h': round(h * k, 1)} for x, top, h, _ in CANDLES],
        'closeup': [
            {
                'left': round((x + 0.5 - cx0) / (cx1 - cx0) * 100, 2),
                'top': round((top - 3 - cy0) / (cy1 - cy0) * 100, 2),
                'h': round(h / (cy1 - cy0) * 100, 2),
            }
            for x, top, h, _ in CANDLES
        ],
    }


def build_closeup(ground_rgba, sky_rgb):
    """Крупный план торта: небо + фон праздника без огоньков, увеличенный для окна желания."""
    box = CLOSEUP
    sky = sky_rgb.crop(box).convert('RGBA')
    sky.alpha_composite(ground_rgba.crop(box))
    w, h = sky.size
    big = sky.resize((w * CLOSEUP_SCALE, h * CLOSEUP_SCALE), Image.LANCZOS).convert('RGB')
    out = os.path.join(GAME, 'public', 'assets', 'ui', 'cake_closeup.webp')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    big.save(out, quality=90, method=6)
    js = os.path.join(GAME, 'src', 'data', 'cake.json')
    with open(js, 'w', encoding='utf-8') as f:
        json.dump(flames_json(), f, indent=2)
        f.write('\n')
    print('cake_closeup.webp', big.size, '+ cake.json')


if __name__ == '__main__':
    import glob, sys
    sys.path.insert(0, os.path.dirname(__file__))
    from cut_magenta import key
    g = Image.open(glob.glob(os.path.join(SRC, 'party_ground_src.*'))[0])
    s = Image.open(glob.glob(os.path.join(SRC, 'party_sky_src.*'))[0]).convert('RGB')
    build_closeup(key(erase_flames(g)), s)
