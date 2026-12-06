"""Переносит готовые листы персонажей в игру (папка GAME) под игровыми именами
и обновляет их размеры в GAME/src/data/characters.js. Остальные персонажи игры не трогаются.

    python3 tools/build_characters.py && python3 tools/export_to_game.py
"""
import json, os, re, shutil

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GAME = os.path.join(ROOT, 'erzhans_adventure_update (1)')
SRC = os.path.join(ROOT, 'public', 'assets', 'characters')
DST = os.path.join(GAME, 'public', 'assets', 'characters')

# имя листа здесь → имя в игре
MAP = {
    'erzhan_hd': 'erzhan',
    'alibek_npc': 'alibek',
    'ramazan_npc': 'ramazan',
    'sanayat_npc': 'sanayat',
    'gulmyrza_npc': 'gulmyrza',
    'narrator_npc': 'storyteller',
}


def read_meta(path):
    text = open(path, encoding='utf-8').read()
    return json.loads(re.search(r'CHAR_META = (\{.*\});', text, re.S).group(1))


def main():
    ours = read_meta(os.path.join(ROOT, 'src', 'data', 'characters.js'))
    game_js = os.path.join(GAME, 'src', 'data', 'characters.js')
    meta = read_meta(game_js)
    for src, dst in MAP.items():
        shutil.copyfile(os.path.join(SRC, f'{src}.png'), os.path.join(DST, f'{dst}.png'))
        meta[dst] = ours[src]
        print(src, '->', dst, ours[src]['type'], ours[src]['frameWidth'], ours[src]['frameHeight'])
    js = (
        '// Сгенерировано: tools/build_characters.py + tools/export_to_game.py (в корне репозитория) — не править руками.\n'
        '// type walk: 7 колонок (стоя + 6 кадров ходьбы) × 4 строки (вниз, вверх, вправо, влево).\n'
        '// type idle: одна строка из frames кадров (персонаж стоит на месте).\n'
        '// type npc: кадры 0..idleFrames-1 — дыхание, turn[направление] — кадр, повёрнутый к собеседнику.\n'
        f'export const CHAR_META = {json.dumps(meta, indent=2, ensure_ascii=False)};\n'
    )
    open(game_js, 'w', encoding='utf-8').write(js)


if __name__ == '__main__':
    main()
