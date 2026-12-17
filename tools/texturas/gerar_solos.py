"""Gera as texturas de chão do mapa (todas repetem sem emenda): grama viva, flores, grama seca,
chão de floresta, terra de colina, rocha e as ondas da água.

Uso: python3 tools/texturas/gerar_solos.py src/ReinosEmGuerra.Web/wwwroot/img
Feitas por código (nada de banco de imagens), para combinar com as peças KayKit e não ter licença a pagar.

O mapa é visto de longe: por isso os detalhes são grandes e de contraste claro (tufos, flores, folhas
secas, pedrinhas). Um risco de 1 pixel some quando a imagem encolhe na tela.
"""
import math, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter

N = 512
S = 2                      # desenha em 2x e reduz: bordas lisas
M = N * S


def ruido(sigma, semente):
    r = np.random.default_rng(semente).random((N, N))
    r = gaussian_filter(r, sigma, mode="wrap")          # "wrap": as bordas se encontram
    return (r - r.min()) / (r.max() - r.min())


def base(escuro, claro, semente, grande=40, medio=11):
    t = np.clip(ruido(grande, semente) * 0.6 + ruido(medio, semente + 1) * 0.4, 0, 1)[..., None]
    t = np.clip((t - 0.5) * 1.5 + 0.5, 0, 1)             # mais contraste entre as manchas
    return np.array(escuro) * (1 - t) + np.array(claro) * t


class Pincel:
    """Desenha em 2x e repete o que passa da borda do outro lado (textura sem emenda)."""

    def __init__(self, semente):
        self.im = Image.new("RGBA", (M, M), (0, 0, 0, 0))
        self.d = ImageDraw.Draw(self.im)
        self.rng = np.random.default_rng(semente)

    def _copias(self, x, y, folga):
        for dx in (-M, 0, M):
            for dy in (-M, 0, M):
                if -folga <= x + dx <= M + folga and -folga <= y + dy <= M + folga:
                    yield dx, dy

    def ponto(self, x, y, raio, cor):
        for dx, dy in self._copias(x, y, raio):
            self.d.ellipse([x + dx - raio, y + dy - raio, x + dx + raio, y + dy + raio], fill=cor)

    def elipse(self, x, y, rx, ry, cor):
        for dx, dy in self._copias(x, y, max(rx, ry)):
            self.d.ellipse([x + dx - rx, y + dy - ry, x + dx + rx, y + dy + ry], fill=cor)

    def linha(self, pts, cor, larg):
        xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
        folga = max(max(xs) - min(xs), max(ys) - min(ys)) + larg
        for dx, dy in self._copias(pts[0][0], pts[0][1], folga):
            self.d.line([(px + dx, py + dy) for px, py in pts], fill=cor, width=larg, joint="curve")

    def tufo(self, x, y, tam, cor_base, cor_ponta, folhas=5, larg=3, sombra=True):
        """Um tufo de capim: folhas abertas em leque, mais claras na ponta, com sombrinha embaixo."""
        r = self.rng
        if sombra:
            self.elipse(x + tam * 0.12, y + tam * 0.08, tam * 0.45, tam * 0.16, (20, 26, 8, 70))
        for i in range(folhas):
            a = -math.pi / 2 + (i - (folhas - 1) / 2) * 0.42 + r.uniform(-0.12, 0.12)
            c = tam * r.uniform(0.7, 1.15)
            curva = r.uniform(-0.25, 0.25)
            meio = (x + math.cos(a + curva) * c * 0.5, y + math.sin(a + curva) * c * 0.5)
            ponta = (x + math.cos(a + curva * 2) * c, y + math.sin(a + curva * 2) * c)
            self.linha([(x, y), meio], cor_base, larg)
            self.linha([meio, ponta], cor_ponta, max(1, larg - 1))

    def salvar_sobre(self, fundo):
        folha = self.im.resize((N, N), Image.LANCZOS)
        f = Image.fromarray(np.clip(fundo, 0, 255).astype(np.uint8), "RGB").convert("RGBA")
        f.alpha_composite(folha)
        return f.convert("RGB")


def pedrinhas(p, quantas, cor, tam=(3, 7)):
    for _ in range(quantas):
        x, y = p.rng.integers(0, M, 2)
        r = p.rng.uniform(*tam) * S / 2
        v = p.rng.uniform(0.85, 1.15)
        p.elipse(x + r * 0.35, y + r * 0.45, r, r * 0.7, (25, 22, 16, 110))
        p.elipse(x, y, r, r * 0.8, tuple(int(min(255, c * v)) for c in cor) + (255,))
        p.elipse(x - r * 0.25, y - r * 0.3, r * 0.5, r * 0.35, (255, 255, 245, 70))


def flores(p, quantas, cores):
    for _ in range(quantas):
        x, y = p.rng.integers(0, M, 2)
        cor = cores[p.rng.integers(0, len(cores))]
        r = p.rng.uniform(3.2, 5) * S / 2
        p.elipse(x + 2, y + 3, r * 1.1, r * 0.55, (20, 26, 8, 80))
        for k in range(5):
            a = k * 2 * math.pi / 5 + p.rng.uniform(0, 1)
            p.ponto(x + math.cos(a) * r * 0.9, y + math.sin(a) * r * 0.9, r * 0.75, cor + (255,))
        p.ponto(x, y, r * 0.55, (236, 190, 60, 255))


