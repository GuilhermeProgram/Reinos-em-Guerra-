"""Gera a textura de grama do mapa (repete sem emenda): relva, manchas de terra e pedrinhas.

Uso: python3 tools/texturas/gerar_grama.py src/ReinosEmGuerra.Web/wwwroot/img/textura-grama.webp
Feita por código (sem foto de banco de imagens) para combinar com as peças KayKit e não ter licença a pagar.
"""
import sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

N = 512
rng = np.random.default_rng(2026)

def ruido(sigma, semente_extra=0):
    r = np.random.default_rng(2026 + semente_extra).random((N, N))
    r = gaussian_filter(r, sigma, mode="wrap")      # "wrap": as bordas se encontram, a textura repete sem emenda
    return (r - r.min()) / (r.max() - r.min())

grande = ruido(40, 1)    # manchas grandes de cor
medio = ruido(10, 2)     # tufos
fino = ruido(1.2, 3)     # folhas de grama

# cores (antes do ajuste de cor do jogo): verde-amarelado parecido com a grama KayKit
verde_claro = np.array([199, 204, 78])
verde_escuro = np.array([150, 168, 52])
terra = np.array([156, 128, 78])

t = np.clip(grande * 0.6 + medio * 0.4, 0, 1)[..., None]
img = verde_escuro * (1 - t) + verde_claro * t

# folhas: riscos finos mais claros e mais escuros
img += ((fino - 0.5) * 46)[..., None]

# manchas de terra (poucas, bordas suaves)
mancha = np.clip((ruido(14, 4) - 0.78) * 7, 0, 1)[..., None]
img = img * (1 - mancha * 0.75) + terra * (mancha * 0.75)

# pedrinhas: pontos claros com sombra embaixo
for _ in range(110):
    x, y = rng.integers(0, N, 2)
    raio = rng.uniform(1.2, 2.6)
    yy, xx = np.ogrid[-4:5, -4:5]
    disco = (xx ** 2 + yy ** 2) <= raio ** 2
    sombra = ((xx ** 2 + (yy - 1) ** 2) <= raio ** 2) & ~disco
    ys, xs = (np.arange(-4, 5) + y) % N, (np.arange(-4, 5) + x) % N
    bloco = img[np.ix_(ys, xs)]
    bloco[sombra] *= 0.75
    bloco[disco] = bloco[disco] * 0.3 + np.array([205, 198, 180]) * 0.7
    img[np.ix_(ys, xs)] = bloco

img = np.clip(img, 0, 255).astype(np.uint8)
Image.fromarray(img, "RGB").save(sys.argv[1], "WEBP", quality=86, method=6)
print("textura salva:", sys.argv[1])
