"""Портрет Рассказчицы: art-source/narrator/narrator_portrait_src.webp (маджента-фон, 3 кадра в ряд:
обычный, говорит, моргает) → public/assets/characters/narrator_portrait.png (3 равные ячейки).

    python3 tools/import_portrait.py

Кадры на исходнике касаются друг друга, поэтому граница ищется по минимуму непрозрачных
пикселей возле 1/3 и 2/3 ширины.
"""
import os, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
from cut_magenta import key

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'art-source', 'narrator', 'narrator_portrait_src.webp')
OUT = os.path.join(ROOT, 'public', 'assets', 'characters', 'narrator_portrait.png')
SIZE = 360  # сторона ячейки


def main():
    k = key(Image.open(SRC))
    a = np.asarray(k)[..., 3] > 0
    cols = a.sum(0)
    w = k.width
    cuts = [0]
    for t in (1 / 3, 2 / 3):
        lo, hi = int(w * t - w * 0.08), int(w * t + w * 0.08)
        cuts.append(lo + int(np.argmin(cols[lo:hi])))
    cuts.append(w)
    # общая ячейка шириной с самый широкий кусок; кадры 2–3 сдвигаются так, чтобы
    # их силуэт совпал с первым (иначе при «разговоре» портрет дрожит)
    cw = max(x1 - x0 for x0, x1 in zip(cuts, cuts[1:]))
    cells = [k.crop((x0, 0, x0 + cw, k.height)) for x0 in cuts[:-1]]
    ref = np.asarray(cells[0])[..., 3] > 0
    frames = [cells[0]]
    for c in cells[1:]:
        m = np.asarray(c)[..., 3] > 0
        best = max(((np.logical_and(ref, np.roll(np.roll(m, dy, 0), dx, 1)).sum(), dx, dy)
                    for dx in range(-16, 17, 2) for dy in range(-8, 9, 2)))
        frames.append(Image.fromarray(np.roll(np.roll(np.asarray(c), best[2], 0), best[1], 1)))
    box = frames[0].getchannel('A').getbbox()
    frames = [f.crop(box) for f in frames]
    # одинаковый масштаб для всех кадров (по самому высокому), низ обрезан краем ячейки
    h = max(f.height for f in frames)
    wmax = max(f.width for f in frames)
    s = SIZE / max(h, wmax)
    sheet = Image.new('RGBA', (SIZE * 3, SIZE), (0, 0, 0, 0))
    for i, f in enumerate(frames):
        f = f.resize((round(f.width * s), round(f.height * s)), Image.LANCZOS)
        sheet.alpha_composite(f, (i * SIZE + (SIZE - f.width) // 2, SIZE - f.height))
    sheet.save(OUT, optimize=True)
    print(OUT, sheet.size, 'cuts', cuts)


if __name__ == '__main__':
    main()
