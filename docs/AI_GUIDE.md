# Инструкция: картинки и музыка для Erzhan's Adventure

Картинки — **krea.ai**. Музыка — **suno.com**.
Готовые файлы — ZIP в чат с Claude. Имена файлов — как указано в задачах.

## Общие правила

1. К каждой генерации прикладывать референс: локации → `room.jpeg` (ваша комната), персонажи и предметы → спрайт Эржана.
2. Нет прозрачности → фон **сплошной `#FF00FF`** (маджента). Никакой шахматки.
3. Не нажимать Upscale / Enhance / Remove background.
4. Брак → перегенерировать: люди/животные на фонах, надписи, размытие, другой стиль, розовые полупрозрачные края.

## Какая модель для чего

**Бесплатный вариант** (основной):

| № | Задача | Где | Запасной |
|---|---|---|---|
| 1 | Локации (мастер) | Google AI Studio (aistudio.google.com), модель с «Image» / Nano Banana, формат 21:9 | приложение Gemini |
| 2 | Слои локаций | **не делать** — вырезает Claude | — |
| 3 | Починка старых спрайтов | **сначала Claude**; если не выйдет — приложение Gemini | — |
| 4 | Новые персонажи | приложение Gemini | ChatGPT / Microsoft Copilot (бесплатно) |
| 5 | Портрет Рассказчицы | приложение Gemini | ChatGPT / Copilot |
| 6 | Предметы | приложение Gemini | ChatGPT / Copilot |
| 7 | Музыка | Suno, бесплатный тариф | — |

Платный вариант (Krea): 1 → Nano Banana, 2–3 → Flux Kontext, 4–6 → GPT Image.

---

## 1. Локации — мастер

Модель: **Nano Banana**. Формат: самый широкий (21:9, иначе 16:9). Разрешение: максимум. Референс: комната.
Четыре локации — один шаблон, меняется только блок `MIDGROUND` + `SCENE`.

```
Detailed pixel art background for a 2D side-view adventure game, in EXACTLY the same art style,
pixel density, palette, lighting mood and level of detail as the attached reference image.

CAMERA: side view at eye level with a slight high angle (about 15°), same camera as the reference.
Wide panoramic composition. Horizon line at about 55–60% from the top.

DEPTH PLANES (keep them clearly separated):
1. Sky at the top, calm.
2. Far background: distant mountains or skyline, low contrast.
3. Midground: {MIDGROUND}, standing BEHIND the walkable ground, never overlapping it.
4. Walkable ground: a wide flat continuous strip across the ENTIRE width, occupying the bottom
   30–35% of the image, mostly empty, the path continues off the left and right edges.
5. Foreground: only a few small grass tufts / leaves / a branch touching the bottom edge and
   bottom corners. Do NOT cover the middle of the walkable strip.

SCALE: an adult person standing on the walkable strip would be about 40% of the image height.

SCENE: {SCENE}

RULES: no people, no characters, no animals, no text, no letters, no logos, no signs with writing,
no UI, no frame, no watermark, no depth-of-field blur, no vignette, no fog over the walkable strip.
Crisp pixels, clean pixel-art shading, light from the left.
```

**forest_master.png**
```
MIDGROUND: dense tall pine and birch trees, mossy rocks
SCENE: calm forest clearing at dusk in the mountains of Kyrgyzstan. A small stream in the far
background. On the right side of the walkable strip a large EMPTY grassy clearing big enough for a
big dragon to sit. Along the strip, natural hiding spots: a hollow fallen log, a pile of rocks,
a dense bush, an old tree stump with roots. Warm last sunlight between the trees.
```

**city_master.png**
```
MIDGROUND: a row of Soviet-era panel apartment buildings with warm lit windows, small shops on the
ground floors, trees along the sidewalk, snowy mountains far behind, like Bishkek
SCENE: cozy evening street of a Central Asian city. The walkable strip is a wide clean sidewalk.
Along it: a tall street lamp post on the left third, a bus stop shelter in the middle, a small
grocery store front with a door and a window on the right third (blank sign, no text), two empty
public trash bins, a bench. Overhead wires between poles. Street lights turning on.
```

**park_master.png**
```
MIDGROUND: big leafy trees, a fountain behind the path, mountains above the trees
SCENE: green city park in the evening. The walkable strip is a long paved alley with room for
6 people standing far apart. Left end: a quiet corner with a single bench under a big old tree.
Middle: flowerbeds and a lamp post. Right end: a small street kiosk with a counter and a drinks
fridge (no text). Warm lamps, soft evening light.
```

**party_master.png**
```
MIDGROUND: trees with string lights, garlands and paper lanterns, mountains under a starry night sky
SCENE: night birthday party in a park square. Behind the walkable strip: a long table with a white
tablecloth, a big birthday cake with candles, gifts and balloons. The walkable strip is a wide open
square with a lot of EMPTY space in the middle for about 12 people in a semicircle.
Warm festive lights, confetti on the ground only near the edges.
```

Нужна локация длиннее → тот же мастер в **Nano Banana**:
```
Extend this image to the right, continuing the same scene seamlessly: same horizon, same walkable
strip, same style and lighting. Keep the existing part identical.
```

---

## 2. Слои локаций

Модель: **Flux Kontext**. Приложить мастер. Для каждой локации — 4 файла (`forest_` → `city_`, `park_`, `party_`).
Минимум, если нет времени: только **…_front.png**.

**forest_sky.png**
```
Edit the attached image. Keep ONLY the sky and the distant mountains. Remove everything closer and
naturally continue the sky and mountains in their place. Same image size, same positions, same style.
```

