"""Fundo do menu em três eras (passado, presente, futuro).
Uso: gerar_fundo.py paisagem|retrato <saida.svg>
Paisagem: faixas diagonais da esquerda (passado) para a direita (futuro).
Retrato (celular): faixas de baixo (passado) para cima (futuro)."""
import math, random, sys

modo, saida = sys.argv[1], sys.argv[2]
r = random.Random(12)

if modo == "paisagem":
    W, H, SL = 1920, 1080, 220
    D1, D2 = 560, 1180
    def faixa(a, b): return f"{a},{H} {a+SL},0 {b+SL},0 {b},{H}"
    P = [faixa(-SL - 20, D1), faixa(D1, D2), faixa(D2, W + 20)]
    divisas = [(D1, H, D1 + SL, 0), (D2, H, D2 + SL, 0)]
    caixas = [(0, 0, D1 + SL, H), (D1, 0, D2 - D1 + SL, H), (D2, 0, W - D2, H)]
else:
    W, H, SL = 1080, 1920, 160
    D1, D2 = 1300, 640   # divisas medidas na borda esquerda (y)
    def faixa(a, b): return f"0,{a} {W},{a-SL} {W},{b-SL} 0,{b}"
    P = [faixa(H + SL + 20, D1), faixa(D1, D2), faixa(D2, -20)]
    divisas = [(0, D1, W, D1 - SL), (0, D2, W, D2 - SL)]
    caixas = [(0, D1 - SL, W, H - D1 + SL), (0, D2 - SL, W, D1 - D2 + SL), (0, 0, W, D2)]

# ---------- Passado: muralha de pedra ----------
pedras = []
y = -20
while y < H + 40:
    h = r.uniform(70, 110)
    x = r.uniform(-120, -20)
    while x < W + 40:
        w = r.uniform(110, 210); rx = r.uniform(6, 16); tom = r.randint(0, 3); dy = r.uniform(-6, 6)
        pedras.append(f'<rect x="{x+5:.0f}" y="{y+5+dy:.0f}" width="{w-10:.0f}" height="{h-10:.0f}" rx="{rx:.0f}" fill="url(#pedra{tom})" stroke="#0a0806" stroke-width="3"/>')
        pedras.append(f'<path d="M {x+5+rx:.0f} {y+7+dy:.0f} H {x+w-5-rx:.0f}" stroke="#9a8d78" stroke-width="2" opacity="0.35"/>')
        x += w
    y += h
for _ in range(int(W * H / 60000)):
    cx, cy = r.uniform(0, W), r.uniform(0, H)
    pts = [(cx, cy)]
    for _ in range(r.randint(2, 4)):
        cx += r.uniform(-30, 30); cy += r.uniform(-30, 30); pts.append((cx, cy))
    pedras.append('<polyline points="' + " ".join(f"{a:.0f},{b:.0f}" for a, b in pts) + '" fill="none" stroke="#0b0906" stroke-width="2" opacity="0.55"/>')

# ---------- Presente: chapas de ferro, rebites e emendas em brasa ----------
chapas = []
y = 0
while y < H:
    h = r.choice([160, 200, 240]); x = -40
    while x < W + 40:
        w = r.choice([220, 260, 300])
        chapas.append(f'<rect x="{x+3}" y="{y+3}" width="{w-6}" height="{h-6}" fill="url(#chapa)" stroke="#0a0a0b" stroke-width="3"/>')
        for rx_, ry_ in ((x+18, y+18), (x+w-18, y+18), (x+18, y+h-18), (x+w-18, y+h-18)):
            chapas.append(f'<circle cx="{rx_}" cy="{ry_}" r="6" fill="url(#rebite)"/>')
        chapas.append(f'<line x1="{x+3}" y1="{y+h-2}" x2="{x+w-3}" y2="{y+h-2}" stroke="#ff7a2a" stroke-width="3" class="emenda" opacity="{r.uniform(0.25, 0.9):.2f}"/>')
        x += w
    y += h

