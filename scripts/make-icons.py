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
DBLUE=(76,147,255,255); DARK=(17,17,17,255)
make('icon.png',1024,BLUE,WHITE)                      # iOS light / default
make('icon-dark.png',1024,CLEAR,DBLUE)                # iOS 18 dark (transparent, system adds dark bg)
make('icon-tinted.png',1024,CLEAR,WHITE)              # iOS 18 tinted (grayscale)
make('android-icon-foreground.png',1024,CLEAR,WHITE,k=0.7)  # adaptive safe zone
make('android-icon-monochrome.png',432,CLEAR,WHITE,k=0.7)
make('android-icon-background.png',512,BLUE,BLUE)
make('splash-icon.png',1024,CLEAR,BLUE,k=0.8)
make('favicon.png',64,BLUE,WHITE)
make('preview-dark.png',1024,DARK,DBLUE)              # how dark icon looks on device
# adaptive preview: circle mask
fg=Image.open('android-icon-foreground.png'); bgim=Image.new('RGBA',(1024,1024),BLUE); bgim.alpha_composite(fg)
m=Image.new('L',(1024,1024),0); ImageDraw.Draw(m).ellipse([0,0,1023,1023],fill=255)
out=Image.new('RGBA',(1024,1024),(250,249,246,255)); out.paste(bgim,(0,0),m); out.save('preview-android.png')