**forest_mid.png** — в скобках перечислить, что в середине (деревья / дома / фонтан):
```
Edit the attached image. Keep ONLY the midground elements (trees, rocks) exactly as they are, same
positions and size. Replace EVERYTHING else with flat solid #FF00FF magenta. Hard clean edges, no glow,
no haze, no shadows on the magenta.
```

**forest_ground.png**
```
Edit the attached image. Remove ONLY the small foreground elements at the bottom edge and corners
(grass tufts, leaves, branches) and naturally continue the ground behind them. Keep everything else
identical. Same image size.
```

**forest_front.png**
```
Edit the attached image. Keep ONLY the small foreground elements touching the bottom edge and corners
(grass tufts, leaves, branches) exactly as they are, same positions and size. Replace EVERYTHING else
with flat solid #FF00FF magenta. Hard clean edges, no glow, no transparency, no shadows on the magenta.
```

---

## 3. Починка старых спрайтов

Модель: **Flux Kontext**. Приложить старый файл из репозитория.

| Исходник | Результат |
|---|---|
| `characters/Erzhan/Erzhan-sprite-sheet.jpeg` | `erzhan_sheet.png` |
| `characters/Erzhan/Elhan/Elhan-sprite-sheet.jpeg` | `elhan_sheet.png` |
| `characters/Erzhan/Elhan/Elhan-sprite.jpeg` | `elhan_idle.png` |
| `characters/ramazan/…bnb7lh….jpeg` (лист) | `ramazan_sheet.png` |
| `characters/ramazan/…axs5jd….jpeg` (5 фигур) | `ramazan_idle.png` |

```
Replace the checkerboard background with a perfectly flat solid #FF00FF magenta background.
Do not change the characters at all: same pixels, same poses, same positions, same frame layout.
```

---

## 4. Новые персонажи (стоят на месте, только idle)

Модель: **GPT Image**. Приложить спрайт Эржана (`Erzhan-sprite.jpeg`).
Файлы: `toothless_idle.png`, `levi_idle.png`, `spiderman_idle.png`.

```
Pixel art character sprite sheet in exactly the same art style, detail level, proportions and
camera angle as the attached reference. Character: {CHARACTER}.
One row of 4 frames, subtle idle breathing animation, facing the viewer, full body,
identical size and alignment in every frame, evenly spaced, frames not touching.
Transparent background (real PNG alpha), no checkerboard. If transparency is not possible:
flat solid #FF00FF magenta background. No shadows, no text, no grid.
```

`{CHARACTER}`:
- `Toothless, the black Night Fury dragon from How to Train Your Dragon, sitting, big green eyes`
- `Levi Ackerman from Attack on Titan in Survey Corps uniform with green cloak, arms crossed, annoyed face`
- `Spider-Man in the classic red and blue suit, friendly pose`

---

## 5. Портрет Рассказчицы (окошко в углу)

Модель: **GPT Image**. Приложить `characters/story-teller/Story-teller.jpeg`. Файл: `narrator_portrait.png`.

```
Pixel art bust portrait (head and shoulders) of the attached character, same face, hair, clothes,
style and colors. One row of 3 frames: neutral, talking with mouth open, eyes closed (blink).
Identical size and alignment, frames not touching. Transparent background (real PNG alpha),
otherwise flat solid #FF00FF magenta. No text.
```

---

## 6. Предметы

Модель: **GPT Image**. Приложить `Erzhan-sprite.jpeg` (для стиля). Файл: `items.png`.

```
Pixel art game item icons, same art style and detail as the attached reference, arranged in a grid
with lots of empty space between them, each item separate and not touching:
a bottle of cola; a torn notebook page with handwritten phone numbers; two hot dogs;
a black plastic gym pass card; a glowing blue crystal; a gold coin; a small toy (wooden toy dragon);
a crumpled paper ball; an empty can; a banana peel; a plastic bag; a dirty sock;
a red balloon; a yellow balloon; a blue balloon; a wrapped gift box.
Transparent background (real PNG alpha), otherwise flat solid #FF00FF magenta.
No text, no shadows, no grid lines.
```

---

## 7. Музыка

Сервис: **Suno**. Режим Custom, включить **Instrumental**. Длина 1,5–2 минуты. Файлы `.mp3`.

| Файл | Style of Music |
|---|---|
| `music_home.mp3` | `lo-fi chiptune, cozy evening, soft piano, warm, calm, loopable, instrumental` |
| `music_forest.mp3` | `chiptune ambient, mysterious forest, flute, gentle, calm, loopable, instrumental` |
| `music_city.mp3` | `chiptune, upbeat city evening, light funk bass, cheerful, loopable, instrumental` |
| `music_park.mp3` | `lo-fi chiptune, warm friendly, acoustic guitar, happy, loopable, instrumental` |
| `music_party.mp3` | `festive chiptune pop, birthday celebration, joyful, uplifting` (со словами — текст напишет Claude) |

---

## Что прислать в чат

1. `forest_*`, `city_*`, `park_*`, `party_*` (мастер + слои)
2. `erzhan_sheet`, `elhan_sheet`, `elhan_idle`, `ramazan_sheet`, `ramazan_idle`
3. `toothless_idle`, `levi_idle`, `spiderman_idle`, `narrator_portrait`
4. `items.png`
5. `music_*.mp3`
6. Текстом: слова Рамазана, кто проводит в парк, ваша финальная речь, **секретный код и приглашение (только в чат)**.
