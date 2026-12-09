"""Logo metalizada estilo título de filme. Uso: gen4.py <paleta> <saida.svg> <preview.svg>"""
import sys
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.varLib.instancer import instantiateVariableFont

paleta, saida, previa = sys.argv[1], sys.argv[2], sys.argv[3]
font = instantiateVariableFont(TTFont("/tmp/fonts/Cinzel[wght].ttf"), {"wght": 900})

def text_path(text, size, tracking=0.0):
    gs = font.getGlyphSet(); cmap = font.getBestCmap()
    s = size / font["head"].unitsPerEm
    pen = SVGPathPen(gs); bp = BoundsPen(gs)
    x = 0.0
    for ch in text:
        if ch == " ":
            x += size * 0.3; continue
        g = cmap[ord(ch)]
        m = (s, 0, 0, -s, x, 0)
        gs[g].draw(TransformPen(pen, m)); gs[g].draw(TransformPen(bp, m))
        x += font["hmtx"][g][0] * s + tracking * size
    return pen.getCommands(), bp.bounds

PALETAS = {
    # faixas do degradê (de cima para baixo), cor da borda clara, cor da luz
    "aco":    (["#fbfdff", "#c9d1da", "#8a949f", "#2a3038", "#aab4bf", "#e6ebf0", "#6c7680"], "#ffffff", "#e8f0ff"),
    "ferro":  (["#d7d9dc", "#9ea3a8", "#5b6066", "#15181b", "#5d6268", "#8d9298", "#3a3e43"], "#e0b252", "#ffe7b0"),
    "serio":  (["#b9bcc0", "#80858b", "#4a4f55", "#121417", "#454a50", "#6e737a", "#2c3034"], "#9c7a3c", "#dfe3e8"),
    "serio2": (["#a7abb0", "#6f747a", "#3d4247", "#0d0f11", "#3a3f44", "#5d6269", "#23272a"], "#7d6332", "#cfd4da"),
    "bronze": (["#fff1c9", "#e2b664", "#a8732a", "#3b2208", "#b9853a", "#f0cd82", "#7a4f16"], "#fff3d0", "#fff1d6"),
}
faixas, borda, luz = PALETAS[paleta]
offs = [0, 0.3, 0.46, 0.5, 0.54, 0.72, 1]

l1, b1 = text_path("REINOS", 200, tracking=0.06)
l2, b2 = text_path("EM GUERRA", 64, tracking=0.5 if paleta.startswith("serio") else 0.42)
w1, w2 = b1[2]-b1[0], b2[2]-b2[0]
W = int(max(w1, w2) + 140); CX = W / 2
y1 = 50 - b1[1]
y2 = y1 + b1[3] + 46 - b2[1]
H = int(y2 + b2[3] + 50)
x1 = CX - w1/2 - b1[0]; x2 = CX - w2/2 - b2[0]
top1, bot1 = y1 + b1[1], y1 + b1[3]
top2, bot2 = y2 + b2[1], y2 + b2[3]

def grad(gid, y0, y1_):
    stops = "".join(f'<stop offset="{o}" stop-color="{c}"/>' for o, c in zip(offs, faixas))
    return f'<linearGradient id="{gid}" gradientUnits="userSpaceOnUse" x1="0" y1="{y0:.0f}" x2="0" y2="{y1_:.0f}">{stops}</linearGradient>'

