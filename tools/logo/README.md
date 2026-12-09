# Logo

`gerar_logo.py` gera `src/ReinosEmGuerra.Web/wwwroot/img/logo.svg`: letras tortas, rachadas e corroídas. O texto vira desenho (path), então a logo não depende de fonte instalada.

Fonte: **New Rocker** (licença SIL Open Font License), de [google/fonts](https://github.com/google/fonts).

```bash
pip install fonttools
python3 gerar_logo.py NewRocker-Regular.ttf logo.svg preview.svg
```

A semente aleatória é fixa, então o resultado é sempre o mesmo. Mude `random.Random(42)` ou as sementes das rachaduras para gerar variações.
