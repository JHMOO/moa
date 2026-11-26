from PIL import Image, ImageDraw
SS=4
def glyph(d, s, fg, k=1.0):
    # coords on 1024 canvas, scaled by k about center
    def P(x,y): return ((512+(x-512)*k)*s, (512+(y-512)*k)*s)
    def L(v): return v*k*s
    sw=40
    # rounded square (ㅁ)
    x0,y0=P(165,350); x1,y1=P(485,674)
    d.rounded_rectangle([x0,y0,x1,y1], radius=L(64), outline=fg, width=int(L(sw)))
    # circle (ㅇ)
    cx,cy=P(692,512); r=L(168)
    d.ellipse([cx-r,cy-r,cx+r,cy+r], outline=fg, width=int(L(sw)))
    # check
    pts=[P(632,508),P(676,552),P(754,468)]
    w=int(L(36))
    d.line(pts, fill=fg, width=w, joint='curve')
    for p in (pts[0],pts[2]):
        d.ellipse([p[0]-w/2,p[1]-w/2,p[0]+w/2,p[1]+w/2], fill=fg)
def make(path, size, bg, fg, k=1.0):
    S=size*SS
    im=Image.new('RGBA',(S,S),bg)
    glyph(ImageDraw.Draw(im), S/1024, fg, k)
    im=im.resize((size,size), Image.LANCZOS)
    if bg[3]==255: im=im.convert('RGB')
    im.save(path)
BLUE=(44,127,249,255); WHITE=(255,255,255,255); CLEAR=(0,0,0,0)
PAPER=(250,249,246,255); DARK=(28,28,30,255)
make('icon.png',1024,PAPER,BLUE)                      # iOS light / default: 앱 라이트 배경 + 파란 로고
make('icon-dark.png',1024,DARK,WHITE)                 # iOS 다크: 앱 다크 배경(#1C1C1E) + 흰 로고
make('icon-tinted.png',1024,CLEAR,WHITE)              # iOS tinted (grayscale)
make('android-icon-foreground.png',1024,CLEAR,BLUE,k=0.7)
make('android-icon-monochrome.png',432,CLEAR,WHITE,k=0.7)
make('android-icon-background.png',512,PAPER,PAPER)
make('splash-icon.png',1024,CLEAR,BLUE,k=0.8)
make('favicon.png',64,PAPER,BLUE)
from PIL import ImageOps
def preview(bg,fgcol,path):
    fg=Image.new('RGBA',(1024,1024),CLEAR); glyph(ImageDraw.Draw(fg),1,fgcol,0.7)
    b=Image.new('RGBA',(1024,1024),bg); b.alpha_composite(fg)
    m=Image.new('L',(1024,1024),0); ImageDraw.Draw(m).rounded_rectangle([0,0,1023,1023],radius=230,fill=255)
    out=Image.new('RGBA',(1024,1024),(128,128,128,255)); out.paste(b,(0,0),m); return out.resize((300,300))
a=preview(PAPER,BLUE,None); d=preview(DARK,WHITE,None)
sheet=Image.new('RGB',(640,320),(128,128,128)); sheet.paste(a,(10,10)); sheet.paste(d,(330,10)); sheet.save('sheet-new.png')
