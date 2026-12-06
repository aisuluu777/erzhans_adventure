"""Вырезает спрайты с фона-мадженты (#FF00FF) и находит кадры по сетке.

    python3 tools/cut_magenta.py <src> [--scan]

Функции key() и grid() используются в tools/import_sheets.py.
"""
import sys
import numpy as np
from PIL import Image, ImageFilter


def key(img):
    """RGBA без маджента-фона и без розовой каймы."""
    a = np.asarray(img.convert('RGB')).astype(float)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    # «маджентовость»: насколько красный и синий выше зелёного при близких R и B
    d = np.minimum(r, b) - g - np.abs(r - b) * 0.5
    bg = d > 55
    near = np.asarray(Image.fromarray((bg * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5))) > 0
    # розовый оттенок убираем везде, где R и B заметно выше G при близких R и B
    pinkish = (np.abs(r - b) < 70) & (np.minimum(r, b) - g > 18)
    spill = np.clip(np.minimum(r, b) - g, 0, None) * (near | pinkish)
    r2, b2 = r - spill, b - spill
    alpha = np.where(bg, 0, 255).astype(np.uint8)
    alpha[(near & (d > 25)) | (d > 40)] = 0   # кайма по краю и отдельные розовые пиксели
    out = np.dstack([np.clip(r2, 0, 255), g, np.clip(b2, 0, 255), alpha]).astype(np.uint8)
    return Image.fromarray(out, 'RGBA')


def _runs(mask, min_len, min_gap):
    runs, start, gap = [], None, 0
    for i, v in enumerate(mask):
        if v:
            if start is None:
                start = i
            gap = 0
            end = i + 1
        elif start is not None:
            gap += 1
            if gap >= min_gap:
                if end - start >= min_len:
                    runs.append((start, end))
                start = None
    if start is not None and end - start >= min_len:
        runs.append((start, end))
    return runs


def grid(rgba, min_px=3, min_len=20, min_gap=6):
    """Список строк; строка — список bbox кадров (x0, y0, x1, y1)."""
    A = np.asarray(rgba)[..., 3] > 0
    rows = _runs(A.sum(1) >= min_px, min_len, min_gap)
    out = []
    for y0, y1 in rows:
        cols = _runs(A[y0:y1].sum(0) >= min_px, min_len, min_gap)
        frames = []
        for x0, x1 in cols:
            sub = A[y0:y1, x0:x1]
            ys = np.nonzero(sub.any(1))[0]
            frames.append((x0, y0 + ys[0], x1, y0 + ys[-1] + 1))
        out.append(frames)
    return out


if __name__ == '__main__':
    im = Image.open(sys.argv[1])
    k = key(im)
    for i, row in enumerate(grid(k)):
        print(i, len(row), [(f[2] - f[0], f[3] - f[1]) for f in row], 'y', row[0][1] if row else None)