# ---------- Futuro: placa de circuito ----------
trilhas = []
for _ in range(int(W * H / 45000)):
    n = r.randint(3, 6); gap = 11
    x = r.uniform(0, W); y = r.uniform(0, H)
    caminho = [(x, y)]; dirx = r.choice([-1, 1])
    for _ in range(r.randint(3, 5)):
        if r.random() < 0.5: x += dirx * r.uniform(80, 260)
        else:
            d = r.choice([-1, 1]) * r.uniform(40, 140); x += dirx * abs(d); y += d
        caminho.append((x, y))
    op = r.uniform(0.35, 0.8)
    for k in range(n):
        off = (k - (n - 1) / 2) * gap
        trilhas.append('<polyline points="' + " ".join(f"{a:.0f},{b + off:.0f}" for a, b in caminho) + f'" fill="none" stroke="#3fd2ff" stroke-width="2" opacity="{op:.2f}"/>')
        ex, ey = caminho[-1]
        trilhas.append(f'<circle cx="{ex:.0f}" cy="{ey + off:.0f}" r="4" fill="#06101c" stroke="#7fe6ff" stroke-width="2" opacity="{op:.2f}"/>')
for _ in range(int(W * H / 160000)):
    cx, cy = r.uniform(40, W - 130), r.uniform(40, H - 130)
    trilhas.append(f'<rect x="{cx:.0f}" y="{cy:.0f}" width="90" height="90" rx="6" fill="#0a1a2c" stroke="#3fd2ff" stroke-width="2" opacity="0.8"/>')
    trilhas.append(f'<rect x="{cx+22:.0f}" y="{cy+22:.0f}" width="46" height="46" rx="3" fill="none" stroke="#7fe6ff" stroke-width="1.5" opacity="0.6"/>')
