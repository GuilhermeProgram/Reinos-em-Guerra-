"""Gera as texturas das construções e das árvores (todas repetem sem emenda):
palha, madeira (tábuas), pedra (blocos), telha, reboco de barro e folhagem.

Uso: python3 tools/texturas/gerar_construcoes.py src/ReinosEmGuerra.Web/wwwroot/img
Feitas por código, no mesmo traço pintado do chão (gerar_solos.py), para casas e árvores não parecerem
bloquinhos de cor lisa colados num mapa pintado.
"""
import math, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter

N = 512
S = 2
M = N * S


def ruido(sigma, semente, n=N):
    r = np.random.default_rng(semente).random((n, n))
    r = gaussian_filter(r, sigma, mode="wrap")
    return (r - r.min()) / (r.max() - r.min())


def ruido_esticado(sx, sy, semente):
    """Ruído comprido numa direção (veios de madeira, fios de palha)."""
    r = np.random.default_rng(semente).random((N, N))
    r = gaussian_filter(r, (sy, sx), mode="wrap")
    return (r - r.min()) / (r.max() - r.min())


def mistura(escuro, claro, t):
    t = np.asarray(t)[..., None]
    return np.array(escuro, float) * (1 - t) + np.array(claro, float) * t


def finalizar(img):
    return Image.fromarray(np.clip(img, 0, 255).astype(np.uint8), "RGB")


class Pincel:
    def __init__(self, semente):
        self.im = Image.new("RGBA", (M, M), (0, 0, 0, 0))
        self.d = ImageDraw.Draw(self.im)
        self.rng = np.random.default_rng(semente)

    def _copias(self, x, y, folga):
        for dx in (-M, 0, M):
            for dy in (-M, 0, M):
                if -folga <= x + dx <= M + folga and -folga <= y + dy <= M + folga:
                    yield dx, dy

    def elipse(self, x, y, rx, ry, cor):
        for dx, dy in self._copias(x, y, max(rx, ry)):
            self.d.ellipse([x + dx - rx, y + dy - ry, x + dx + rx, y + dy + ry], fill=cor)

    def linha(self, pts, cor, larg):
        xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
        folga = max(max(xs) - min(xs), max(ys) - min(ys)) + larg
        for dx, dy in self._copias(pts[0][0], pts[0][1], folga):
            self.d.line([(px + dx, py + dy) for px, py in pts], fill=cor, width=larg, joint="curve")

    def poligono(self, pts, cor):
        xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
        folga = max(max(xs) - min(xs), max(ys) - min(ys))
        for dx, dy in self._copias(pts[0][0], pts[0][1], folga):
            self.d.polygon([(px + dx, py + dy) for px, py in pts], fill=cor)

    def sobre(self, fundo):
        folha = self.im.resize((N, N), Image.LANCZOS)
        f = Image.fromarray(np.clip(fundo, 0, 255).astype(np.uint8), "RGB").convert("RGBA")
        f.alpha_composite(folha)
        return f.convert("RGB")


def palha():
    """Fios de palha dourada em feixes, caindo para baixo (v cresce no sentido da água do telhado)."""
    b = mistura((92, 66, 34), (176, 140, 72), np.clip(ruido_esticado(2, 40, 1) * 0.7 + ruido(14, 2) * 0.3, 0, 1))
    p = Pincel(3)
    # feixes: faixas horizontais levemente onduladas, com sombra embaixo de cada uma
    for linha in range(18):
        y0 = linha * M / 18
        for k in range(26):
            x = p.rng.uniform(0, M)
            c = p.rng.uniform(38, 70) * S
            cor = [(206, 170, 92), (188, 150, 78), (168, 130, 64), (222, 190, 112)][int(p.rng.integers(0, 4))]
            pts = [(x + math.sin(i * 0.9 + k) * 2 * S, y0 + i * c / 5 + p.rng.uniform(-1, 1)) for i in range(6)]
            p.linha(pts, cor + (230,), int(p.rng.integers(2, 4)) * S)
        p.linha([(0, y0 + 40 * S), (M, y0 + 40 * S + 6)], (52, 36, 18, 120), 3 * S)
    for _ in range(2600):
        x = p.rng.uniform(0, M); y = p.rng.uniform(0, M); c = p.rng.uniform(14, 36) * S
        cor = (236, 206, 130, 140) if p.rng.random() < 0.5 else (74, 52, 26, 120)
        p.linha([(x, y), (x + p.rng.uniform(-3, 3) * S, y + c)], cor, S)
    return p.sobre(b)


