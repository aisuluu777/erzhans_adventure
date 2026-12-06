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
    'erzhan_idle': ('erzhan_idle/idle.png', 3, 1.0),   # крупный Эржан стоя; ходьба — erzhan_hd
    'elhan': ('elhan_idle/idle.png', 5, 1.0),
    'levi': ('levi/idle.png', 4, 1.0),
    'spiderman': ('spiderman/spiderman_idle.png', 3, 703 / 590),
    # высокое разрешение (Higgsfield): друзья и Рассказчица стоят, 5 кадров, 3-й — моргание
    'alibek_hd': ('alibek_hd/idle.png', 5, 1.0),
    'ramazan_hd': ('ramazan_hd/idle.png', 5, 1.0),
    'sanayat_hd': ('sanayat_hd/idle.png', 5, 1.0),
    'gulmyrza_hd': ('gulmyrza_hd/idle.png', 5, 1.0),
    'narrator_hd': ('narrator_hd/idle.png', 5, 1.0),
}
# развороты стоя (повернуться к Эржану во время разговора): файл, направление каждого кадра исходника
TURN_CHARACTERS = {
    'alibek_turn': ('alibek_turn/turn.png', ['down', 'right', 'left', 'up']),
    'ramazan_turn': ('ramazan_turn/turn.png', ['down', 'right', 'left', 'up']),
    'sanayat_turn': ('sanayat_turn/turn.png', ['down', None, 'left', None, 'up', None]),
    'gulmyrza_turn': ('gulmyrza_turn/turn.png', ['down', 'right', None, 'up']),
    'narrator_turn': ('narrator_turn/turn.png', ['down', 'right', 'left', 'up']),
}
TURN_ORDER = ['down', 'left', 'right', 'up']
# idle + разворот в одном листе (для игры): <имя>_npc
NPC_CHARACTERS = ['alibek', 'ramazan', 'sanayat', 'gulmyrza', 'narrator']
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
    'erzhan_hd': {   # Эржан в высоком разрешении: та же раскладка, что у erzhan
        'figure': FIG_HI,
        'down': ('erzhan_hd_down/down.png', False),
        'up': ('erzhan_hd_up/up.png', False),
        'right': ('erzhan_hd_side/right.png', False),
        'left': ('erzhan_hd_side/right.png', True),
    },
    'storyteller': {
        'down': ('story-teller/story_teller_row1.png', False),
        'up': ('story-teller/story_teller_row2.png', False),
        'left': ('story-teller/story_teller_row3.png', False),
        'right': ('story-teller/story_teller_row4.png', False),
    },
}


def split(path, n=None):
    """Полоса → кадры. Число кадров берётся из json рядом (import_sheets), иначе n или 6."""
    s = Image.open(os.path.join(CUT, path)).convert('RGBA')
    if n is None:
        n = 6
        mj = os.path.join(CUT, os.path.dirname(path), os.path.basename(os.path.dirname(path)) + '.json')
        if os.path.exists(mj):
            for r in json.load(open(mj))['rows']:
                if r['file'] == os.path.basename(path):
                    n = r['frames']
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