def viva(com_flores):
    b = base((112, 150, 48), (186, 200, 76), 11 if not com_flores else 12)
    # manchas mais fundas: sombra de mato alto
    b *= (0.86 + 0.14 * ruido(26, 14))[..., None]
    p = Pincel(21 if not com_flores else 22)
    for _ in range(1100):
        x, y = p.rng.integers(0, M, 2)
        claro = p.rng.random() < 0.5
        p.tufo(x, y, p.rng.uniform(13, 24) * S / 2, (84, 124, 36, 235) if not claro else (112, 156, 44, 235),
               (206, 218, 96, 255) if claro else (150, 184, 60, 255), folhas=int(p.rng.integers(3, 6)))
    pedrinhas(p, 40, (190, 184, 168))
    if com_flores:
        flores(p, 150, [(242, 238, 222), (240, 206, 78), (196, 134, 206), (232, 122, 110)])
    else:
        flores(p, 14, [(242, 238, 222), (240, 206, 78)])
    return p.salvar_sobre(b)


def seca():
    b = base((150, 128, 62), (204, 182, 98), 31)
    terra = np.clip((ruido(15, 34) - 0.74) * 7, 0, 1)[..., None]       # trechos de chão limpo
    b = b * (1 - terra * 0.8) + np.array((168, 134, 84)) * (terra * 0.8)
    p = Pincel(32)
    for _ in range(850):
        x, y = p.rng.integers(0, M, 2)
        p.tufo(x, y, p.rng.uniform(14, 26) * S / 2, (146, 118, 52, 235), (226, 206, 124, 255), folhas=int(p.rng.integers(3, 6)))
    for _ in range(26):                                              # arbustos secos
        x, y = p.rng.integers(0, M, 2)
        r = p.rng.uniform(8, 13) * S / 2
        p.elipse(x + 4, y + 5, r * 1.1, r * 0.55, (30, 22, 8, 90))
        p.ponto(x, y, r, (112, 108, 54, 255)); p.ponto(x - r * 0.3, y - r * 0.3, r * 0.6, (150, 142, 76, 255))
    pedrinhas(p, 70, (196, 176, 140))
    return p.salvar_sobre(b)


def floresta():
    b = base((38, 56, 26), (84, 102, 44), 41, grande=30)
    musgo = np.clip((ruido(12, 44) - 0.6) * 4, 0, 1)[..., None]
    b = b * (1 - musgo * 0.6) + np.array((72, 106, 40)) * (musgo * 0.6)
    p = Pincel(42)
    for _ in range(520):                                             # folhas secas caídas
        x, y = p.rng.integers(0, M, 2)
        a = p.rng.uniform(0, math.pi)
        c = p.rng.choice([(148, 96, 44), (176, 122, 52), (112, 74, 36), (196, 150, 70)])
        l = p.rng.uniform(5, 10) * S / 2
        p.linha([(x - math.cos(a) * l, y - math.sin(a) * l), (x + math.cos(a) * l, y + math.sin(a) * l)], tuple(int(v) for v in c) + (255,), 4)
    for _ in range(40):                                              # gravetos
        x, y = p.rng.integers(0, M, 2)
        a = p.rng.uniform(0, math.pi); l = p.rng.uniform(16, 30) * S / 2
        p.linha([(x, y), (x + math.cos(a) * l, y + math.sin(a) * l + 2)], (36, 26, 16, 255), 3)
    for _ in range(520):                                             # capim de sombra
        x, y = p.rng.integers(0, M, 2)
        p.tufo(x, y, p.rng.uniform(9, 16) * S / 2, (44, 70, 28, 235), (110, 150, 62, 255), folhas=4, larg=3)
    pedrinhas(p, 24, (130, 126, 112))
    return p.salvar_sobre(b)


def colina():
    b = base((128, 122, 62), (186, 178, 94), 51)
    terra = np.clip((ruido(13, 54) - 0.62) * 5, 0, 1)[..., None]
    b = b * (1 - terra * 0.7) + np.array((148, 112, 70)) * (terra * 0.7)
    p = Pincel(52)
    for _ in range(700):
        x, y = p.rng.integers(0, M, 2)
        p.tufo(x, y, p.rng.uniform(12, 22) * S / 2, (104, 112, 44, 235), (184, 190, 88, 255), folhas=int(p.rng.integers(3, 6)))
    pedrinhas(p, 90, (176, 166, 148), tam=(3, 9))
    return p.salvar_sobre(b)


