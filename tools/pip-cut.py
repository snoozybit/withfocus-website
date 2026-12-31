# Cuts Peep's frames out of the Flow sheets into assets/pip/pip-sprite.webp, one row of square frames.
# Sheets (focus/docs/brand/mascot): pip-cute-walk-4dir.png (walk up, down, side; 4 each) and
# pip-cute-idle-v2.png (12 idle moments). Labels are cropped off; the flat background becomes transparent
# with a soft edge (side walk frames all face right; idle moments face left); props that belong to a pose (sparkles, cup, card, dot, zzz) stay.
# Usage: python tools/pip-cut.py OUTDIR   (needs Pillow). Prints the frame order.
import sys, statistics
from PIL import Image, ImageDraw, ImageFilter
SRC = '/Users/lit/withfocus/focus/docs/brand/mascot/'
OUT = sys.argv[1]
BOX = 88           # frame size at 2x (44px on screen)
SCALE = .515       # sheet px -> 2x px (Peep is about 120px tall on the sheets -> about 31px on screen)
FEET = 79          # where the feet stand in a frame (2x px from the top)
# Walk frames kept per direction: Flow drew each frame a little differently, so the ones whose head and body
# are far off the first frame are left out (down3 and down4 turn the head; side1 was drawn facing left).
KEEP = ['up1', 'up2', 'up3', 'up4', 'down1', 'down2', 'side2', 'side3', 'side4']
XS = [155, 385, 617, 851]
def cells(sheet, rows, names):
    im = Image.open(SRC + sheet).convert('RGB')
    out = []
    for r, (y0, y1) in enumerate(rows):
        for c, x in enumerate(XS):
            out.append((names[r * 4 + c], im.crop((x - 112, y0, x + 112, y1))))
    return out
walk = cells('pip-cute-walk-4dir.png', [(76, 211), (238, 370), (396, 529)],
             [f'up{i}' for i in range(1, 5)] + [f'down{i}' for i in range(1, 5)] + [f'side{i}' for i in range(1, 5)])
idle = cells('pip-cute-idle-v2.png', [(72, 211), (236, 370), (393, 527)],
             ['idle', 'blink', 'wave', 'curious', 'yawn', 'cleaning', 'sip', 'joy', 'peek', 'hop', 'hug', 'asleep'])
def cutout(c):
    w, h = c.size
    px = [c.getpixel(p) for p in [(1, 1), (w - 2, 1), (1, h - 2), (w - 2, h - 2)]]
    bg = tuple(statistics.median(p[i] for p in px) for i in range(3))
    f = c.copy(); S = (255, 0, 255)
    for xy in [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1), (w // 2, 0), (0, h // 2), (w - 1, h // 2)]:
        if max(abs(a - b) for a, b in zip(f.getpixel(xy), bg)) < 12: ImageDraw.floodfill(f, xy, S, thresh=9)
    src = c.load(); fp = f.load(); a = Image.new('L', (w, h)); ap = a.load()
    for y in range(h):
        for x in range(w):
            if fp[x, y] == S: continue
            d = max(abs(p - q) for p, q in zip(src[x, y], bg))
            ap[x, y] = max(0, min(255, int((d - 4) / 14 * 255)))
    a = a.filter(ImageFilter.GaussianBlur(.6))
    o = c.convert('RGBA'); o.putalpha(a); return o
def body(o):        # the thick part of Peep (legs, antennae and small props eroded away)
    m = o.getchannel('A').point(lambda v: 255 if v > 200 else 0).filter(ImageFilter.MinFilter(11))
    return m.getbbox(), o.getchannel('A').point(lambda v: 255 if v > 90 else 0).getbbox()
from PIL import ImageChops, ImageStat
def feat(o):        # Peep's shading on black, for matching
    bg = Image.new('RGBA', o.size, (0, 0, 0, 255)); bg.alpha_composite(o); return bg.convert('L')
def shift(o, s, dx, dy, cx, cy):   # scale by s about (cx, cy), then move by (dx, dy)
    r = o.resize((round(o.width * s), round(o.height * s)), Image.BICUBIC)
    out = Image.new('RGBA', o.size); out.paste(r, (round(cx - cx * s + dx), round(cy - cy * s + dy)), r); return out
def steady(fs):     # lines every walk frame up with the first on the head and thorax, so only legs and antennae move
    ref = fs[0][1]; b = body(ref)[0]; hb = (b[0] - 4, b[1] - 4, b[2] + 4, b[1] + int((b[3] - b[1]) * .5))
    rf = feat(ref).crop(hb); cx = (hb[0] + hb[2]) / 2; cy = (hb[1] + hb[3]) / 2
    err = lambda o, s, dx, dy: ImageStat.Stat(ImageChops.difference(feat(shift(o, s, dx, dy, cx, cy)).crop(hb), rf)).mean[0]
    out = [fs[0]]
    for n, o in fs[1:]:
        best = min((err(o, s, dx, dy), s, dx, dy) for s in [.9 + .02 * i for i in range(11)] for dx in range(-14, 15, 2) for dy in range(-14, 15, 2))
        _, s, x0, y0 = best = min((err(o, best[1], dx, dy), best[1], dx, dy) for dx in range(best[2] - 2, best[2] + 3) for dy in range(best[3] - 2, best[3] + 3))
        print(f'  {n}: scale {s:.2f}, moved {x0},{y0}')
        out.append((n, shift(o, s, x0, y0, cx, cy)))
    return out
cut = {}
for d in ('up', 'down', 'side'):
    fs = [(n, cutout(c)) for n, c in walk if n.startswith(d) and n in KEEP]
    for i, (n, o) in enumerate(steady(fs)): cut[n] = (o, fs[0][1])   # placed like the direction's first frame
for n, c in idle: o = cutout(c); cut[n] = (o, o)
frames = [(n, None) for n in KEEP] + idle
sheet = Image.new('RGBA', (BOX * len(frames), BOX))
for k, (n, _) in enumerate(frames):
    o, anchor = cut[n]
    (b, full) = body(anchor)
    o = o.resize((round(o.width * SCALE), round(o.height * SCALE)), Image.LANCZOS)
    cx = (b[0] + b[2]) / 2 * SCALE; fy = full[3] * SCALE         # centred on the body, standing on its lowest point
    fr = Image.new('RGBA', (BOX, BOX)); fr.paste(o, (round(BOX / 2 - cx), round(FEET - fy)), o)
    sheet.paste(fr, (k * BOX, 0))
print('frames', [n for n, _ in frames])
sheet.save(OUT + '/pip-sprite.webp', quality=90, method=6)
prev = Image.new('RGBA', sheet.size, (247, 245, 240, 255)); prev.alpha_composite(sheet); prev.convert('RGB').save(OUT + '/preview.png')
