import sys, json, os, numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
from cutout_checkerboard import silhouette, mfilter, label

def process(src, outdir, name, min_area=3000):
    os.makedirs(outdir, exist_ok=True)
    im = Image.open(src).convert('RGB'); rgb = np.array(im)
    sil = silhouette(im)
    sil = mfilter(sil, 3, 'ero')
    closed = mfilter(mfilter(sil, 5, 'dil'), 5, 'ero')      # close tiny notches, per frame only                           # 1px: drop edge mix of checker colour
    core = mfilter(mfilter(sil, 9, 'ero'), 9, 'dil')        # cut thin bridges between neighbouring frames
    lab, areas = label(core)
    boxes = []
    for i, ar in enumerate(areas):
        if i and ar >= min_area:
            ys, xs = np.nonzero(lab == i)
            boxes.append(dict(id=i, x0=xs.min(), x1=xs.max()+1, y0=ys.min(), y1=ys.max()+1))
    # rows: cluster by vertical centre of mass of the bottom edge
    boxes.sort(key=lambda b: b['y1']); rows = []
    for b in boxes:
        if rows and abs(b['y1'] - np.median([r['y1'] for r in rows[-1]])) < 60: rows[-1].append(b)
        else: rows.append([b])
    rows = [sorted(r, key=lambda b: b['x0']) for r in rows]
    H_all = max(b['y1']-b['y0'] for r in rows for b in r)
    manifest = {'source': os.path.basename(src), 'rows': []}
    for ri, r in enumerate(rows):
        n = len(r); cx = np.array([(b['x0']+b['x1'])/2 for b in r])
        if n > 1:
            k, c = np.polyfit(np.arange(n), cx, 1); cx = c + k*np.arange(n); pitch = abs(k)
        else: pitch = r[0]['x1']-r[0]['x0']
        hmax = max(b['y1']-b['y0'] for b in r); wmax = max(b['x1']-b['x0'] for b in r)
        fw = int(max(pitch, wmax)) + 8; fh = hmax + 8
        base = max(b['y1'] for b in r)                      # common feet line for the row
        strip = np.zeros((fh, fw*n, 4), np.uint8)
        for i, b in enumerate(r):
            x0 = int(round(cx[i] - fw/2)); y0 = base + 4 - fh
            crop = np.zeros((fh, fw, 4), np.uint8)
            own = np.zeros((fh, fw), bool)
            for yy in range(fh):
                sy = y0 + yy; xa, xb = max(0, x0), min(rgb.shape[1], x0+fw)
                if 0 <= sy < rgb.shape[0] and xb > xa: own[yy, xa-x0:xb-x0] = lab[sy, xa:xb] == b['id']
            grown = mfilter(own, 13, 'dil')
            for yy in range(fh):
                sy = y0 + yy; xa, xb = max(0, x0), min(rgb.shape[1], x0+fw)
                if 0 <= sy < rgb.shape[0] and xb > xa: own[yy, xa-x0:xb-x0] = closed[sy, xa:xb] & grown[yy, xa-x0:xb-x0]
            for yy in range(fh):
                sy = y0 + yy
                if not 0 <= sy < rgb.shape[0]: continue
                xa, xb = max(0, x0), min(rgb.shape[1], x0+fw)
                if xb <= xa: continue
                m = own[yy, xa-x0:xb-x0]
                crop[yy, xa-x0:xb-x0, :3] = rgb[sy, xa:xb]
                crop[yy, xa-x0:xb-x0, 3] = m * 255
            strip[:, i*fw:(i+1)*fw] = crop
        fn = f'{name}_row{ri+1}.png'
        Image.fromarray(strip, 'RGBA').save(os.path.join(outdir, fn))
        manifest['rows'].append(dict(file=fn, frames=int(n), frameWidth=int(fw), frameHeight=int(fh)))
    json.dump(manifest, open(os.path.join(outdir, f'{name}.json'), 'w'), indent=1)
    return manifest

if __name__ == '__main__':
    print(json.dumps(process(sys.argv[1], sys.argv[2], sys.argv[3]), indent=1))
