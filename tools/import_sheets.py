"""Импорт листов персонажей с маджента-фоном (art-source/*) в characters/cutout/*.

    python3 tools/import_sheets.py

Каждая нужная строка кадров сохраняется полосой из равных ячеек, ноги — у нижнего края,
все строки персонажа приводятся к одной высоте фигуры. Дальше — tools/build_characters.py.
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
sys.path.insert(0, os.path.dirname(__file__))
from cut_magenta import key, grid

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'art-source')
OUT = os.path.join(ROOT, 'characters', 'cutout')

# имя → (исходник, {имя полосы: (номер строки сетки, номера кадров или None = все)}[, стереть прямоугольники])
# стереть — [(x0, y0, x1, y1), ...] в пикселях исходника: водяные знаки и т.п.
SHEETS = {
    'erzhan2': ('erzhan/erzhan_sheet_src.webp', {'down': (0, None), 'up': (1, None), 'left': (2, None)}),
    'elhan': ('elhan/elhan_sheet_src.webp', {'down': (0, None), 'up': (1, None), 'left': (2, None)}),
    'ramazan': ('ramazan/ramazan_sheet_src.webp', {'down': (0, None), 'up': (1, None), 'right': (2, None)}),
    'alibek': ('alibek/alibek_sheet_src.webp', {'down': (0, None), 'up': (1, None), 'left': (2, None)}),
    # кадр 3 (моргание) — с другим положением хвоста, кадр 5 — под водяным знаком: не берём
    'erzhan_idle': ('erzhan/erzhan_idle_src.webp', {'idle': (0, [0, 1, 3])}),
    'elhan_idle': ('elhan/elhan_idle_src.webp', {'idle': (0, None)}),
    'levi': ('levi/levi_idle_src.webp', {'idle': (0, None)}),
    # высокое разрешение (Higgsfield, Nano Banana Pro): ходьба Эржана, idle и развороты друзей
    'erzhan_hd_down': ('erzhan/erzhan_walk_down_src.webp', {'down': (0, None)}),
    'erzhan_hd_up': ('erzhan/erzhan_walk_up6_src.webp', {'up': (0, None)}),
    'erzhan_hd_side': ('erzhan/erzhan_walk_side_src.webp', {'right': (0, None)}),   # идёт ВПРАВО
    'alibek_hd': ('alibek/alibek_idle_src.webp', {'idle': (0, None)}),
    'alibek_turn': ('alibek/alibek_turn_src.webp', {'turn': (0, None)}),
    'ramazan_hd': ('ramazan/ramazan_idle_hd_src.webp', {'idle': (0, None)}),
    'ramazan_turn': ('ramazan/ramazan_turn_src.webp', {'turn': (0, None)}),
    'sanayat_hd': ('sanayat/sanayat_idle_src.webp', {'idle': (0, None)}),
    'sanayat_turn': ('sanayat/sanayat_turn_src.webp', {'turn': (0, None)}),
    'gulmyrza_hd': ('gulmyrza/gulmyrza_idle_src.webp', {'idle': (0, None)}),
    'gulmyrza_turn': ('gulmyrza/gulmyrza_turn_src.webp', {'turn': (0, None)}),
    'narrator_hd': ('narrator/narrator_idle_src.webp', {'idle': (0, None)}),
    'narrator_turn': ('narrator/narrator_turn_src.webp', {'turn': (0, None)}),
}


_A = None


def _split(b, n):
    x0, y0, x1, y1 = b
    dens = _A[y0:y1, x0:x1].sum(0)
    w = (x1 - x0) / n
    cuts = [x0]
    for i in range(1, n):
        c = int(x0 + i * w)
        lo, hi = c - int(w * 0.25), c + int(w * 0.25)
        cuts.append(lo + int(np.argmin(dens[lo - x0:hi - x0])))
    cuts.append(x1)
    out = []
    for a_, b_ in zip(cuts, cuts[1:]):
        ys = np.nonzero(_A[y0:y1, a_:b_].any(1))[0]
        out.append((a_, y0 + ys[0], b_, y0 + ys[-1] + 1))
    return out


def despeck(im):
    """Убирает отдельные «пылинки» вокруг фигуры: оставляем только то, что связано с самой фигурой
    (с допуском в несколько пикселей — чтобы не потерять пряди и пальцы)."""
    m = im.getchannel('A').point(lambda v: 255 if v > 8 else 0).filter(ImageFilter.MaxFilter(7))
    a = np.asarray(m)
    ys, xs = np.nonzero(a)
    if not len(ys):
        return im
    # затравка — самый плотный столбец в середине фигуры
    cy = int(np.median(ys))
    row = np.nonzero(a[cy])[0]
    seed = (int(row[len(row) // 2]), cy)
    m = m.copy()
    ImageDraw.floodfill(m, seed, 128)
    keep = np.asarray(m) == 128
    arr = np.asarray(im).copy()
    arr[~keep, 3] = 0
    return Image.fromarray(arr, 'RGBA')


def tight(im):
    im = despeck(im)
    return im.crop(im.getchannel('A').getbbox())


def strip(frames, height):
    frames = [f.resize((max(1, round(f.width * height / f.height)), height), Image.LANCZOS)
              if f.height != height else f for f in frames]
    cw = max(f.width for f in frames)
    s = Image.new('RGBA', (cw * len(frames), height), (0, 0, 0, 0))
    for i, f in enumerate(frames):
        s.alpha_composite(f, (i * cw + (cw - f.width) // 2, height - f.height))
    return s


def split_wide(row):
    """Слипшиеся кадры (бокс заметно шире остальных) делим по самому «тонкому» столбцу."""
    widths = sorted(b[2] - b[0] for b in row)
    med = widths[len(widths) // 2]
    out = []
    for b in row:
        n = round((b[2] - b[0]) / med)
        if n < 2:
            out.append(b)
            continue
        out.extend(_split(b, n))
    return out


def main():
    for name, spec in SHEETS.items():
        src, rows = spec[0], spec[1]
        k = key(Image.open(os.path.join(SRC, src)))
        if len(spec) > 2:
            a = np.asarray(k).copy()
            for x0, y0, x1, y1 in spec[2]:
                a[y0:y1, x0:x1, 3] = 0
            k = Image.fromarray(a, 'RGBA')
        global _A
        _A = np.asarray(k)[..., 3] > 0
        g = [split_wide(r) for r in grid(k)]
        strips = {}
        for rname, (ri, idx) in rows.items():
            boxes = g[ri] if idx is None else [g[ri][i] for i in idx]
            strips[rname] = [tight(k.crop(b)) for b in boxes]
        # общая высота фигуры — медиана первой полосы
        h = int(np.median([f.height for f in next(iter(strips.values()))]))
        os.makedirs(os.path.join(OUT, name), exist_ok=True)
        meta = {'source': src, 'rows': []}
        for rname, frames in strips.items():
            med = np.median([f.height for f in frames])
            k_ = h / med
            frames = [f.resize((max(1, round(f.width * k_)), max(1, round(f.height * k_))), Image.LANCZOS) for f in frames]
            hh = max(f.height for f in frames)
            s = strip(frames, hh) if False else None
            cw = max(f.width for f in frames)
            s = Image.new('RGBA', (cw * len(frames), hh), (0, 0, 0, 0))
            for i, f in enumerate(frames):
                s.alpha_composite(f, (i * cw + (cw - f.width) // 2, hh - f.height))
            fn = f'{rname}.png'
            s.save(os.path.join(OUT, name, fn), optimize=True)
            meta['rows'].append({'file': fn, 'frames': len(frames), 'frameWidth': cw, 'frameHeight': hh})
            print(name, rname, len(frames), cw, hh)
        json.dump(meta, open(os.path.join(OUT, name, f'{name}.json'), 'w'), indent=1)


if __name__ == '__main__':
    main()
