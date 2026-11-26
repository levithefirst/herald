import math, sys, os
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
OUT="/home/user/herald/public/brand"
FONT=sys.argv[1]

def rounded_poly(pts, radii):
    n=len(pts); d=""
    for i in range(n):
        p0=pts[i-1]; p1=pts[i]; p2=pts[(i+1)%n]; r=radii[i]
        def unit(a,b):
            dx,dy=b[0]-a[0],b[1]-a[1]; l=math.hypot(dx,dy); return dx/l,dy/l
        u1=unit(p1,p0); u2=unit(p1,p2)
        a=(p1[0]+u1[0]*r, p1[1]+u1[1]*r); b=(p1[0]+u2[0]*r, p1[1]+u2[1]*r)
        d += ("M" if i==0 else "L") + f"{a[0]:.1f} {a[1]:.1f}Q{p1[0]:.1f} {p1[1]:.1f} {b[0]:.1f} {b[1]:.1f}"
    return d+"Z"

LEAF=rounded_poly([(296,238),(727,337),(727,918),(296,1012)],[44,14,14,44])
JAMB=rounded_poly([(778,335),(907,314),(907,952),(778,929)],[14,22,22,14])
CX,CY,R,RING=729,643,135,148

def mark(door, seal, uid):
    return (f'<mask id="m{uid}" maskUnits="userSpaceOnUse" x="0" y="0" width="1254" height="1254">'
            f'<rect width="1254" height="1254" fill="#fff"/><circle cx="{CX}" cy="{CY}" r="{RING}" fill="#000"/></mask>'
            f'<g mask="url(#m{uid})" fill="{door}"><path d="{LEAF}"/><path d="{JAMB}"/></g>'
            f'<circle cx="{CX}" cy="{CY}" r="{R}" fill="{seal}"/>')

# mark bbox approx x 296..907 y 238..1012 ; square viewBox centered
def icon_svg(door, seal, uid, title):
    s=900; cx=(296+907)/2; cy=(238+1012)/2
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{cx-s/2:.0f} {cy-s/2:.0f} {s} {s}" role="img" aria-labelledby="t{uid}">'
            f'<title id="t{uid}">{title}</title><metadata>Herald mark, vectorized from public/brand/herald-logo.png supplied by levithefirst.</metadata>'
            + mark(door,seal,uid) + '</svg>\n')

font=TTFont(FONT); gs=font.getGlyphSet(); cmap=font.getBestCmap(); upm=font['head'].unitsPerEm
hmtx=font['hmtx']; capH=font['OS/2'].sCapHeight
def word_paths(text, size, tracking):
    # returns path d (y-down) with baseline at y=capheight*scale, width
    sc=size/upm; x=0; d=""
    for ch in text:
        g=cmap[ord(ch)]; pen=SVGPathPen(gs)
        tp=TransformPen(pen,(sc,0,0,-sc,x,capH*sc)); gs[g].draw(tp); d+=pen.getCommands()
        x+=hmtx[g][0]*sc + tracking*size
    return d, x - tracking*size, capH*sc

def wordmark_svg(color, uid):
    d,w,h=word_paths("HERALD",100,0.08)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.0f} {h:.0f}" role="img" aria-labelledby="t{uid}"><title id="t{uid}">Herald</title>'
            f'<metadata>HERALD wordmark, Source Serif 4 SemiBold outlined.</metadata><path fill="{color}" d="{d}"/></svg>\n')

def lockup_svg(door, seal, text, uid):
    # icon scaled so mark height (774) maps to H=120; text cap height ~ 56
    H=120; k=H/774.0
    iw=(907-296)*k
    d,w,h=word_paths("HERALD",80,0.08)
    gap=28; tx=iw+gap; ty=(H-h)/2
    W=tx+w
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W:.0f} {H}" role="img" aria-labelledby="t{uid}"><title id="t{uid}">Herald</title>'
            f'<metadata>Herald lockup: mark vectorized from herald-logo.png, wordmark in Source Serif 4.</metadata>'
            f'<g transform="scale({k:.5f}) translate({-296} {-238})">{mark(door,seal,uid)}</g>'
            f'<path transform="translate({tx:.1f} {ty:.1f})" fill="{text}" d="{d}"/></svg>\n')

LIGHT=("#1A1416","#9E1C2B","#1A1416"); DARK=("#F6F1EC","#E1535A","#F6F1EC")
open(f"{OUT}/herald-icon.svg","w").write(icon_svg(LIGHT[0],LIGHT[1],"i","Herald"))
open(f"{OUT}/herald-icon-dark.svg","w").write(icon_svg(DARK[0],DARK[1],"d","Herald"))
open(f"{OUT}/herald-wordmark.svg","w").write(wordmark_svg(LIGHT[2],"w"))
open(f"{OUT}/herald-lockup.svg","w").write(lockup_svg(*LIGHT,"l"))
open(f"{OUT}/herald-lockup-dark.svg","w").write(lockup_svg(*DARK,"ld"))
print("ok")