def rocha():
    b = base((88, 84, 76), (150, 142, 126), 61, grande=24, medio=7)
    p = Pincel(62)
    for _ in range(60):                                              # rachaduras
        x, y = p.rng.integers(0, M, 2)
        pts = [(x, y)]
        a = p.rng.uniform(0, 2 * math.pi)
        for _ in range(4):
            a += p.rng.uniform(-0.7, 0.7); l = p.rng.uniform(10, 22) * S / 2
            pts.append((pts[-1][0] + math.cos(a) * l, pts[-1][1] + math.sin(a) * l))
        p.linha(pts, (44, 40, 36, 210), 3)
    pedrinhas(p, 260, (172, 164, 148), tam=(4, 12))
    for _ in range(160):                                             # capim teimoso entre as pedras
        x, y = p.rng.integers(0, M, 2)
        p.tufo(x, y, p.rng.uniform(8, 13) * S / 2, (76, 100, 40, 235), (150, 170, 80, 255), folhas=4, larg=3)
    return p.salvar_sobre(b)


def agua():
    """Só os detalhes (ondas, brilho e sombra de fundo), com fundo transparente: a cor vem da peça."""
    rng = np.random.default_rng(71)
    yy, xx = np.mgrid[0:N, 0:N] / N * 2 * math.pi
    onda = (np.sin(xx * 3 + 2.2 * np.sin(yy * 2) + ruido(30, 72) * 5) * np.sin(yy * 4 + 1.6 * np.sin(xx * 2) + ruido(30, 73) * 5))
    claro = np.clip(onda, 0, 1) ** 2
    fundo = np.clip(-onda, 0, 1) ** 2
    prof = ruido(50, 74)
    rgba = np.zeros((N, N, 4))
    rgba[..., :3] = np.array((20, 54, 96))
    rgba[..., 3] = fundo * 55 + (prof > 0.55) * 18
    luz = np.zeros((N, N, 4)); luz[..., :3] = np.array((196, 226, 246)); luz[..., 3] = claro * 60
    a1 = rgba[..., 3:] / 255; a2 = luz[..., 3:] / 255
    out_a = a1 + a2 * (1 - a1)
    rgb = (rgba[..., :3] * a1 + luz[..., :3] * a2 * (1 - a1)) / np.maximum(out_a, 1e-6)
    im = Image.fromarray(np.dstack([rgb, out_a * 255]).astype(np.uint8), "RGBA")
    p = Pincel(75)
    p.im = im.resize((M, M), Image.BICUBIC); p.d = ImageDraw.Draw(p.im)
    for _ in range(150):                                             # cristas de onda
        x, y = p.rng.integers(0, M, 2)
        l = p.rng.uniform(26, 52) * S / 2
        pts = [(x + (i - 2) * l / 4, y + math.sin(i * 1.3) * l * 0.12) for i in range(5)]
        p.linha(pts, (214, 236, 250, 150), 3)
        p.linha([(a, b + 4) for a, b in pts], (24, 60, 104, 90), 3)
    for _ in range(40):
        x, y = p.rng.integers(0, M, 2)
        p.ponto(x, y, 3, (255, 255, 255, 190))
    return p.im.resize((N, N), Image.LANCZOS)


def praca():
    """Terra batida de uma capital: mancha irregular (não repete), com pedrinhas, palha e marcas de pés."""
    b = base((118, 96, 66), (158, 132, 94), 81, grande=34, medio=8)
    p = Pincel(82)
    for _ in range(260):                                             # palha e marcas
        x, y = p.rng.integers(0, M, 2)
        a = p.rng.uniform(0, math.pi); l = p.rng.uniform(5, 11) * S / 2
        cor = (184, 160, 110, 255) if p.rng.random() < 0.6 else (92, 70, 46, 255)
        p.linha([(x - math.cos(a) * l, y - math.sin(a) * l), (x + math.cos(a) * l, y + math.sin(a) * l)], cor, 3)
    pedrinhas(p, 120, (190, 178, 156), tam=(3, 8))
    rgb = p.salvar_sobre(b)
    yy, xx = np.mgrid[0:N, 0:N]
    d = np.hypot(xx - N / 2, yy - N / 2) / (N / 2)
    borda = 0.72 + 0.16 * (ruido(18, 83) - 0.5) * 2 + 0.07 * (ruido(5, 84) - 0.5) * 2
    alfa = np.clip((borda - d) / 0.12, 0, 1)
    escuro = np.clip((borda - d) / 0.05, 0, 1)                       # bordinha um pouco mais escura, como terra pisada
    arr = np.asarray(rgb).astype(float) * (0.82 + 0.18 * escuro)[..., None]
    return Image.fromarray(np.dstack([np.clip(arr, 0, 255), alfa * 255]).astype(np.uint8), "RGBA")


saida = Path(sys.argv[1])
praca().save(saida / "solo-praca.webp", "WEBP", quality=88, method=6, exact=True)
for nome, img in [("viva", viva(False)), ("flores", viva(True)), ("seca", seca()), ("floresta", floresta()),
                  ("colina", colina()), ("rocha", rocha())]:
    img.save(saida / f"solo-{nome}.webp", "WEBP", quality=88, method=6)
agua().save(saida / "solo-agua.webp", "WEBP", quality=88, method=6, lossless=False, exact=True)
print("texturas de chão salvas em", saida)
