import sys, numpy as np
from PIL import Image, ImageFilter
from collections import deque

def mfilter(mask, k, mode):
    im = Image.fromarray((mask*255).astype(np.uint8))
    f = ImageFilter.MaxFilter(k) if mode == 'dil' else ImageFilter.MinFilter(k)
    return np.array(im.filter(f)) > 127

def label(mask):
    H, W = mask.shape
    lab = np.zeros((H, W), np.int32); n = 0; areas = [0]
    ys, xs = np.nonzero(mask)
    for y0, x0 in zip(ys, xs):
        if lab[y0, x0]: continue
        n += 1; lab[y0, x0] = n; q = deque([(y0, x0)]); c = 0
        while q:
            y, x = q.popleft(); c += 1
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    yy, xx = y+dy, x+dx
                    if 0 <= yy < H and 0 <= xx < W and mask[yy, xx] and not lab[yy, xx]:
                        lab[yy, xx] = n; q.append((yy, xx))
        areas.append(c)
    return lab, areas

def fill_holes(mask):
    H, W = mask.shape
    outside = np.zeros_like(mask); q = deque()
    for y in range(H):
        for x in (0, W-1):
            if not mask[y, x] and not outside[y, x]: outside[y, x] = True; q.append((y, x))
    for x in range(W):
        for y in (0, H-1):
            if not mask[y, x] and not outside[y, x]: outside[y, x] = True; q.append((y, x))
    while q:
        y, x = q.popleft()
        for dy, dx in ((1,0),(-1,0),(0,1),(0,-1)):
            yy, xx = y+dy, x+dx
            if 0 <= yy < H and 0 <= xx < W and not mask[yy, xx] and not outside[yy, xx]:
                outside[yy, xx] = True; q.append((yy, xx))
    return ~outside

def silhouette(img):
    sm = np.array(img.filter(ImageFilter.BoxBlur(1))).astype(int)   # tame JPEG noise
    L = sm.mean(2); sat = sm.max(2) - sm.min(2); br = sm[:, :, 2] - sm[:, :, 0]
    neutral = (sat < 14) & (br <= 1)                                 # neutral/warm greys, never blue-ish
    hist = np.bincount(L[neutral].astype(int).ravel(), minlength=256).astype(float)
    hist = np.convolve(hist, np.ones(9) / 9, 'same')
    t1 = int(hist.argmax())                                          # the two checker tones = two histogram peaks
    far = hist.copy(); far[max(0, t1-35):t1+36] = 0
    t2 = int(far.argmax())
    tones = sorted((t1, t2)); print('bg tones', tones, file=sys.stderr)
    bg = neutral & (((L >= tones[0] - 6) & (L <= tones[0] + 11)) | (abs(L - tones[1]) <= 16))
    sure = mfilter(bg, 7, 'ero')                          # only solid background blocks
    bg2 = mfilter(sure, 21, 'dil') & bg                    # regrow up to the edges
    fg = ~bg2
    fg = mfilter(mfilter(fg, 5, 'ero'), 5, 'dil')         # opening: drop grid lines / specks
    lab, areas = label(fg)
    big = np.zeros_like(fg)
    for i, ar in enumerate(areas):
        if i and ar >= 400: big |= lab == i
    near = mfilter(big, 21, 'dil')                        # keep detached boots/hands close to the body
    keep = big.copy()
    for i, ar in enumerate(areas):
        if i and ar >= 40 and (near & (lab == i)).any(): keep |= lab == i
    filled = fill_holes(keep)
    holes, hareas = label(filled & ~keep)                 # enclosed gaps (arm/torso): real bg stays empty
    for i, ar in enumerate(hareas):
        if ar > 120 and bg2[holes == i].mean() > 0.5 and L[holes == i].mean() > tones[0] + 25: filled &= holes != i
    # edge band: drop checker "smudge" greys (between the two tones) hugging the outline
    band = filled & ~mfilter(filled, 21, 'ero')
    mid = neutral & (L > tones[0] + 14) & (L < tones[1] - 18)
    mid = mfilter(mfilter(mid, 3, 'ero'), 5, 'dil') & neutral & (L > tones[0] + 14) & (L < tones[1] - 18)
    filled &= ~(band & mid)
    filled = mfilter(mfilter(filled, 3, 'ero'), 3, 'dil')
    lab, areas = label(filled)
    out = np.zeros_like(filled)
    for i, ar in enumerate(areas):
        if i and ar >= 150: out |= lab == i
    return out

if __name__ == '__main__':
    src, dst = sys.argv[1], sys.argv[2]
    im = Image.open(src).convert('RGB'); rgb = np.array(im)
    sil = silhouette(im)
    out = np.dstack([rgb, (sil*255).astype(np.uint8)])
    Image.fromarray(out, 'RGBA').save(dst)
    prev = rgb.copy(); prev[~sil] = (255, 0, 255)
    Image.fromarray(prev).save(dst.replace('.png', '_prev.png'))
