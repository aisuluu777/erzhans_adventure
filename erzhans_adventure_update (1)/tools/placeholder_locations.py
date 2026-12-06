"""Временные фоны локаций (пока нет нарисованных), вид сбоку, 4 слоя параллакса.

    python3 tools/placeholder_locations.py

Пишет public/assets/locations/<id>_{sky,mid,ground,front}.png в «пиксельном» разрешении
(высота 360 px; игра растягивает до 1080 без сглаживания). Настоящие картинки из
docs/AI_GUIDE.md кладутся под теми же именами — код менять не нужно (размер любой,
масштаб считается по высоте). Сгенерированные файлы помечены в src/content/locations.js.
"""
import math, os, random
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'public', 'assets', 'locations')
H = 360
GROUND_Y = 236  # верх проходимой полосы (в 1080-координатах ≈ 708)


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(len(a)))


def gradient(d, w, y0, y1, c0, c1, bands=14):
    # ступенчатый градиент с дизерингом на границах — «пиксельное» небо
    for y in range(y0, y1):
        t = (y - y0) / max(1, y1 - y0 - 1)
        q = t * bands
        lo, frac = int(q), q - int(q)
        for x in range(w):
            k = lo + (1 if ((x + y) % 2 == 0 and frac > 0.5) or ((x % 4 == 0 and y % 2 == 0) and frac > 0.75) else 0)
            d.point((x, y), lerp(c0, c1, min(1, k / bands)))


def glow(d, box, col, a):
    """Полупрозрачное пятно света, смешивается с тем, что уже нарисовано."""
    im = d._image
    ov = Image.new('RGBA', im.size, (0, 0, 0, 0))
    ImageDraw.Draw(ov).ellipse(box, fill=tuple(col[:3]) + (a,))
    im.alpha_composite(ov)


def pw(w, f):
    """Ширина слоя параллакса: экран (640) + доля f от прокрутки мира. Игра двигает слой так,
    что он виден целиком: f = (ширина слоя − экран) / (ширина мира − экран)."""
    return int(640 + f * (w - 640))


def rgba(w):
    im = Image.new('RGBA', (w, H), (0, 0, 0, 0))
    return im, ImageDraw.Draw(im)


