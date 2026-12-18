"""Gera a folha de imagens do mapa 2D a partir das peças 3D.

Uso (com o site publicado servido em http://localhost:8766):
    python3 tools/sprites/fotografar.py <pasta wwwroot publicada> <pasta wwwroot do projeto>
Saída: img/mapa-pecas.webp e img/mapa-pecas.json no projeto.
"""
import asyncio, base64, io, json, math, shutil, sys
from pathlib import Path
from PIL import Image
from playwright.async_api import async_playwright

PUBLICADO, PROJETO = Path(sys.argv[1]), Path(sys.argv[2])
CHROME = "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"
COLUNAS = 8

async def main():
    shutil.copy(Path(__file__).with_name("fotografar.html"), PUBLICADO / "fotografar.html")
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        pg = await b.new_page()
        pg.on("console", lambda m: print("navegador:", m.text) if m.type == "error" else None)
        await pg.goto("http://localhost:8766/fotografar.html")
        await pg.wait_for_function("window.fotografar", timeout=180000)
        dados = await pg.evaluate("fotografar()")
        await b.close()
    (PUBLICADO / "fotografar.html").unlink()

    med = dados["medidas"]
    nomes = list(dados["fotos"])
    linhas = (len(nomes) + COLUNAS - 1) // COLUNAS
    folha = Image.new("RGBA", (COLUNAS * med["largura"], linhas * med["altura"]), (0, 0, 0, 0))
    posicoes = {}
    for i, nome in enumerate(nomes):
        img = Image.open(io.BytesIO(base64.b64decode(dados["fotos"][nome].split(",")[1]))).convert("RGBA")
        x, y = (i % COLUNAS) * med["largura"], (i // COLUNAS) * med["altura"]
        folha.paste(img, (x, y))
        posicoes[nome] = [x, y]
    costa, lados = tabela_de_praias(folha, posicoes, med)
    saida = PROJETO / "img"
    folha.save(saida / "mapa-pecas.webp", "WEBP", quality=88, method=6)
    (saida / "mapa-pecas.json").write_text(json.dumps({"medidas": med, "costa": costa, "pecas": posicoes}, ensure_ascii=False, indent=1))
    print("lados com água de cada praia:", lados)
    print(len(nomes), "peças,", (saida / "mapa-pecas.webp").stat().st_size // 1024, "KB")

VIZINHOS = [(1, 0), (1, -1), (0, -1), (-1, 0), (-1, 1), (0, 1)]  # igual a receitas.js

# Lados com água de cada peça de praia sem giro (bit i = VIZINHOS[i]), conferidos nas fotos:
# A = só noroeste, B = nordeste+noroeste, C = +oeste, D = +sudoeste. (E só molha um canto: não usamos.)
# Cada giro de 60° anda a máscara uma casa para a direita.
PRAIAS = {"A": 0b000100, "B": 0b000110, "C": 0b001110, "D": 0b011110}

def girar(m, g):
    for _ in range(g):
        m = (m >> 1) | ((m & 1) << 5)
    return m

def tabela_de_praias(folha, posicoes, med):
    """Para cada combinação de vizinhos com água, escolhe a praia e o giro que mais combinam."""
    lados = {f"{t},{g}": girar(m, g) for t, m in PRAIAS.items() for g in range(6)}
    costa = {}
    for alvo in range(1, 64):
        melhor, nota = None, -10**9
        for chave, m in lados.items():
            pontos = 0
            for i in range(6):
                quer, tem = (alvo >> i) & 1, (m >> i) & 1
                pontos += 2 if quer == tem else (-3 if tem else -1)  # pior: praia virada para terra
            if pontos > nota:
                nota, melhor = pontos, [chave.split(",")[0], int(chave.split(",")[1])]
        costa[alvo] = melhor
    return costa, lados

asyncio.run(main())
