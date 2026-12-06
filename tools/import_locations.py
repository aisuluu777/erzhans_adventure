"""Нарисованные фоны локаций → слои игры (GAME/public/assets/locations/<id>_<слой>.webp).

    python3 tools/import_locations.py

Исходники — art-source/locations/:
  <id>_sky_src.*      небо и дальний план (непрозрачный, уже мира → медленный параллакс)
  <id>_ground_src.*   панорама во всю ширину мира; небо залито #FF00FF и вырезается
  home_src.*          комната целиком (один непрозрачный слой ground)
Все слои приводятся к высоте 1080 (высота мира в игре).
Для праздника ещё делается крупный план торта и координаты свечей (tools/cake.py).
"""
import glob, os, sys
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
from cut_magenta import key
from cake import erase_flames, build_closeup

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'art-source', 'locations')
GAME = os.path.join(ROOT, 'erzhans_adventure_update (1)')
OUT = os.path.join(GAME, 'public', 'assets', 'locations')
H = 1080
VIEW_W = 1920
SKY_SHARE = 0.55  # небо шире экрана на эту долю от запаса мира → медленный параллакс


def find(name):
    hits = glob.glob(os.path.join(SRC, name + '.*'))
    return hits[0] if hits else None


def to_height(im):
    return im.resize((round(im.width * H / im.height), H), Image.LANCZOS)


def save(im, name):
    # webp (с прозрачностью для ground): в 5–8 раз легче png — игра быстрее грузится в браузере
    im.save(os.path.join(OUT, name), quality=90, method=6)
    print(name, im.size, os.path.getsize(os.path.join(OUT, name)) // 1024, 'KB')


def main():
    os.makedirs(OUT, exist_ok=True)
    p = find('home_src')
    if p:
        save(to_height(Image.open(p).convert('RGB')), 'home_ground.webp')
    for loc in ('city', 'park', 'party'):
        ground = None
        p = find(f'{loc}_ground_src')
        if p:
            raw = Image.open(p)
            if loc == 'party':
                # огоньки свечей на торте — «живые» в игре, с фона их убираем
                full = key(erase_flames(raw))
                build_closeup(full, Image.open(find('party_sky_src')).convert('RGB'))
            else:
                full = key(raw)
            ground = to_height(full)
            save(ground, f'{loc}_ground.webp')
        p = find(f'{loc}_sky_src')
        if p:
            sky = to_height(Image.open(p).convert('RGB'))
            if ground and sky.width >= ground.width > VIEW_W:
                # небо не уже мира — обрезаем по центру, иначе не будет параллакса
                w = round(VIEW_W + SKY_SHARE * (ground.width - VIEW_W))
                x = (sky.width - w) // 2
                sky = sky.crop((x, 0, x + w, H))
            save(sky, f'{loc}_sky.webp')


if __name__ == '__main__':
    main()