hexes = []
for row in range(0, H // 60 + 2):
    for col in range(0, W // 70 + 2):
        cx = col * 70 + (35 if row % 2 else 0); cy = row * 60
        hexes.append('<polygon points="' + " ".join(f"{cx + 30*math.cos(math.radians(60*k+30)):.0f},{cy + 30*math.sin(math.radians(60*k+30)):.0f}" for k in range(6)) + '"/>')

tons = [("#5a5349", "#2f2a24"), ("#4d473e", "#28231e"), ("#625a4e", "#332d26"), ("#463f37", "#221e19")]
grad_pedras = "".join(f'<linearGradient id="pedra{i}" x1="0" y1="0" x2="0.3" y2="1"><stop offset="0" stop-color="{a}"/><stop offset="1" stop-color="{b}"/></linearGradient>' for i, (a, b) in enumerate(tons))

def caixa(i, fill, anim=""):
    x, y, w, h = caixas[i]
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{fill}">{anim}</rect>'

varre = (f'<rect x="-600" y="0" width="500" height="{H}" fill="url(#varreduraH)" transform="skewX(-11)"><animate attributeName="x" values="-600;{W+600}" dur="9s" repeatCount="indefinite"/></rect>'
         if modo == "paisagem" else
         f'<rect x="0" y="{H+400}" width="{W}" height="400" fill="url(#varreduraV)"><animate attributeName="y" values="{H+400};-800" dur="9s" repeatCount="indefinite"/></rect>')

svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="xMidYMid slice">
<defs>
  {grad_pedras}
  <linearGradient id="chapa" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3a3b3f"/><stop offset="0.5" stop-color="#2a2b2e"/><stop offset="1" stop-color="#1b1c1e"/></linearGradient>
  <radialGradient id="rebite" cx="0.35" cy="0.35" r="0.7"><stop offset="0" stop-color="#8c8f94"/><stop offset="1" stop-color="#202124"/></radialGradient>
  <filter id="textura" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="3" seed="2" result="grao"/>
    <feColorMatrix in="grao" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.45 -0.1" result="sujo"/>
    <feComposite in="sujo" in2="SourceGraphic" operator="in" result="sujoDentro"/>
    <feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="sujoDentro"/></feMerge>
  </filter>
  <radialGradient id="tocha" cx="0.55" cy="0.75" r="0.7"><stop offset="0" stop-color="#ff9a3c" stop-opacity="0.28"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
  <radialGradient id="forja" cx="0.5" cy="1.05" r="0.75"><stop offset="0" stop-color="#ff6a1a" stop-opacity="0.75"/><stop offset="0.35" stop-color="#c2410c" stop-opacity="0.35"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
  <radialGradient id="neon" cx="0.6" cy="0.4" r="0.8"><stop offset="0" stop-color="#1a7cff" stop-opacity="0.35"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
  <linearGradient id="divisa" gradientUnits="userSpaceOnUse" x1="{divisas[0][0]}" y1="{divisas[0][1]}" x2="{divisas[0][2]}" y2="{divisas[0][3]}">
    <stop offset="0" stop-color="#e0b252" stop-opacity="0"/><stop offset="0.5" stop-color="#e0b252" stop-opacity="0.9"/><stop offset="1" stop-color="#e0b252" stop-opacity="0"/></linearGradient>
  <linearGradient id="divisa2" gradientUnits="userSpaceOnUse" x1="{divisas[1][0]}" y1="{divisas[1][1]}" x2="{divisas[1][2]}" y2="{divisas[1][3]}">
    <stop offset="0" stop-color="#e0b252" stop-opacity="0"/><stop offset="0.5" stop-color="#e0b252" stop-opacity="0.9"/><stop offset="1" stop-color="#e0b252" stop-opacity="0"/></linearGradient>
  <radialGradient id="vinheta" cx="0.5" cy="0.48" r="0.75"><stop offset="0" stop-color="#000" stop-opacity="0.55"/><stop offset="0.45" stop-color="#000" stop-opacity="0.25"/><stop offset="1" stop-color="#000" stop-opacity="0.8"/></radialGradient>
  <linearGradient id="varreduraH" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.5" stop-color="#fff" stop-opacity="0.07"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <linearGradient id="varreduraV" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.5" stop-color="#fff" stop-opacity="0.07"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <clipPath id="cPassado"><polygon points="{P[0]}"/></clipPath>
  <clipPath id="cPresente"><polygon points="{P[1]}"/></clipPath>
  <clipPath id="cFuturo"><polygon points="{P[2]}"/></clipPath>
</defs>
<rect width="{W}" height="{H}" fill="#0b0b0d"/>
<g clip-path="url(#cPassado)">
  <rect width="{W}" height="{H}" fill="#14110e"/>
  <g filter="url(#textura)"><g>{"".join(pedras)}<animateTransform attributeName="transform" type="translate" values="0 0; 0 -30; 0 0" dur="40s" repeatCount="indefinite"/></g></g>
  {caixa(0, "url(#tocha)", '<animate attributeName="opacity" values="0.85;1;0.8;1;0.9" dur="3s" repeatCount="indefinite"/>')}
</g>
<g clip-path="url(#cPresente)">
  <rect width="{W}" height="{H}" fill="#121214"/>
  <g filter="url(#textura)">{"".join(chapas)}</g>
  {caixa(1, "url(#forja)", '<animate attributeName="opacity" values="0.8;1;0.75;0.95;0.8" dur="4s" repeatCount="indefinite"/>')}
</g>
<g clip-path="url(#cFuturo)">
  <rect width="{W}" height="{H}" fill="#06101c"/>
  <g fill="none" stroke="#1d4f7a" stroke-width="1.5" opacity="0.35">{"".join(hexes)}</g>
  <g>{"".join(trilhas)}<animate attributeName="opacity" values="0.75;1;0.75" dur="5s" repeatCount="indefinite"/></g>
  {caixa(2, "url(#neon)")}
</g>
<line x1="{divisas[0][0]}" y1="{divisas[0][1]}" x2="{divisas[0][2]}" y2="{divisas[0][3]}" stroke="url(#divisa)" stroke-width="3"/>
<line x1="{divisas[1][0]}" y1="{divisas[1][1]}" x2="{divisas[1][2]}" y2="{divisas[1][3]}" stroke="url(#divisa2)" stroke-width="3"/>
{varre}
<rect width="{W}" height="{H}" fill="url(#vinheta)"/>
</svg>'''
open(saida, "w").write(svg)
