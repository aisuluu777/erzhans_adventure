"""Собирает игровые листы персонажей из вырезанных полос (characters/cutout/*).

Запуск:  python3 tools/build_characters.py
Результат:
  public/assets/characters/<key>.png   лист: 7 колонок (стоя + 6 кадров ходьбы) × 4 строки (вниз, вверх, вправо, влево)
  src/data/characters.js               размеры кадров для игры

Все персонажи приводятся к одной высоте фигуры (FIG_PX), чтобы выглядеть соразмерно.
Если для направления нет своих кадров, берётся зеркало противоположного.
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CUT = os.path.join(ROOT, 'characters', 'cutout')
OUT = os.path.join(ROOT, 'public', 'assets', 'characters')
FIG_PX = 192          # высота фигуры в готовом листе, px
FEET_PAD = 2          # прозрачный запас под ногами, px
COLS = ['idle', 'w1', 'w2', 'w3', 'w4', 'w5', 'w6']
DIRS = ['down', 'up', 'right', 'left']

# ключ → {направление: (файл полосы, зеркалить?)}. Файлы — относительно characters/cutout.
CHARACTERS = {
    'sanayat': {
        'down': ('sanayat/walk_down_row1.png', False),
        'up': ('sanayat/walk_up_row1.png', False),
        'right': ('sanayat/walk_left_row1.png', False),   # файл называется walk-left, но смотрит ВПРАВО
        'left': ('sanayat/walk_left_row1.png', True),
    },
    'erzhan': {
        'down': ('erzhan/erzhan_row1.png', False),
        'up': ('erzhan/erzhan_row2.png', False),
        'left': ('erzhan/erzhan_row3.png', False),
        'right': ('erzhan/erzhan_row3.png', True),        # оба боковых ряда смотрят влево
    },
    'gulmyrza': {
        'down': ('gulmyrza/gulmyrza_row1.png', False),
        'up': ('gulmyrza/gulmyrza_row2.png', False),
        'left': ('gulmyrza/gulmyrza_row3.png', False),
        'right': ('gulmyrza/gulmyrza_row3.png', True),
    },
    'storyteller': {
        'down': ('story-teller/story_teller_row1.png', False),
        'up': ('story-teller/story_teller_row2.png', False),
        'left': ('story-teller/story_teller_row3.png', False),
        'right': ('story-teller/story_teller_row4.png', False),
    },
}


def split(path, n=6):
    s = Image.open(os.path.join(CUT, path)).convert('RGBA')
    fw = s.width // n
    return [s.crop((i * fw, 0, (i + 1) * fw, s.height)) for i in range(n)]


def bbox(im):
    return im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()


def build(key, spec):
    rows = {}
    for d in DIRS:
        path, mirror = spec[d]
        frames = split(path)
        rows[d] = [ImageOps.mirror(f) for f in frames] if mirror else frames

    figs = [bbox(f)[3] - bbox(f)[1] for f in rows['down']]
    scale = FIG_PX / float(np.median(figs))
    sized = {}
    for d, frames in rows.items():
        sized[d] = [f.resize((max(1, round(f.width * scale)), max(1, round(f.height * scale))), Image.LANCZOS) for f in frames]

    cw = max(f.width for fr in sized.values() for f in fr)
    # высота ячейки: от самой высокой макушки до ног
    tops = [bbox(f)[1] for fr in sized.values() for f in fr]
    ch = max(f.height - bbox(f)[1] for fr in sized.values() for f in fr) + FEET_PAD
    sheet = Image.new('RGBA', (cw * len(COLS), ch * len(DIRS)), (0, 0, 0, 0))
    for r, d in enumerate(DIRS):
        frames = sized[d]
        # ноги всего ряда — на одной линии (низ самого «глубокого» кадра)
        base = max(bbox(f)[3] for f in frames)
        widths = [bbox(f)[2] - bbox(f)[0] for f in frames]
        idle = frames[int(np.argmin(widths))]                # ноги вместе — подходит для стойки
        for c, f in enumerate([idle] + frames):
            cell = Image.new('RGBA', (cw, ch), (0, 0, 0, 0))
            x = (cw - f.width) // 2
            y = ch - FEET_PAD - base
            cell.alpha_composite(f, (x, y)) if y >= 0 else cell.alpha_composite(f.crop((0, -y, f.width, f.height)), (x, 0))
            sheet.alpha_composite(cell, (c * cw, r * ch))
    os.makedirs(OUT, exist_ok=True)
    sheet.save(os.path.join(OUT, f'{key}.png'), optimize=True)
    return dict(frameWidth=cw, frameHeight=ch, figure=FIG_PX, feetPad=FEET_PAD)


def main():
    meta = {}
    for key, spec in CHARACTERS.items():
        meta[key] = build(key, spec)
        print(key, meta[key])
    js = (
        '// Сгенерировано tools/build_characters.py — не править руками.\n'
        '// Лист персонажа: 7 колонок (стоя + 6 кадров ходьбы) × 4 строки (вниз, вверх, вправо, влево).\n'
        f'export const CHAR_META = {json.dumps(meta, indent=2)};\n'
    )
    open(os.path.join(ROOT, 'src', 'data', 'characters.js'), 'w').write(js)


if __name__ == '__main__':
    sys.exit(main())
