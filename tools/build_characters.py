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
FIG_PX = 384          # высота фигуры в готовом листе, px (сцены вида сбоку — персонажи крупные)
FIG_HI = 576          # высота фигуры для крупных исходников (idle-персонажи): не мельчим детали
FEET_PAD = 2          # прозрачный запас под ногами, px
# персонажи, которые только стоят: полоса кадров idle (файл, число кадров, высота картинки / высота фигуры)
# третье число > 1, если над головой что-то есть (у Человека-паука — шарики)
IDLE_CHARACTERS = {
    'erzhan_idle': ('erzhan_idle/idle.png', 3, 1.0),   # крупный Эржан стоя; ходьба — пока старый лист erzhan
    'elhan': ('elhan_idle/idle.png', 5, 1.0),
    'levi': ('levi/idle.png', 4, 1.0),
    'spiderman': ('spiderman/spiderman_idle.png', 3, 703 / 590),
}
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
    'erzhan': {   # лист с маджента-фоном → tools/import_sheets.py → cutout/erzhan2
        'down': ('erzhan2/down.png', False),
        'up': ('erzhan2/up.png', False),
        'left': ('erzhan2/left.png', False),
        'right': ('erzhan2/left.png', True),
    },
    'alibek': {
        'down': ('alibek/down.png', False),
        'up': ('alibek/up.png', False),
        'left': ('alibek/left.png', False),
        'right': ('alibek/left.png', True),
    },
    'ramazan': {
        'down': ('ramazan/down.png', False),
        'up': ('ramazan/up.png', False),
        'right': ('ramazan/right.png', False),
        'left': ('ramazan/right.png', True),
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


def resize(f, scale):
    # уменьшение — сглаженно, увеличение — «по пикселям», чтобы pixel art не мылился
    mode = Image.LANCZOS if scale < 1 else Image.NEAREST
    return f.resize((max(1, round(f.width * scale)), max(1, round(f.height * scale))), mode)


def build_idle(key, path, n, extra=1.0):
    frames = split(path, n)
    figs = [bbox(f)[3] - bbox(f)[1] for f in frames]
    fig = min(FIG_HI, int(np.median(figs) / extra))
    scale = fig * extra / float(np.median(figs))
    frames = [resize(f.crop(bbox(f)), scale) for f in frames]
    cw = max(f.width for f in frames)
    ch = max(f.height for f in frames) + FEET_PAD
    sheet = Image.new('RGBA', (cw * n, ch), (0, 0, 0, 0))
    for i, f in enumerate(frames):
        sheet.alpha_composite(f, (i * cw + (cw - f.width) // 2, ch - FEET_PAD - f.height))
    os.makedirs(OUT, exist_ok=True)
    sheet.save(os.path.join(OUT, f'{key}.png'), optimize=True)
    return dict(type='idle', frames=n, frameWidth=cw, frameHeight=ch, figure=fig, feetPad=FEET_PAD)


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
        sized[d] = [resize(f, scale) for f in frames]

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
    return dict(type='walk', frameWidth=cw, frameHeight=ch, figure=FIG_PX, feetPad=FEET_PAD)


def main():
    meta = {}
    for key, spec in CHARACTERS.items():
        meta[key] = build(key, spec)
        print(key, meta[key])
    for key, (path, n, extra) in IDLE_CHARACTERS.items():
        meta[key] = build_idle(key, path, n, extra)
        print(key, meta[key])
    js = (
        '// Сгенерировано tools/build_characters.py — не править руками.\n'
        '// type walk: 7 колонок (стоя + 6 кадров ходьбы) × 4 строки (вниз, вверх, вправо, влево).\n'
        '// type idle: одна строка из frames кадров (персонаж стоит на месте).\n'
        f'export const CHAR_META = {json.dumps(meta, indent=2)};\n'
    )
    open(os.path.join(ROOT, 'src', 'data', 'characters.js'), 'w').write(js)


if __name__ == '__main__':
    sys.exit(main())