def madeira():
    """Tábuas verticais com veios, juntas escuras e pregos."""
    b = np.zeros((N, N, 3))
    veio = ruido_esticado(1.4, 30, 5)
    larg = 64
    for i in range(N // larg):
        x0 = i * larg
        tom = np.random.default_rng(10 + i).uniform(0.0, 1.0)
        base_c = mistura((74, 50, 32), (128, 92, 58), tom * 0.7 + veio * 0.4)
        b[:, x0:x0 + larg] = base_c[:, x0:x0 + larg]
        b[:, x0:x0 + 3] *= 0.45                       # junta escura entre tábuas
        b[:, x0 + larg - 2:x0 + larg] *= 0.7
    nos = ruido(8, 7)
    b *= (0.88 + 0.2 * nos)[..., None]
    p = Pincel(8)
    for i in range(N // larg):
        for _ in range(9):                            # veios mais escuros
            x = (i * larg + p.rng.uniform(8, larg - 8)) * S; y = p.rng.uniform(0, M)
            c = p.rng.uniform(60, 200) * S
            p.linha([(x, y), (x + p.rng.uniform(-3, 3) * S, y + c)], (40, 26, 14, 110), S)
        for y in (60, 250, 430):                      # pregos
            p.elipse((i * larg + 10) * S, y * S, 2.4 * S, 2.4 * S, (30, 24, 20, 230))
            p.elipse((i * larg + larg - 10) * S, y * S, 2.4 * S, 2.4 * S, (30, 24, 20, 230))
    return p.sobre(b)


def pedra():
    """Blocos irregulares de pedra com argamassa clara escura em volta."""
    rng = np.random.default_rng(21)
    b = np.zeros((N, N, 3)) + (58, 54, 48)
    r = ruido(5, 22); r2 = ruido(18, 23)
    y = 0
    linha = 0
    quad = Image.new("RGB", (N, N), (58, 54, 48))
    d = ImageDraw.Draw(quad)
    altura_linhas = [62, 74, 58, 70, 64, 56, 66, 60]            # soma 510: repete com folga
    altura_linhas[-1] += N - sum(altura_linhas)
    for h in altura_linhas:
        x = -int(rng.integers(0, 60)) if linha % 2 else 0
        larguras = []
        while sum(larguras) < N + 200:
            larguras.append(int(rng.integers(78, 150)))
        x = 0
        # as larguras fecham exatamente em N (textura sem emenda)
        tot = 0; fim = []
        while tot < N:
            w = int(rng.integers(78, 150)); fim.append(w); tot += w
        fim[-1] -= tot - N
        if fim[-1] < 40: fim[-2] += fim[-1]; fim.pop()
        for w in fim:
            tom = rng.uniform(0.0, 1.0)
            cor = (np.array((120, 114, 104)) * (1 - tom) + np.array((176, 166, 148)) * tom) * rng.uniform(0.9, 1.05)
            d.rounded_rectangle([x + 3, y + 3, x + w - 3, y + h - 3], radius=10, fill=tuple(int(c) for c in cor))
            x += w
        y += h; linha += 1
    b = np.asarray(quad).astype(float)
    b *= (0.84 + 0.3 * r)[..., None]
    b *= (0.92 + 0.14 * r2)[..., None]
    p = Pincel(24)
    for _ in range(220):                                       # lascas e manchas de musgo
        x, yy = p.rng.uniform(0, M), p.rng.uniform(0, M)
        musgo = p.rng.random() < 0.25
        p.elipse(x, yy, p.rng.uniform(4, 11) * S, p.rng.uniform(3, 7) * S, (92, 112, 60, 120) if musgo else (230, 224, 208, 70))
    return p.sobre(b)


def telha():
    """Telhas de barro em escama, fileiras que se sobrepõem, tons de terracota."""
    rng = np.random.default_rng(31)
    quad = Image.new("RGB", (M, M), (70, 34, 22))
    d = ImageDraw.Draw(quad)
    lin = 12; col = 12
    h = M // lin; w = M // col
    for i in range(lin):
        for j in range(col):
            x = j * w + (w // 2 if i % 2 else 0); y = i * h
            tom = rng.uniform(0, 1)
            cor = np.array((150, 70, 44)) * (1 - tom) + np.array((206, 112, 66)) * tom
            for dx in (-M, 0, M):
                d.rounded_rectangle([x + dx + 3, y - h // 2, x + dx + w - 3, y + h - 4], radius=w // 2 - 2, fill=tuple(int(c) for c in cor))
                d.arc([x + dx + 3, y + h - w // 2 - 6, x + dx + w - 3, y + h + w // 2 - 6], 0, 180, fill=(52, 24, 16), width=4)
    b = np.asarray(quad.resize((N, N), Image.LANCZOS)).astype(float)
    b *= (0.86 + 0.26 * ruido(6, 32))[..., None]
    b *= (0.9 + 0.16 * ruido(30, 33))[..., None]
    return Image.fromarray(np.clip(b, 0, 255).astype(np.uint8), "RGB")


def reboco():
    """Barro e cal: parede clara manchada, com rachaduras e pontos de sujeira."""
    b = mistura((150, 120, 84), (214, 190, 144), np.clip(ruido(30, 41) * 0.6 + ruido(7, 42) * 0.4, 0, 1))
    b *= (0.9 + 0.16 * ruido(3, 43))[..., None]
    p = Pincel(44)
    for _ in range(26):                                           # rachaduras
        x, y = p.rng.uniform(0, M), p.rng.uniform(0, M)
        pts = [(x, y)]
        for _ in range(6):
            x += p.rng.uniform(-14, 14) * S; y += p.rng.uniform(6, 22) * S; pts.append((x, y))
        p.linha(pts, (84, 62, 40, 150), S)
    for _ in range(300):
        x, y = p.rng.uniform(0, M), p.rng.uniform(0, M)
        p.elipse(x, y, p.rng.uniform(3, 9) * S, p.rng.uniform(2, 6) * S, (110, 84, 56, 70) if p.rng.random() < 0.6 else (240, 226, 190, 80))
    return p.sobre(b)


def folhagem():
    """Copa de árvore: manchas de folhas claras e escuras, com vãos fundos de sombra."""
    b = mistura((26, 52, 34), (62, 98, 52), np.clip(ruido(20, 51) * 0.5 + ruido(6, 52) * 0.5, 0, 1))
    p = Pincel(53)
    for _ in range(900):
        x, y = p.rng.uniform(0, M), p.rng.uniform(0, M)
        r = p.rng.uniform(9, 22) * S
        tom = p.rng.random()
        escuro = (22, 46, 30, 200) if tom < 0.35 else (46, 80, 44, 220)
        claro = (94, 134, 66, 235) if tom > 0.55 else (70, 108, 54, 235)
        p.elipse(x + 2 * S, y + 3 * S, r, r * 0.7, escuro)
        p.elipse(x, y, r * 0.92, r * 0.62, claro)
        p.elipse(x - r * 0.18, y - r * 0.18, r * 0.5, r * 0.3, (152, 178, 90, 120))
    return p.sobre(b)


def main():
    destino = Path(sys.argv[1] if len(sys.argv) > 1 else "src/ReinosEmGuerra.Web/wwwroot/img")
    destino.mkdir(parents=True, exist_ok=True)
    for nome, f in [("palha", palha), ("madeira", madeira), ("pedra", pedra), ("telha", telha), ("reboco", reboco), ("folhagem", folhagem)]:
        img = f()
        img.save(destino / f"peca-{nome}.webp", quality=88, method=6)
        print(nome, (destino / f"peca-{nome}.webp").stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
