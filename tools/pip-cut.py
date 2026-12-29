# Cuts Pip's top-down frames out of the Flow sheets into assets/pip/pip-sprite.webp (frames: walk1-8, idle, twitch, card, dot, stamp, wave, asleep). Usage: python tools/pip-cut.py OUTDIR (needs Pillow)
import sys, statistics
from PIL import Image, ImageDraw, ImageFilter, features
SRC='/Users/lit/withfocus/focus/docs/brand/mascot/'   # pip-topdown-walk.png and pip-topdown-poses.png
OUT=sys.argv[1]
BOX=104          # 2x frame size (52px on screen)
BODY=58          # 2x body length, head to abdomen (29px on screen)
def cells(sheet, xs, rows, half):
    im=Image.open(SRC+sheet).convert('RGB')
    return [(im.crop((max(14,x-half),y0,min(im.width-16,x+half),y1))) for (y0,y1) in rows for x in xs]
walk=cells('pip-topdown-walk.png',[157,509,950,1311],[(92,348),(452,708)],150)
poses=cells('pip-topdown-poses.png',[222,565,905,1248],[(48,354),(418,748)],160)
def cutout(c):
    w,h=c.size; bg=(245,241,229)
    f=c.copy(); S=(255,0,255)
    for xy in [(0,0),(w-1,0),(0,h-1),(w-1,h-1),(w//2,0),(w//2,h-1),(0,h//2),(w-1,h//2)]:
        if max(abs(a-b) for a,b in zip(f.getpixel(xy),bg))<12: ImageDraw.floodfill(f,xy,S,thresh=10)
    src=c.load(); fp=f.load(); a=Image.new('L',(w,h)); ap=a.load()
    for y in range(h):
        for x in range(w):
            if fp[x,y]==S: continue
            d=max(abs(p-q) for p,q in zip(src[x,y],bg))
            ap[x,y]=max(0,min(255,int((d-4)/14*255)))
    a=a.filter(ImageFilter.GaussianBlur(.7))
    o=c.convert('RGBA'); o.putalpha(a); return o
def body(o):
    m=o.getchannel('A').point(lambda v:255 if v>200 else 0).filter(ImageFilter.MinFilter(13))
    return m.getbbox()
frames=[cutout(c) for c in walk+poses]
bbs=[body(o) for o in frames]
hw=statistics.median(b[3]-b[1] for b in bbs[:8]); hp=statistics.median(b[3]-b[1] for i,b in enumerate(bbs[8:]) if i not in (6,7))
names=['walk1','walk2','walk3','walk4','walk5','walk6','walk7','walk8','idle','twitch','card','dot','stamp','wave','mid45','asleep']
keep=[n for n in names if n!='mid45']
sheet=Image.new('RGBA',(BOX*len(keep),BOX))
k=0
for i,(o,b,n) in enumerate(zip(frames,bbs,names)):
    if n=='mid45': continue
    sc=BODY/(hw if i<8 else hp)
    cx=(b[0]+b[2])/2; cy=(b[1]+b[3])/2
    o2=o.resize((round(o.width*sc),round(o.height*sc)),Image.LANCZOS)
    cx*=sc; cy*=sc
    fr=Image.new('RGBA',(BOX,BOX))
    fr.paste(o2,(round(BOX/2-cx),round(BOX/2-cy)),o2)
    sheet.paste(fr,(k*BOX,0)); fr.save(f'{OUT}/f-{n}.png'); k+=1
print('webp',features.check('webp'), 'frames',keep)
sheet.save(OUT+'/pip-sprite.webp',quality=90,method=6)
sheet.save(OUT+'/pip-sprite.png',optimize=True)
prev=Image.new('RGBA',sheet.size,(247,245,240,255)); prev.alpha_composite(sheet); prev.convert('RGB').save(OUT+'/preview.png')
big=prev.resize((sheet.width*2,sheet.height*2),Image.NEAREST); big.save(OUT+'/preview2x.png')
