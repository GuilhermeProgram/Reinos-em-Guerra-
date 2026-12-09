import math, sys
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.varLib.instancer import instantiateVariableFont

def text_path(font, text, size, tracking=0.0):
    """Converte texto em um único path SVG (origem na linha de base, alinhado à esquerda)."""
    gs = font.getGlyphSet()
    cmap = font.getBestCmap()
    upm = font["head"].unitsPerEm
    s = size / upm
    pen = SVGPathPen(gs)
    x = 0.0
    for ch in text:
        if ch == " ":
            x += font["hmtx"]["space"][0] * s * 0.8
            continue
        g = cmap[ord(ch)]
        tp = TransformPen(pen, (s, 0, 0, -s, x, 0))
        gs[g].draw(tp)
        x += font["hmtx"][g][0] * s + tracking * size
    x -= tracking * size
    return pen.getCommands(), x

deco = TTFont("/tmp/fonts/CinzelDecorative-Black.ttf")
cinzel = instantiateVariableFont(TTFont("/tmp/fonts/Cinzel[wght].ttf"), {"wght": 800})

W, H = 1200, 640
CX = W / 2

reinos, rw = text_path(deco, "REINOS", 196, tracking=0.02)
guerra, gw = text_path(cinzel, "EM GUERRA", 64, tracking=0.16)

def laurel(side):
    """Ramo de louro: folhas ao longo de um arco, espelhado para o lado direito."""
    leaves = []
    n = 9
    for i in range(n):
        t = i / (n - 1)
        ang = math.radians(118 + t * 122)       # arco de baixo para cima
        r = 138
        x = math.cos(ang) * r
        y = math.sin(ang) * r
        rot = math.degrees(ang) - 90
        scale = 1.0 - t * 0.35
        for off in (-28, 28):
            leaves.append(
                f'<ellipse cx="0" cy="-17" rx="8" ry="19" '
                f'transform="translate({x:.1f} {y:.1f}) rotate({rot + off:.1f}) scale({scale:.2f})"/>')
    a0, a1 = math.radians(112), math.radians(245)
    stem = (f'<path d="M {math.cos(a0)*138:.1f} {math.sin(a0)*138:.1f} A 138 138 0 0 1 {math.cos(a1)*138:.1f} {math.sin(a1)*138:.1f}" '
            'fill="none" stroke="url(#ouro)" stroke-width="5" stroke-linecap="round"/>')
    flip = "scale(-1 1)" if side > 0 else ""
    return f'<g transform="translate({CX} 195) {flip}">{stem}<g fill="url(#ouro)" stroke="#5a3a0a" stroke-width="1.5">{"".join(leaves)}</g></g>'

