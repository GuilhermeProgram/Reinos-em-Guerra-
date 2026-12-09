import math, random, sys
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen

def text_path(font, text, size, tracking=0.0):
    gs = font.getGlyphSet(); cmap = font.getBestCmap()
    s = size / font["head"].unitsPerEm
    pen = SVGPathPen(gs); bp = BoundsPen(gs)
    x = 0.0
    for ch in text:
        g = cmap[ord(ch)]
        gs[g].draw(TransformPen(pen, (s, 0, 0, -s, x, 0)))
        gs[g].draw(TransformPen(bp, (s, 0, 0, -s, x, 0)))
        x += font["hmtx"][g][0] * s + tracking * size
    return pen.getCommands(), bp.bounds  # (xmin, ymin, xmax, ymax)

fraktur = TTFont("/tmp/fonts/UnifrakturMaguntia-Book.ttf")
H = 440

reinos, rb = text_path(fraktur, "Reinos", 150)
guerra, gb = text_path(fraktur, "Guerra", 150)
em, eb = text_path(fraktur, "em", 60)

gap = 12
rw, ew, gw = rb[2]-rb[0], eb[2]-eb[0], gb[2]-gb[0]
total = rw + gap + ew + gap + gw
W = int(total + 2 * 90)
CX = W / 2
x0 = CX - total / 2
base = 262
xr = x0 - rb[0]
xe = x0 + rw + gap - eb[0]
EM_UP = 30
xg = x0 + rw + gap + ew + gap - gb[0]

# Pergaminho com bordas rasgadas (pontos com ruído, semente fixa para ser sempre igual)
rnd = random.Random(7)
def torn(x1, y1, x2, y2, step=9, amp=3.5):
    pts = []
    def edge(ax, ay, bx, by, nx, ny):
        n = max(2, int(math.hypot(bx-ax, by-ay) / step))
        for i in range(n):
            t = i / n
            j = rnd.uniform(-amp, amp) + (rnd.random() < 0.06) * rnd.uniform(-amp*4, 0)
            pts.append((ax + (bx-ax)*t + nx*j, ay + (by-ay)*t + ny*j))
    edge(x1, y1, x2, y1 + 10, 0, 1)
    edge(x2, y1 + 10, x2 - 8, y2, 1, 0)
    edge(x2 - 8, y2, x1 + 6, y2 - 6, 0, 1)
    edge(x1 + 6, y2 - 6, x1, y1, 1, 0)
    return "M " + " L ".join(f"{x:.1f} {y:.1f}" for x, y in pts) + " Z"

pad = 60
px1, px2 = x0 - pad, x0 + total + pad
parchment = torn(px1, 110, px2, 330)

defs = f'''
<defs>
  <linearGradient id="papel" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#efdcae"/><stop offset="0.5" stop-color="#e2c68a"/><stop offset="1" stop-color="#cfa865"/>
  </linearGradient>
  <filter id="textura" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="0.012 0.03" numOctaves="4" seed="3" result="ruido"/>
    <feColorMatrix in="ruido" type="matrix" values="0 0 0 0 0.35  0 0 0 0 0.22  0 0 0 0 0.08  0 0 0 0.55 -0.12" result="manchas"/>
    <feComposite in="manchas" in2="SourceGraphic" operator="in" result="manchasDentro"/>
    <feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="manchasDentro"/></feMerge>
  </filter>
  <filter id="queimado" x="-5%" y="-10%" width="110%" height="120%">
    <feGaussianBlur stdDeviation="10"/>
  </filter>
  <filter id="tinta" x="-5%" y="-10%" width="110%" height="120%">
    <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="11" result="grao"/>
    <feDisplacementMap in="SourceGraphic" in2="grao" scale="1.6" xChannelSelector="R" yChannelSelector="G"/>
  </filter>
  <filter id="sombra" x="-10%" y="-20%" width="120%" height="150%">
    <feGaussianBlur stdDeviation="8"/>
  </filter>
  <clipPath id="cortePapel"><path d="{parchment}"/></clipPath>
</defs>'''

paper = f'''
<path d="{parchment}" fill="#000" opacity="0.6" transform="translate(6 12)" filter="url(#sombra)"/>
<g clip-path="url(#cortePapel)">
  <path d="{parchment}" fill="url(#papel)" filter="url(#textura)"/>
  <path d="{parchment}" fill="none" stroke="#5b3412" stroke-width="30" opacity="0.8" filter="url(#queimado)"/>
  <path d="M {px1+40} 160 C {CX-200} 140 {CX+150} 165 {px2-60} 148" stroke="#8a6332" stroke-width="1.2" fill="none" opacity="0.35"/>
  <path d="M {px1+80} 300 C {CX-120} 352 {CX+220} 338 {px2-90} 350" stroke="#8a6332" stroke-width="1.2" fill="none" opacity="0.3"/>
</g>
<path d="{parchment}" fill="none" stroke="#3b220b" stroke-width="2.5"/>'''

def word(d, x, y):
    return (f'<g transform="translate({x:.1f} {y})" filter="url(#tinta)">'
            f'<path d="{d}" fill="none" stroke="#2b0805" stroke-width="2.5" stroke-linejoin="round" opacity="0.85"/>'
            f'<path d="{d}" fill="#6a130d"/>'
            f'<path d="{d}" fill="#9a2418" transform="translate(-1 -1.5)" opacity="0.35"/>'
            f'</g>')

ink = word(reinos, xr, base) + word(em, xe, base - EM_UP) + word(guerra, xg, base)

def svg(bg=""):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 75 {W} 290" width="{W}" height="290" role="img" aria-label="Reinos em Guerra">
<title>Reinos em Guerra</title>{defs}{bg}<g transform="rotate(-1.2 {CX} 220)">{paper}{ink}</g></svg>'''

bg = f'<rect y="75" width="{W}" height="290" fill="#12172a"/>'
open(sys.argv[1], "w").write(svg())
open(sys.argv[2], "w").write(svg(bg))