def build_turn(key, path, order):
    """Разворот: 4 кадра стоя → лист <key>.png в порядке TURN_ORDER (вниз, влево, вправо, вверх).
    order — какое направление в каждом кадре исходника (None — пропустить); 'left!' = отзеркалить кадр."""
    src = split(path, len(order))
    by = {}
    for f, d in zip(src, order):
        if d is None:          # лишний кадр (3/4, полуоборот) — пропускаем
            continue
        if d.endswith('!'):
            d, f = d[:-1], ImageOps.mirror(f)
        by.setdefault(d, f)
    if 'left' not in by:
        by['left'] = ImageOps.mirror(by['right'])
    if 'right' not in by:
        by['right'] = ImageOps.mirror(by['left'])
    frames = [by[d] for d in TURN_ORDER]
    figs = [bbox(f)[3] - bbox(f)[1] for f in frames]
    fig = min(FIG_HI, int(np.median(figs)))
    frames = [resize(f.crop(bbox(f)), fig / (bbox(f)[3] - bbox(f)[1])) for f in frames]
    cw = max(f.width for f in frames)
    ch = max(f.height for f in frames) + FEET_PAD
    sheet = Image.new('RGBA', (cw * len(frames), ch), (0, 0, 0, 0))
    for i, f in enumerate(frames):
        sheet.alpha_composite(f, (i * cw + (cw - f.width) // 2, ch - FEET_PAD - f.height))
    sheet.save(os.path.join(OUT, f'{key}.png'), optimize=True)
    return dict(type='turn', frames=len(frames), order=TURN_ORDER, frameWidth=cw, frameHeight=ch, figure=fig, feetPad=FEET_PAD)


def build_npc(key, idle_key, turn_key, meta):
    """Лист NPC для игры: кадры idle (дыхание), затем 4 кадра поворота (TURN_ORDER) — в одной строке.
    Обе части уже одного роста (figure), ноги — на одной линии."""
    mi, mt = meta[idle_key], meta[turn_key]
    a = Image.open(os.path.join(OUT, f'{idle_key}.png'))
    b = Image.open(os.path.join(OUT, f'{turn_key}.png'))
    frames = [a.crop((i * mi['frameWidth'], 0, (i + 1) * mi['frameWidth'], mi['frameHeight'])) for i in range(mi['frames'])]
    frames += [b.crop((i * mt['frameWidth'], 0, (i + 1) * mt['frameWidth'], mt['frameHeight'])) for i in range(mt['frames'])]
    cw = max(f.width for f in frames)
    ch = max(f.height for f in frames)
    sheet = Image.new('RGBA', (cw * len(frames), ch), (0, 0, 0, 0))
    for i, f in enumerate(frames):
        sheet.alpha_composite(f, (i * cw + (cw - f.width) // 2, ch - f.height))
    sheet.save(os.path.join(OUT, f'{key}.png'), optimize=True)
    turn = {d: mi['frames'] + i for i, d in enumerate(mt['order'])}
    return dict(type='npc', frames=len(frames), idleFrames=mi['frames'], turn=turn,
                frameWidth=cw, frameHeight=ch, figure=mi['figure'], feetPad=FEET_PAD)


def bbox(im):
    return im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()


def build(key, spec):
    fig_px = spec.get('figure', FIG_PX)
    rows = {}
    for d in DIRS:
        path, mirror = spec[d]  # noqa
        frames = split(path)
        frames = [frames[i % len(frames)] for i in range(6)]   # меньше 6 кадров — повторяем по кругу
        rows[d] = [ImageOps.mirror(f) for f in frames] if mirror else frames

    # каждое направление — к одной высоте фигуры (строки могут быть из разных исходников)
    sized = {}
    for d, frames in rows.items():
        figs = [bbox(f)[3] - bbox(f)[1] for f in frames]
        scale = fig_px / float(np.median(figs))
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
    return dict(type='walk', frameWidth=cw, frameHeight=ch, figure=fig_px, feetPad=FEET_PAD)


def main():
    meta = {}
    for key, spec in CHARACTERS.items():
        meta[key] = build(key, spec)
        print(key, meta[key])
    for key, (path, n, extra) in IDLE_CHARACTERS.items():
        meta[key] = build_idle(key, path, n, extra)
        print(key, meta[key])
    for key, (path, order) in TURN_CHARACTERS.items():
        meta[key] = build_turn(key, path, order)
        print(key, meta[key])
    for name in NPC_CHARACTERS:
        meta[f'{name}_npc'] = build_npc(f'{name}_npc', f'{name}_hd', f'{name}_turn', meta)
        print(f'{name}_npc', meta[f'{name}_npc'])
    js = (
        '// Сгенерировано tools/build_characters.py — не править руками.\n'
        '// type walk: 7 колонок (стоя + 6 кадров ходьбы) × 4 строки (вниз, вверх, вправо, влево).\n'
        '// type idle: одна строка из frames кадров (персонаж стоит на месте).\n'
        '// type turn: одна строка, кадр на направление в порядке order (повернуть NPC к Эржану).\n'
        '// type npc: кадры 0..idleFrames-1 — дыхание, turn[направление] — номер кадра поворота.\n'
        f'export const CHAR_META = {json.dumps(meta, indent=2)};\n'
    )
    open(os.path.join(ROOT, 'src', 'data', 'characters.js'), 'w').write(js)


if __name__ == '__main__':
    sys.exit(main())