emblem = f'''
<g transform="translate({CX} 190)">
  <!-- espadas cruzadas atrás do escudo -->
  <g stroke="#2a1a05" stroke-width="2">
    <g transform="rotate(-38)">
      <rect x="-6" y="-175" width="12" height="230" rx="3" fill="url(#aco)"/>
      <path d="M -6 -175 L 0 -195 L 6 -175 Z" fill="url(#aco)"/>
      <rect x="-34" y="55" width="68" height="12" rx="5" fill="url(#ouro)"/>
      <rect x="-6" y="67" width="12" height="30" rx="3" fill="#5b3214"/>
      <circle cx="0" cy="102" r="9" fill="url(#ouro)"/>
    </g>
    <g transform="rotate(38)">
      <rect x="-6" y="-175" width="12" height="230" rx="3" fill="url(#aco)"/>
      <path d="M -6 -175 L 0 -195 L 6 -175 Z" fill="url(#aco)"/>
      <rect x="-34" y="55" width="68" height="12" rx="5" fill="url(#ouro)"/>
      <rect x="-6" y="67" width="12" height="30" rx="3" fill="#5b3214"/>
      <circle cx="0" cy="102" r="9" fill="url(#ouro)"/>
    </g>
  </g>
  <!-- escudo -->
  <path id="escudo" d="M -78 -92 L 78 -92 L 78 -10 C 78 50 38 85 0 105 C -38 85 -78 50 -78 -10 Z"
        fill="url(#ouro)" stroke="#3d2606" stroke-width="3"/>
  <path d="M -66 -80 L 66 -80 L 66 -10 C 66 42 32 72 0 90 C -32 72 -66 42 -66 -10 Z" fill="url(#azul)"/>
  <!-- divisão em quatro: quatro reinos -->
  <path d="M 0 -80 L 0 90 M -66 0 L 66 0" stroke="url(#ouro)" stroke-width="5"/>
  <path d="M 0 -80 L 66 -80 L 66 0 L 0 0 Z M -66 0 L 0 0 L 0 90 C -32 72 -66 42 -66 -10 Z" fill="url(#vermelho)"/>
  <!-- torre no centro -->
  <g transform="translate(0 -4)" fill="url(#ouro)" stroke="#3d2606" stroke-width="2">
    <path d="M -24 34 L -24 -14 L -30 -14 L -30 -30 L -20 -30 L -20 -22 L -10 -22 L -10 -30 L 10 -30 L 10 -22 L 20 -22 L 20 -30 L 30 -30 L 30 -14 L 24 -14 L 24 34 Z"/>
    <path d="M -7 34 L -7 14 A 7 7 0 0 1 7 14 L 7 34 Z" fill="#1a1206"/>
  </g>
  <!-- coroa -->
  <g transform="translate(0 -118)" stroke="#3d2606" stroke-width="2.5" stroke-linejoin="round">
    <path d="M -58 22 L -66 -26 L -36 -2 L -18 -40 L 0 -8 L 18 -40 L 36 -2 L 66 -26 L 58 22 Z" fill="url(#ouro)"/>
    <rect x="-60" y="18" width="120" height="16" rx="4" fill="url(#ouro)"/>
    <circle cx="0" cy="26" r="5" fill="#c0262d"/>
    <circle cx="-30" cy="26" r="4" fill="#2a4fa8"/>
    <circle cx="30" cy="26" r="4" fill="#2a4fa8"/>
    <circle cx="-66" cy="-28" r="6" fill="url(#ouro)"/>
    <circle cx="66" cy="-28" r="6" fill="url(#ouro)"/>
    <circle cx="-18" cy="-42" r="6" fill="url(#ouro)"/>
    <circle cx="18" cy="-42" r="6" fill="url(#ouro)"/>
  </g>
</g>'''

# Faixa (pergaminho vermelho) com "EM GUERRA"
by = 520
bw = max(gw + 140, 520)
banner = f'''
<g>
  <path d="M {CX-bw/2-70} {by-18} L {CX-bw/2+10} {by-18} L {CX-bw/2+10} {by+50} L {CX-bw/2-70} {by+50} L {CX-bw/2-40} {by+16} Z" fill="#6e1418" stroke="#3a0a0c" stroke-width="3"/>
  <path d="M {CX+bw/2+70} {by-18} L {CX+bw/2-10} {by-18} L {CX+bw/2-10} {by+50} L {CX+bw/2+70} {by+50} L {CX+bw/2+40} {by+16} Z" fill="#6e1418" stroke="#3a0a0c" stroke-width="3"/>
  <path d="M {CX-bw/2+10} {by+50} L {CX-bw/2+10} {by+62} L {CX-bw/2+30} {by+38} Z" fill="#3a0a0c"/>
  <path d="M {CX+bw/2-10} {by+50} L {CX+bw/2-10} {by+62} L {CX+bw/2-30} {by+38} Z" fill="#3a0a0c"/>
  <path d="M {CX-bw/2+10} {by-38} Q {CX} {by-54} {CX+bw/2-10} {by-38} L {CX+bw/2-10} {by+38} Q {CX} {by+22} {CX-bw/2+10} {by+38} Z"
        fill="url(#faixa)" stroke="url(#ouro)" stroke-width="4"/>
  <path transform="translate({CX-gw/2} {by+22})" d="{guerra}" fill="url(#ouro)" stroke="#2a0608" stroke-width="1.5" paint-order="stroke"/>
</g>'''

