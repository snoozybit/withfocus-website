# Cuts Pip's frames out of the Flow sheets into assets/pip/pip-sprite.webp, one row of square frames.
# Sheets (focus/docs/brand/mascot): pip-cute-walk-4dir.png (walk up, down, side; 4 each) and
# pip-cute-idle-v2.png (12 idle moments). Labels are cropped off; the flat background becomes transparent
# with a soft edge (side walk frames all face right; idle moments face left); props that belong to a pose (sparkles, cup, card, dot, zzz) stay.
# Usage: python tools/pip-cut.py OUTDIR   (needs Pillow). Prints the frame order.
import sys, statistics
from PIL import Image, ImageDraw, ImageFilter
SRC = '/Users/lit/withfocus/focus/docs/brand/mascot/'
OUT = sys.argv[1]
BOX = 112          # frame size at 2x (56px on screen)
SCALE = .66        # sheet px -> 2x px (Pip is about 120px tall on the sheets -> about 40px on screen)
FEET = 100         # where the feet stand in a frame (2x px from the top)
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
def body(o):        # the thick part of Pip (legs, antennae and small props eroded away)
    m = o.getchannel('A').point(lambda v: 255 if v > 200 else 0).filter(ImageFilter.MinFilter(11))
    return m.getbbox(), o.getchannel('A').point(lambda v: 255 if v > 90 else 0).getbbox()
frames = walk + idle
sheet = Image.new('RGBA', (BOX * len(frames), BOX))
for k, (n, c) in enumerate(frames):
    o = cutout(c)
    if n == 'side1': o = o.transpose(Image.FLIP_LEFT_RIGHT)   # side1 faces left on the sheet; side2-4 face right
    (b, full) = body(o)
    o = o.resize((round(o.width * SCALE), round(o.height * SCALE)), Image.LANCZOS)
    cx = (b[0] + b[2]) / 2 * SCALE; fy = full[3] * SCALE         # centred on the body, standing on its lowest point
    fr = Image.new('RGBA', (BOX, BOX)); fr.paste(o, (round(BOX / 2 - cx), round(FEET - fy)), o)
    sheet.paste(fr, (k * BOX, 0))
print('frames', [n for n, _ in frames])
sheet.save(OUT + '/pip-sprite.webp', quality=90, method=6)
prev = Image.new('RGBA', sheet.size, (247, 245, 240, 255)); prev.alpha_composite(sheet); prev.convert('RGB').save(OUT + '/preview.png')
