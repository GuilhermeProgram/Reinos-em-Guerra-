"""Logo com letras agressivas e desgastadas. Uso: gen3.py <fonte.ttf> <saida.svg> <preview.svg> [wght]"""
import math, random, sys
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen

fonte, saida, previa = sys.argv[1], sys.argv[2], sys.argv[3]
font = TTFont(fonte)
if len(sys.argv) > 4:
    from fontTools.varLib.instancer import instantiateVariableFont
    font = instantiateVariableFont(font, {"wght": float(sys.argv[4])})

rnd = random.Random(42)

def text_path(text, size, tracking=0.0, jitter=True):
    """Texto como path; cada letra ganha uma leve rotação e desnível, como se tivesse levado pancada."""
    gs = font.getGlyphSet(); cmap = font.getBestCmap()
    s = size / font["head"].unitsPerEm
    pen = SVGPathPen(gs); bp = BoundsPen(gs)
    x = 0.0
    for ch in text:
        if ch == " ":
            x += size * 0.28; continue
        g = cmap[ord(ch)]
        adv = font["hmtx"][g][0] * s
        ang = math.radians(rnd.uniform(-4, 4)) if jitter else 0
        dy = rnd.uniform(-size * 0.03, size * 0.03) if jitter else 0
        cx, cy = x + adv / 2, -size * 0.35
        c, sn = math.cos(ang), math.sin(ang)
        # escala, depois rotação em torno do centro da letra
        a, b, cc, d = s * c, s * sn, s * sn, -s * c
        e = x * c - (0) * sn + cx - cx * c + cy * sn
        f = x * sn + cx * -sn + cy - cy * c + dy
        m = (s * c, s * sn, s * sn, -s * c, x * c + cx * (1 - c) + cy * sn, x * sn - cx * sn + cy * (1 - c) + dy)
        gs[g].draw(TransformPen(pen, m))
        gs[g].draw(TransformPen(bp, m))
        x += adv + tracking * size
    return pen.getCommands(), bp.bounds

l1, b1 = text_path("REINOS", 190, tracking=0.02)
l2, b2 = text_path("EM GUERRA", 92, tracking=0.12)
w1, w2 = b1[2] - b1[0], b2[2] - b2[0]
W = int(max(w1, w2) + 120)
CX = W / 2
y1 = 40 - b1[1]                 # topo da linha 1 em y=40
y2 = y1 + b1[3] + 28 - b2[1]    # linha 2 logo abaixo
H = int(y2 + b2[3] + 40)
x1 = CX - w1 / 2 - b1[0]
x2 = CX - w2 / 2 - b2[0]

def cracks(n, x0, y0, w, h, seed):
    r = random.Random(seed)
    out = []
    for _ in range(n):
        x = r.uniform(x0, x0 + w); y = r.uniform(y0, y0 + h)
        ang = r.uniform(-1.2, 1.2) + (math.pi / 2 if r.random() < 0.5 else 0)
        pts = [(x, y)]
        for _ in range(r.randint(4, 8)):
            ang += r.uniform(-0.7, 0.7)
            step = r.uniform(10, 26)
            x += math.cos(ang) * step; y += math.sin(ang) * step
            pts.append((x, y))
        wdt = r.uniform(1.5, 4)
        out.append(f'<polyline points="{" ".join(f"{px:.1f},{py:.1f}" for px, py in pts)}" fill="none" stroke="#000" stroke-width="{wdt:.1f}" stroke-linecap="round" stroke-linejoin="round"/>')
    return "".join(out)

mask = f'''<mask id="rachaduras" maskUnits="userSpaceOnUse" x="0" y="0" width="{W}" height="{H}">
  <rect width="{W}" height="{H}" fill="#fff"/>
  {cracks(16, 60, 20, W - 120, H - 40, 5)}
</mask>'''

defs = f'''<defs>
  <linearGradient id="ferro" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#f4ede0"/><stop offset="0.48" stop-color="#cfc4b0"/>
    <stop offset="0.52" stop-color="#9c907c"/><stop offset="1" stop-color="#5e5446"/>
  </linearGradient>
  <linearGradient id="sangue" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#e0412f"/><stop offset="1" stop-color="#7a120c"/>
  </linearGradient>
  <filter id="destruir" x="-5%" y="-10%" width="110%" height="120%">
    <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="3" seed="8" result="ruido"/>
    <feColorMatrix in="ruido" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -14 4.6" result="buracos"/>
    <feComposite in="SourceGraphic" in2="buracos" operator="out" result="furado"/>
    <feTurbulence type="fractalNoise" baseFrequency="0.08" numOctaves="2" seed="3" result="borda"/>
    <feDisplacementMap in="furado" in2="borda" scale="7" xChannelSelector="R" yChannelSelector="G"/>
  </filter>
  <filter id="sombra" x="-10%" y="-10%" width="120%" height="130%">
    <feGaussianBlur stdDeviation="5"/>
  </filter>
  {mask}
</defs>'''

def linha(d, x, y, fill):
    return (f'<g transform="translate({x:.1f} {y:.1f})">'
            f'<path d="{d}" fill="#000" opacity="0.7" transform="translate(5 8)" filter="url(#sombra)"/>'
            f'<path d="{d}" fill="none" stroke="#0b0806" stroke-width="10" stroke-linejoin="miter"/>'
            f'<path d="{d}" fill="{fill}"/>'
            f'</g>')

corpo = (f'<g mask="url(#rachaduras)"><g filter="url(#destruir)">'
         f'{linha(l1, x1, y1, "url(#ferro)")}{linha(l2, x2, y2, "url(#sangue)")}'
         f'</g></g>')

def svg(bg=""):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" '
            f'role="img" aria-label="Reinos em Guerra"><title>Reinos em Guerra</title>{defs}{bg}{corpo}</svg>')

open(saida, "w").write(svg())
open(previa, "w").write(svg(f'<rect width="{W}" height="{H}" fill="#12131a"/>'))