ry = 445
title = f'''
<g transform="translate({CX-rw/2} {ry})">
  <path d="{reinos}" fill="#000" opacity="0.55" transform="translate(4 10)" filter="url(#borrar)"/>
  <path d="{reinos}" fill="none" stroke="#2a1903" stroke-width="16" stroke-linejoin="round"/>
  <path d="{reinos}" fill="none" stroke="url(#ouroEscuro)" stroke-width="9" stroke-linejoin="round"/>
  <path d="{reinos}" fill="url(#ouroTexto)"/>
  <path d="{reinos}" fill="url(#brilho)" clip-path="url(#corteTitulo)"/>
</g>'''

defs = f'''
<defs>
  <linearGradient id="ouro" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#fff3c4"/><stop offset="0.45" stop-color="#e9b94f"/>
    <stop offset="0.55" stop-color="#c88f2a"/><stop offset="1" stop-color="#8a5a14"/>
  </linearGradient>
  <linearGradient id="ouroTexto" x1="0" y1="-150" x2="0" y2="10" gradientUnits="userSpaceOnUse">
    <stop offset="0" stop-color="#fff8d8"/><stop offset="0.38" stop-color="#f3cf6e"/>
    <stop offset="0.5" stop-color="#c8902b"/><stop offset="0.62" stop-color="#e7b04a"/>
    <stop offset="1" stop-color="#7a4b0e"/>
  </linearGradient>
  <linearGradient id="ouroEscuro" x1="0" y1="-150" x2="0" y2="10" gradientUnits="userSpaceOnUse">
    <stop offset="0" stop-color="#b9842a"/><stop offset="1" stop-color="#4f3006"/>
  </linearGradient>
  <linearGradient id="brilho" x1="0" y1="-150" x2="0" y2="-60" gradientUnits="userSpaceOnUse">
    <stop offset="0" stop-color="#fff" stop-opacity="0.55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
  </linearGradient>
  <linearGradient id="aco" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#7d8794"/><stop offset="0.5" stop-color="#eef2f6"/><stop offset="1" stop-color="#6b7480"/>
  </linearGradient>
  <linearGradient id="azul" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#2f4f9e"/><stop offset="1" stop-color="#14224d"/>
  </linearGradient>
  <linearGradient id="vermelho" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#b3262c"/><stop offset="1" stop-color="#5e0f13"/>
  </linearGradient>
  <linearGradient id="faixa" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#a5232a"/><stop offset="0.5" stop-color="#8a1a20"/><stop offset="1" stop-color="#5a0e12"/>
  </linearGradient>
  <filter id="borrar" x="-10%" y="-10%" width="120%" height="140%"><feGaussianBlur stdDeviation="6"/></filter>
  <clipPath id="corteTitulo"><path d="{reinos}"/></clipPath>
</defs>'''

logo = f'<g id="logo">{laurel(-1)}{laurel(1)}{emblem}{title}{banner}</g>'

def svg(background):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" role="img" aria-label="Reinos em Guerra">
<title>Reinos em Guerra</title>
{defs}
{background}
{logo}
</svg>'''

bg = f'''<defs>
  <radialGradient id="ceu" cx="0.5" cy="0.35" r="0.75">
    <stop offset="0" stop-color="#3b4a86"/><stop offset="0.55" stop-color="#1a2146"/><stop offset="1" stop-color="#0a0d1c"/>
  </radialGradient>
</defs>
<rect width="{W}" height="{H}" fill="url(#ceu)"/>'''

open(sys.argv[1], "w").write(svg(""))
open(sys.argv[2], "w").write(svg(bg))
