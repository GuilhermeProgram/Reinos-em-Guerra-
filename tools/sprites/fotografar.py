"""Gera a folha de imagens do mapa 2D a partir das peças 3D.

Uso (com o site publicado servido em http://localhost:8766):
    python3 tools/sprites/fotografar.py <pasta wwwroot publicada> <pasta wwwroot do projeto>
Saída: img/mapa-pecas.webp e img/mapa-pecas.json no projeto.
"""
import asyncio, base64, io, json, shutil, sys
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
    saida = PROJETO / "img"
    folha.save(saida / "mapa-pecas.webp", "WEBP", quality=88, method=6)
    (saida / "mapa-pecas.json").write_text(json.dumps({"medidas": med, "pecas": posicoes}, ensure_ascii=False, indent=1))
    print(len(nomes), "peças,", (saida / "mapa-pecas.webp").stat().st_size // 1024, "KB")

asyncio.run(main())