defs = f'''<defs>
  {grad("metal1", b1[1], b1[3])}
  {grad("metal2", b2[1], b2[3])}
  {grad("metalTraco", top2, bot2)}
  <filter id="relevo" x="-5%" y="-10%" width="110%" height="120%">
    <feGaussianBlur in="SourceAlpha" stdDeviation="2.2" result="alt"/>
    <feSpecularLighting in="alt" surfaceScale="5" specularConstant="{0.7 if paleta.startswith('serio') else 1.05}" specularExponent="{30 if paleta.startswith('serio') else 22}" lighting-color="{luz}" result="brilho">
      <feDistantLight azimuth="250" elevation="38"/>
    </feSpecularLighting>
    <feComposite in="brilho" in2="SourceAlpha" operator="in" result="brilhoDentro"/>
    <feTurbulence type="fractalNoise" baseFrequency="0.003 0.6" numOctaves="2" seed="4" result="riscos"/>
    <feColorMatrix in="riscos" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 {0.18 if paleta.startswith('serio') else 0.35} -0.06" result="escovado"/>
    <feComposite in="escovado" in2="SourceAlpha" operator="in" result="escovadoDentro"/>
    <feComposite in="SourceGraphic" in2="brilhoDentro" operator="arithmetic" k1="0" k2="1" k3="0.85" k4="0" result="base"/>
    <feBlend in="escovadoDentro" in2="base" mode="screen"/>
  </filter>
  <filter id="sombra" x="-10%" y="-20%" width="120%" height="150%"><feGaussianBlur stdDeviation="9"/></filter>
  <radialGradient id="reflexo" cx="0.5" cy="0.5" r="0.5">
    <stop offset="0" stop-color="#fff" stop-opacity="0.95"/><stop offset="0.25" stop-color="{luz}" stop-opacity="0.45"/>
    <stop offset="1" stop-color="{luz}" stop-opacity="0"/>
  </radialGradient>
</defs>'''

def linha(d, x, y, gid, contorno):
    return (f'<g transform="translate({x:.1f} {y:.1f})">'
            f'<path d="{d}" fill="#000" opacity="0.75" transform="translate(0 10)" filter="url(#sombra)"/>'
            f'<path d="{d}" fill="none" stroke="#050607" stroke-width="{contorno+6}" stroke-linejoin="round"/>'
            f'<path d="{d}" fill="none" stroke="{borda}" stroke-width="{contorno}" stroke-linejoin="round" opacity="0.75"/>'
            f'<path d="{d}" fill="url(#{gid})" filter="url(#relevo)"/>'
            f'</g>')

# traços finos dos lados de "EM GUERRA", como nos títulos de cinema
my = (top2 + bot2) / 2
tracos = (f'<g stroke="url(#metalTraco)" stroke-width="4" stroke-linecap="round">'
          f'<line x1="{x2 + b2[0] - 150:.0f}" y1="{my:.0f}" x2="{x2 + b2[0] - 30:.0f}" y2="{my:.0f}"/>'
          f'<line x1="{x2 + b2[2] + 30:.0f}" y1="{my:.0f}" x2="{x2 + b2[2] + 150:.0f}" y2="{my:.0f}"/></g>')

# reflexo de luz sobre a letra (como lens flare discreto)
fx, fy = x1 + b1[0] + w1 * 0.74, top1 + 18
flare = (f'<ellipse cx="{fx:.0f}" cy="{fy:.0f}" rx="90" ry="22" fill="url(#reflexo)"/>'
         f'<ellipse cx="{fx:.0f}" cy="{fy:.0f}" rx="260" ry="2.5" fill="url(#reflexo)"/>')

corpo = linha(l1, x1, y1, "metal1", 2) + tracos + linha(l2, x2, y2, "metal2", 1.5) + (flare if paleta not in ('serio', 'serio2') else '')

def svg(bg=""):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" role="img" '
            f'aria-label="Reinos em Guerra"><title>Reinos em Guerra</title>{defs}{bg}{corpo}</svg>')

fundo = (f'<radialGradient id="fundo" cx="0.5" cy="0.45" r="0.7"><stop offset="0" stop-color="#1c1f25"/>'
         f'<stop offset="1" stop-color="#07080b"/></radialGradient><rect width="{W}" height="{H}" fill="url(#fundo)"/>')
open(saida, "w").write(svg())
open(previa, "w").write(svg(fundo))