def mountains(d, w, base, peak_h, col, snow, seed, step=46):
    rnd = random.Random(seed)
    pts = [(0, base)]
    x = -rnd.randint(0, step)
    while x < w + step:
        top = base - rnd.randint(int(peak_h * 0.55), peak_h)
        pts.append((x + step // 2, top))
        pts.append((x + step, base - rnd.randint(int(peak_h * 0.15), int(peak_h * 0.45))))
        x += step
    pts.append((w, base))
    d.polygon(pts + [(w, H), (0, H)], fill=col)
    if snow:
        for i in range(1, len(pts) - 1, 2):
            px, py = pts[i]
            if base - py > peak_h * 0.7:
                s = (base - py) * 0.28
                d.polygon([(px, py), (px - s * 0.9, py + s), (px - s * 0.3, py + s * 0.8), (px, py + s * 1.1),
                           (px + s * 0.4, py + s * 0.75), (px + s * 0.8, py + s)], fill=snow)


def stars(d, w, y1, seed, n):
    rnd = random.Random(seed)
    for _ in range(n):
        x, y = rnd.randrange(w), rnd.randrange(y1)
        c = rnd.choice([(255, 250, 220), (200, 210, 255), (255, 255, 255)])
        d.point((x, y), c)
        if rnd.random() < 0.12:
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                d.point((x + dx, y + dy), lerp(c, (40, 40, 80), 0.5))


def clouds(d, w, seed, n, col, ymax):
    rnd = random.Random(seed)
    for _ in range(n):
        cx, cy = rnd.randrange(w), rnd.randrange(14, ymax)
        for k in range(rnd.randint(3, 6)):
            rx, ry = rnd.randint(10, 26), rnd.randint(4, 8)
            ox = cx + k * rnd.randint(8, 16)
            d.ellipse((ox - rx, cy - ry, ox + rx, cy + ry), fill=col)


def tree(d, x, base, h, rnd, leaf, dark, trunk=(92, 62, 44)):
    d.rectangle((x - 3, base - h * 0.45, x + 3, base), fill=trunk)
    d.line((x - 3, base - h * 0.45, x - 3, base), fill=lerp(trunk, (0, 0, 0), 0.35))
    for i in range(9):
        r = h * rnd.uniform(0.18, 0.28)
        ox = x + rnd.uniform(-h * 0.25, h * 0.25)
        oy = base - h * 0.55 - rnd.uniform(-h * 0.15, h * 0.3)
        d.ellipse((ox - r, oy - r, ox + r, oy + r), fill=dark if i < 4 else leaf)
    for _ in range(30):
        ox = x + rnd.uniform(-h * 0.35, h * 0.35)
        oy = base - h * 0.6 + rnd.uniform(-h * 0.35, h * 0.25)
        d.point((ox, oy), lerp(leaf, (255, 255, 200), 0.35))


def lamp(d, x, base, h=70, lit=True):
    pole = (40, 44, 52)
    d.rectangle((x - 1, base - h, x + 1, base), fill=pole)
    d.rectangle((x - 4, base - 3, x + 4, base), fill=pole)
    d.rectangle((x - 5, base - h - 9, x + 5, base - h), fill=(30, 32, 40))
    d.rectangle((x - 3, base - h - 7, x + 3, base - h - 2), fill=(255, 214, 120))
    if lit:
        for r, a in ((16, 40), (10, 70)):
            glow(d, (x - r, base - h - 4 - r, x + r, base - h - 4 + r), (255, 210, 120), a)


def bench(d, x, base):
    wood, iron = (150, 98, 56), (46, 46, 54)
    d.rectangle((x - 22, base - 22, x + 22, base - 19), fill=wood)
    d.rectangle((x - 22, base - 17, x + 22, base - 14), fill=wood)
    d.rectangle((x - 24, base - 11, x + 24, base - 8), fill=lerp(wood, (255, 220, 160), 0.15))
    for lx in (x - 19, x + 19):
        d.rectangle((lx - 1, base - 22, lx + 1, base), fill=iron)


# ───────────────────────────── Дом ─────────────────────────────
def home():
    w = 640
    sky, d = rgba(w)
    gradient(d, w, 0, H, (34, 40, 74), (214, 128, 108))
    stars(d, w, 80, 1, 40)
    mountains(d, w, 190, 90, (56, 62, 96), (220, 226, 240), 3, 60)
    mountains(d, w, 215, 50, (44, 52, 70), None, 4, 34)
    # город за окном: панельки с огоньками
    rnd = random.Random(5)
    for i in range(18):
        bx, bw, bh = i * 38 + rnd.randint(-6, 6), rnd.randint(22, 34), rnd.randint(40, 90)
        d.rectangle((bx, 230 - bh, bx + bw, 260), fill=(70, 72, 88))
        for wy in range(230 - bh + 5, 255, 7):
            for wx in range(bx + 3, bx + bw - 3, 5):
                if rnd.random() < 0.35:
                    d.rectangle((wx, wy, wx + 1, wy + 2), fill=(255, 210, 130))
    d.rectangle((0, 245, w, H), fill=(40, 70, 52))

    mid, d = rgba(w)
    wall, wall_d = (112, 96, 92), (88, 74, 72)
    d.rectangle((0, 0, w, GROUND_Y + 6), fill=wall)
    for y in range(0, GROUND_Y, 3):
        for x in range((y * 7) % 5, w, 9):
            d.point((x, y), wall_d)
    d.rectangle((0, 0, w, 10), fill=(70, 60, 60))
    for lx in (230, 470):  # точечные светильники
        d.rectangle((lx - 4, 10, lx + 4, 12), fill=(255, 240, 200))
    # окна (прозрачные проёмы — за ними слой неба)
    for x0, x1 in ((150, 300), (390, 540)):
        d.rectangle((x0 - 6, 40, x1 + 6, 175), fill=(220, 214, 206))
        d.rectangle((x0, 46, x1, 166), fill=(0, 0, 0, 0))
        xm = (x0 + x1) // 2
        d.rectangle((xm - 2, 46, xm + 2, 166), fill=(220, 214, 206))
        d.rectangle((x0 - 10, 166, x1 + 10, 172), fill=(236, 230, 222))
        for cx in (x0 - 26, x1 + 8):  # шторы
            d.rectangle((cx, 30, cx + 18, 210), fill=(196, 168, 140))
            for k in range(cx + 2, cx + 18, 5):
                d.line((k, 30, k, 210), fill=(176, 148, 122))
    d.rectangle((120, 26, 580, 30), fill=(60, 52, 50))
    # кот на подоконнике
    d.ellipse((200, 152, 228, 166), fill=(120, 96, 70))
    d.ellipse((222, 146, 236, 160), fill=(120, 96, 70))
    d.polygon([(224, 148), (226, 141), (229, 147)], fill=(120, 96, 70))
    d.polygon([(230, 147), (233, 141), (235, 148)], fill=(120, 96, 70))
    d.line((200, 162, 190, 168), fill=(120, 96, 70), width=2)
    # растения на подоконнике
    for px in (430, 452, 520):
        d.rectangle((px - 5, 156, px + 5, 166), fill=(150, 90, 60))
        for a in range(-3, 4):
            d.line((px, 156, px + a * 3, 144 - abs(a) * 2), fill=(70, 140, 70), width=2)
    # стеллаж слева
    d.rectangle((20, 70, 100, GROUND_Y), fill=(96, 64, 44))
    for sy in range(86, GROUND_Y, 32):
        d.rectangle((24, sy, 96, sy + 3), fill=(70, 46, 32))
        rnd = random.Random(sy)
        x = 28
        while x < 92:
            bw = rnd.randint(4, 8)
            d.rectangle((x, sy - rnd.randint(14, 24), x + bw - 1, sy), fill=rnd.choice([(60, 90, 140), (150, 60, 60), (200, 180, 120), (70, 120, 90), (90, 90, 100)]))
            x += bw + 1
    # торшер
    d.rectangle((118, 120, 120, GROUND_Y), fill=(60, 50, 40))
    d.polygon([(106, 96), (132, 96), (136, 122), (102, 122)], fill=(250, 226, 180))
    glow(d, (90, 90, 150, 140), (255, 220, 150), 50)
    # дверь справа (выход)
    d.rectangle((590, 60, 636, GROUND_Y + 6), fill=(80, 56, 40))
    d.rectangle((594, 64, 632, GROUND_Y + 6), fill=(128, 90, 60))
    d.rectangle((598, 70, 628, 140), fill=(140, 100, 68))
    d.rectangle((598, 148, 628, GROUND_Y), fill=(140, 100, 68))
    d.rectangle((597, 150, 600, 156), fill=(220, 190, 90))
    # стол с ноутбуком
    d.rectangle((470, 196, 576, 201), fill=(70, 60, 56))
    d.rectangle((474, 201, 477, GROUND_Y + 4), fill=(50, 44, 42))
    d.rectangle((569, 201, 572, GROUND_Y + 4), fill=(50, 44, 42))
    d.polygon([(520, 180), (548, 178), (546, 196), (518, 196)], fill=(150, 170, 200))
    d.rectangle((516, 195, 552, 197), fill=(120, 120, 130))

    ground, d = rgba(w)
    floor, floor_d = (98, 64, 46), (84, 54, 40)
    d.rectangle((0, GROUND_Y, w, H), fill=floor)
    for y in range(GROUND_Y + 6, H, 8):
        d.line((0, y, w, y), fill=floor_d)
        for x in range((y * 13) % 40, w, 40):
            d.line((x, y - 8, x, y), fill=floor_d)
    d.line((0, GROUND_Y, w, GROUND_Y), fill=(60, 44, 36), width=2)
    d.polygon([(210, 262), (470, 262), (500, 340), (180, 340)], fill=(176, 152, 128))
    d.polygon([(218, 268), (462, 268), (488, 334), (192, 334)], fill=(190, 166, 140))

    front, d = rgba(w)
    # диван слева у нижнего края
    d.rectangle((0, 250, 150, 330), fill=(150, 130, 118))
    d.rectangle((0, 236, 140, 262), fill=(170, 150, 136))
    d.rectangle((134, 246, 158, 330), fill=(140, 120, 108))
    for x in range(10, 120, 12):
        d.line((x, 268, x + 4, 324), fill=(196, 180, 160), width=3)
    d.rectangle((0, 330, 160, 336), fill=(60, 48, 40))
    return {'sky': sky, 'mid': mid, 'ground': ground, 'front': front}


# ───────────────────────────── Город («Атака титанов») ─────────────────────────────
def house(d, x, base, rnd, w=None):
    w = w or rnd.randint(46, 70)
    h = rnd.randint(90, 140)
    stone, plaster = (128, 118, 104), rnd.choice([(232, 216, 186), (220, 200, 170), (236, 226, 204)])
    timber = (90, 58, 40)
    d.rectangle((x, base - 34, x + w, base), fill=stone)
    for y in range(base - 30, base, 7):
        for sx in range(x + (y % 2) * 5, x + w, 10):
            d.rectangle((sx, y, sx + 8, y + 5), outline=lerp(stone, (0, 0, 0), 0.2))
    d.rectangle((x, base - h, x + w, base - 34), fill=plaster)
    d.rectangle((x, base - h, x + w, base - h + 3), fill=timber)
    d.rectangle((x, base - 37, x + w, base - 34), fill=timber)
    for bx in range(x, x + w + 1, max(12, w // 4)):
        d.line((bx, base - h, bx, base - 34), fill=timber, width=2)
    for bx in range(x, x + w - 8, max(12, w // 4)):
        d.line((bx, base - h + 3, bx + max(12, w // 4), base - 37), fill=timber)
    # окна
    for wy in range(base - h + 12, base - 46, 26):
        for wx in range(x + 7, x + w - 10, 18):
            lit = rnd.random() < 0.5
            d.rectangle((wx, wy, wx + 8, wy + 12), fill=(255, 200, 110) if lit else (54, 60, 76))
            d.rectangle((wx - 1, wy + 12, wx + 9, wy + 13), fill=timber)
    # крыша
    rh = rnd.randint(30, 50)
    roof = rnd.choice([(170, 70, 52), (150, 60, 46), (186, 86, 60)])
    d.polygon([(x - 6, base - h), (x + w // 2, base - h - rh), (x + w + 6, base - h)], fill=roof)
    for k in range(1, 6):
        yy = base - h - rh * k / 6
        d.line((x + w / 2 - (w / 2 + 6) * k / 6 * 1.0, yy + rh / 6 * 0 + (rh * (6 - k) / 6) * 0, x + w / 2 + (w / 2 + 6) * k / 6, yy), fill=lerp(roof, (0, 0, 0), 0.2))
    if rnd.random() < 0.7:
        cx = x + rnd.randint(8, w - 12)
        d.rectangle((cx, base - h - rh + 8, cx + 6, base - h - 6), fill=(110, 90, 80))
    # дверь
    dx = x + rnd.randint(6, w - 20)
    d.rectangle((dx, base - 24, dx + 12, base), fill=timber)
    d.ellipse((dx, base - 28, dx + 12, base - 20), fill=timber)
    return w


def city():
    w = 1600
    W, w = w, pw(w, 0.3)
    sky, d = rgba(w)
    gradient(d, w, 0, H, (88, 112, 168), (252, 178, 108))
    clouds(d, w, 7, 14, (255, 214, 170), 90)
    mountains(d, w, 150, 70, (120, 118, 150), (230, 214, 210), 8, 70)
    # Стена — колоссальная, через всю ширину
    d.rectangle((0, 40, w, 190), fill=(150, 136, 118))
    for y in range(44, 190, 10):
        for x in range((y // 10 % 2) * 14, w, 28):
            d.rectangle((x, y, x + 27, y + 9), outline=(130, 116, 100))
    d.rectangle((0, 36, w, 46), fill=(250, 210, 150))  # верх освещён солнцем
    for x in range(0, w, 20):
        d.rectangle((x, 30, x + 10, 38), fill=(240, 200, 146))
    for x in range(30, w, 260):  # опоры-контрфорсы
        d.rectangle((x, 46, x + 26, 190), fill=(138, 124, 108))

    w = pw(W, 0.75)
    mid, d = rgba(w)
    rnd = random.Random(11)
    # колокольня
    tx = 760
    d.rectangle((tx, 40, tx + 36, GROUND_Y - 30), fill=(150, 138, 120))
    d.polygon([(tx - 6, 40), (tx + 18, -6), (tx + 42, 40)], fill=(70, 90, 110))
    d.rectangle((tx + 10, 60, tx + 26, 84), fill=(40, 40, 50))
    d.ellipse((tx + 12, 64, tx + 24, 80), fill=(210, 170, 70))
    x = -10
    while x < w:
        if 700 < x < 820:
            x = 830
        hw = house(d, x, GROUND_Y + 2, rnd)
        x += hw + rnd.randint(0, 6)
    # верёвки с бельём
    for x0 in range(60, w, 330):
        x1 = x0 + 120
        d.line((x0, 120, x1, 126), fill=(70, 60, 50))
        for k in range(x0 + 10, x1 - 6, 16):
            d.rectangle((k, 122, k + 7, 132), fill=rnd.choice([(240, 240, 240), (180, 200, 230), (220, 120, 110)]))

    w = W
    ground, d = rgba(w)
    d.rectangle((0, GROUND_Y, w, H), fill=(118, 108, 98))
    d.rectangle((0, GROUND_Y, w, GROUND_Y + 6), fill=(150, 138, 124))
    rnd = random.Random(12)
    for y in range(GROUND_Y + 8, H, 9):
        off = rnd.randint(0, 12)
        for x in range(-off, w, 14):
            c = lerp((132, 122, 110), (100, 92, 84), rnd.random())
            d.rounded_rectangle((x + 1, y + 1, x + 12, y + 7), radius=2, fill=c)
    # фонарь, ящики, прилавок, колодец, скамья — на краю улицы (у стены домов)
    for lx in (330, 1010, 1450):
        lamp(d, lx, GROUND_Y + 6, 80)
    for bx in (560, 578, 569):
        pass
    d.rectangle((540, GROUND_Y - 14, 566, GROUND_Y + 8), fill=(150, 104, 60))
    d.rectangle((568, GROUND_Y - 8, 590, GROUND_Y + 8), fill=(140, 96, 56))
    d.rectangle((548, GROUND_Y - 34, 572, GROUND_Y - 14), fill=(160, 112, 66))
    d.ellipse((596, GROUND_Y - 18, 616, GROUND_Y + 8), fill=(120, 80, 50))
    # прилавок под навесом
    sx = 1250
    d.rectangle((sx, GROUND_Y - 26, sx + 70, GROUND_Y + 8), fill=(130, 88, 54))
    for k in range(0, 70, 10):
        d.polygon([(sx - 6 + k, GROUND_Y - 60), (sx + 4 + k, GROUND_Y - 60), (sx + 6 + k, GROUND_Y - 46), (sx - 4 + k, GROUND_Y - 46)],
                  fill=(200, 60, 50) if k % 20 == 0 else (240, 230, 210))
    d.rectangle((sx, GROUND_Y - 46, sx + 2, GROUND_Y - 26), fill=(90, 60, 40))
    d.rectangle((sx + 68, GROUND_Y - 46, sx + 70, GROUND_Y - 26), fill=(90, 60, 40))
    for k in range(6):
        d.ellipse((sx + 6 + k * 10, GROUND_Y - 32, sx + 13 + k * 10, GROUND_Y - 25), fill=rnd.choice([(220, 60, 40), (240, 170, 40), (120, 170, 60)]))
    # колодец
    wx = 880
    d.rectangle((wx, GROUND_Y - 18, wx + 36, GROUND_Y + 8), fill=(130, 124, 116))
    d.rectangle((wx + 2, GROUND_Y - 50, wx + 5, GROUND_Y - 18), fill=(90, 60, 40))
    d.rectangle((wx + 31, GROUND_Y - 50, wx + 34, GROUND_Y - 18), fill=(90, 60, 40))
    d.polygon([(wx - 4, GROUND_Y - 50), (wx + 18, GROUND_Y - 64), (wx + 40, GROUND_Y - 50)], fill=(150, 60, 46))
    bench(d, 180, GROUND_Y + 8)

    front, d = rgba(w)
    rnd = random.Random(13)
    for x in list(range(0, 60, 9)) + list(range(w - 60, w, 9)) + [rnd.randrange(w) for _ in range(10)]:
        for k in range(4):
            d.line((x + k * 2, H, x + k * 2 + rnd.randint(-3, 3), H - rnd.randint(5, 14)), fill=(70, 110, 50))
    return {'sky': sky, 'mid': mid, 'ground': ground, 'front': front}


# ───────────────────────────── Парк ─────────────────────────────
def park():
    w = 1920
    W, w = w, pw(w, 0.3)
    sky, d = rgba(w)
    gradient(d, w, 0, H, (96, 140, 196), (248, 196, 150))
    clouds(d, w, 21, 16, (255, 236, 220), 100)
    mountains(d, w, 170, 100, (96, 110, 150), (236, 240, 250), 22, 80)
    mountains(d, w, 195, 50, (84, 120, 104), None, 23, 40)

    w = pw(W, 0.75)
    mid, d = rgba(w)
    rnd = random.Random(24)
    for x in range(-20, w + 40, 46):
        tree(d, x + rnd.randint(-10, 10), GROUND_Y + 4, rnd.randint(90, 130), rnd, (86, 150, 70), (60, 116, 58))
    w = W
    ground, d = rgba(w)
    d.rectangle((0, GROUND_Y, w, H), fill=(96, 160, 72))
    rnd = random.Random(26)
    for _ in range(1600):
        x, y = rnd.randrange(w), rnd.randrange(GROUND_Y, H)
        d.point((x, y), rnd.choice([(80, 140, 60), (120, 180, 86)]))
    top, bot = GROUND_Y + 22, H - 22
    d.rectangle((0, top, w, bot), fill=(196, 176, 146))
    for y in range(top + 3, bot, 10):
        off = (y // 10 % 2) * 10
        for x in range(off, w, 20):
            d.rectangle((x, y, x + 19, y + 9), outline=(176, 156, 128))
    d.line((0, top, w, top), fill=(150, 132, 106), width=2)
    d.line((0, bot, w, bot), fill=(150, 132, 106), width=2)

    # фонтан
    fx = 1000
    d.ellipse((fx - 60, GROUND_Y - 14, fx + 60, GROUND_Y + 6), fill=(150, 150, 160))
    d.ellipse((fx - 54, GROUND_Y - 12, fx + 54, GROUND_Y + 2), fill=(100, 160, 210))
    d.rectangle((fx - 6, GROUND_Y - 50, fx + 6, GROUND_Y - 6), fill=(170, 170, 180))
    d.ellipse((fx - 24, GROUND_Y - 56, fx + 24, GROUND_Y - 46), fill=(160, 160, 170))
    for k in range(-3, 4):
        d.line((fx, GROUND_Y - 70, fx + k * 8, GROUND_Y - 50), fill=(190, 225, 250))
    # тихий уголок слева: большое старое дерево и скамейка
    tree(d, 120, GROUND_Y + 4, 190, random.Random(25), (78, 138, 64), (52, 104, 52), (80, 54, 40))
    bench(d, 150, GROUND_Y + 6)
    # клумбы и фонари
    for lx in (560, 1440):
        lamp(d, lx, GROUND_Y + 6, 84)
    for fx2 in (760, 1240):
        d.ellipse((fx2 - 40, GROUND_Y - 8, fx2 + 40, GROUND_Y + 6), fill=(110, 80, 60))
        r2 = random.Random(fx2)
        for _ in range(40):
            px, py = fx2 + r2.randint(-36, 36), GROUND_Y + r2.randint(-10, 2)
            d.point((px, py), r2.choice([(240, 80, 90), (250, 210, 80), (250, 250, 250), (200, 110, 220)]))
    # киоск справа с холодильником напитков
    kx = 1720
    d.rectangle((kx, GROUND_Y - 80, kx + 120, GROUND_Y + 6), fill=(210, 190, 150))
    d.rectangle((kx - 8, GROUND_Y - 92, kx + 128, GROUND_Y - 78), fill=(60, 140, 120))
    for k in range(0, 136, 12):
        d.rectangle((kx - 8 + k, GROUND_Y - 78, kx - 2 + k, GROUND_Y - 72), fill=(240, 240, 230))
    d.rectangle((kx + 10, GROUND_Y - 64, kx + 70, GROUND_Y - 30), fill=(70, 80, 96))
    d.rectangle((kx, GROUND_Y - 30, kx + 80, GROUND_Y - 24), fill=(150, 110, 70))
    d.rectangle((kx + 84, GROUND_Y - 66, kx + 114, GROUND_Y + 4), fill=(200, 60, 60))
    d.rectangle((kx + 88, GROUND_Y - 62, kx + 110, GROUND_Y - 4), fill=(170, 220, 240))
    for sy in range(GROUND_Y - 56, GROUND_Y - 6, 12):
        d.line((kx + 88, sy, kx + 110, sy), fill=(120, 140, 150))
        for bx in range(kx + 90, kx + 108, 4):
            d.rectangle((bx, sy - 8, bx + 2, sy - 1), fill=random.Random(bx * sy).choice([(60, 30, 20), (230, 120, 40), (60, 140, 60)]))


    front, d = rgba(w)
    for x in list(range(0, 80, 7)) + list(range(w - 80, w, 7)) + [rnd.randrange(w) for _ in range(16)]:
        for k in range(5):
            d.line((x + k * 2, H, x + k * 2 + rnd.randint(-4, 4), H - rnd.randint(6, 18)), fill=rnd.choice([(60, 120, 50), (80, 150, 60)]))
    return {'sky': sky, 'mid': mid, 'ground': ground, 'front': front}


# ───────────────────────────── Праздник ─────────────────────────────
def party():
    w = 960
    W, w = w, pw(w, 0.3)
    sky, d = rgba(w)
    gradient(d, w, 0, H, (14, 18, 48), (60, 48, 100))
    stars(d, w, 170, 31, 260)
    d.ellipse((w - 150, 30, w - 118, 62), fill=(250, 244, 220))
    d.ellipse((w - 140, 28, w - 112, 58), fill=(26, 28, 62))
    mountains(d, w, 190, 80, (36, 40, 74), (150, 156, 190), 32, 70)

    w = pw(W, 0.75)
    mid, d = rgba(w)
    rnd = random.Random(33)
    for x in range(-20, w + 40, 70):
        tree(d, x + rnd.randint(-8, 8), GROUND_Y - 4, rnd.randint(110, 150), rnd, (40, 74, 60), (28, 54, 46))
    # гирлянды
    for y0 in (70, 100):
        pts = [(x, y0 + 18 * math.sin(x / 60) ** 2) for x in range(0, w, 4)]
        d.line(pts, fill=(30, 30, 30))
        for i, (x, y) in enumerate(pts[::4]):
            c = [(255, 220, 120), (255, 140, 140), (140, 220, 255), (200, 255, 140)][i % 4]
            d.ellipse((x - 2, y, x + 2, y + 4), fill=c)
            glow(d, (x - 5, y - 3, x + 5, y + 7), c, 50)
    for lx in range(80, w, 160):  # бумажные фонарики
        d.line((lx, 70, lx, 96), fill=(30, 30, 30))
        d.ellipse((lx - 9, 96, lx + 9, 118), fill=(250, 120, 80))
        glow(d, (lx - 16, 90, lx + 16, 124), (255, 160, 90), 50)
    w = W
    ground, d = rgba(w)
    d.rectangle((0, GROUND_Y, w, H), fill=(70, 98, 74))
    d.ellipse((60, GROUND_Y + 10, w - 60, H + 80), fill=(120, 110, 100))
    for y in range(GROUND_Y + 16, H, 10):
        for x in range(0, w, 18):
            d.rectangle((x + (y // 10 % 2) * 9, y, x + 16 + (y // 10 % 2) * 9, y + 8), outline=(104, 96, 88))
    d.rectangle((0, GROUND_Y, w, GROUND_Y + 8), fill=(70, 98, 74))
    for _ in range(140):  # конфетти по краям
        x = rnd.choice([rnd.randrange(0, 140), rnd.randrange(w - 140, w)])
        y = rnd.randrange(GROUND_Y + 10, H)
        d.rectangle((x, y, x + 1, y), fill=rnd.choice([(255, 90, 110), (255, 220, 90), (110, 200, 255), (150, 255, 140)]))

    # длинный стол
    tx0, tx1 = 300, 660
    d.rectangle((tx0, GROUND_Y - 30, tx1, GROUND_Y - 22), fill=(248, 248, 244))
    d.rectangle((tx0 + 4, GROUND_Y - 22, tx1 - 4, GROUND_Y - 2), fill=(230, 230, 226))
    for k in range(tx0 + 10, tx1 - 10, 24):
        d.line((k, GROUND_Y - 22, k - 2, GROUND_Y - 2), fill=(210, 210, 206))
    # торт со свечами
    cx = (tx0 + tx1) // 2
    d.rectangle((cx - 26, GROUND_Y - 52, cx + 26, GROUND_Y - 30), fill=(250, 220, 230))
    d.rectangle((cx - 18, GROUND_Y - 68, cx + 18, GROUND_Y - 52), fill=(250, 236, 240))
    d.line((cx - 26, GROUND_Y - 44, cx + 26, GROUND_Y - 44), fill=(220, 90, 120), width=2)
    for k in range(-14, 15, 7):
        d.rectangle((cx + k, GROUND_Y - 76, cx + k + 1, GROUND_Y - 68), fill=(120, 180, 240))
        d.ellipse((cx + k - 1, GROUND_Y - 81, cx + k + 2, GROUND_Y - 76), fill=(255, 210, 90))
    for gx in (tx0 + 30, tx0 + 70, tx1 - 60, tx1 - 30):  # подарки
        c = rnd.choice([(220, 70, 80), (70, 130, 220), (120, 200, 110), (240, 190, 70)])
        d.rectangle((gx, GROUND_Y - 46, gx + 18, GROUND_Y - 30), fill=c)
        d.rectangle((gx + 8, GROUND_Y - 46, gx + 10, GROUND_Y - 30), fill=(255, 240, 200))
    for bx in (tx0 - 20, tx1 + 20, 120, 850):  # шарики
        for k, c in enumerate([(230, 60, 70), (250, 210, 70), (70, 140, 230)]):
            x, y = bx + (k - 1) * 12, GROUND_Y - 100 - k * 8
            d.line((x, y + 14, bx, GROUND_Y - 30), fill=(200, 200, 200))
            d.ellipse((x - 7, y - 9, x + 7, y + 9), fill=c)
            d.point((x - 3, y - 4), (255, 255, 255))


    front, d = rgba(w)
    for x in list(range(0, 70, 8)) + list(range(w - 70, w, 8)):
        for k in range(4):
            d.line((x + k * 2, H, x + k * 2 + rnd.randint(-4, 4), H - rnd.randint(6, 16)), fill=(40, 70, 50))
    return {'sky': sky, 'mid': mid, 'ground': ground, 'front': front}


def main():
    os.makedirs(OUT, exist_ok=True)
    for name, fn in (('home', home), ('city', city), ('park', park), ('party', party)):
        for layer, im in fn().items():
            path = os.path.join(OUT, f'{name}_{layer}.png')
            im.save(path, optimize=True)
            print(path, im.size)


if __name__ == '__main__':
    main()
