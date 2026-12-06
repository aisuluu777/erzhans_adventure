"""Импорт листов персонажей с маджента-фоном (art-source/*) в characters/cutout/*.

    python3 tools/import_sheets.py

Каждая нужная строка кадров сохраняется полосой из равных ячеек, ноги — у нижнего края,
все строки персонажа приводятся к одной высоте фигуры. Дальше — tools/build_characters.py.
"""
import json, os, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
from cut_magenta import key, grid

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'art-source')
OUT = os.path.join(ROOT, 'characters', 'cutout')

# имя → (исходник, {имя полосы: (номер строки сетки, номера кадров или None = все)})
SHEETS = {
    'erzhan2': ('erzhan/erzhan_sheet_src.webp', {'down': (0, None), 'up': (1, None), 'left': (2, None)}),
    'elhan': ('elhan/elhan_sheet_src.webp', {'down': (0, None), 'up': (1, None), 'left': (2, None)}),
    'ramazan': ('ramazan/ramazan_sheet_src.webp', {'down': (0, None), 'up': (1, None), 'right': (2, None)}),
    'alibek': ('alibek/alibek_sheet_src.webp', {'down': (0, None), 'up': (1, None), 'left': (2, None)}),
    # кадр 3 (моргание) — с другим положением хвоста, кадр 5 — под водяным знаком: не берём
    'erzhan_idle': ('erzhan/erzhan_idle_src.webp', {'idle': (0, [0, 1, 3])}),
    'elhan_idle': ('elhan/elhan_idle_src.webp', {'idle': (0, None)}),
    'levi': ('levi/levi_idle_src.webp', {'idle': (0, None)}),
}


def tight(im):
    return im.crop(im.getchannel('A').getbbox())


def strip(frames, height):
    frames = [f.resize((max(1, round(f.width * height / f.height)), height), Image.LANCZOS)
              if f.height != height else f for f in frames]
    cw = max(f.width for f in frames)
    s = Image.new('RGBA', (cw * len(frames), height), (0, 0, 0, 0))
    for i, f in enumerate(frames):
        s.alpha_composite(f, (i * cw + (cw - f.width) // 2, height - f.height))
    return s


def main():
    for name, (src, rows) in SHEETS.items():
        k = key(Image.open(os.path.join(SRC, src)))
        g = grid(k)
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
