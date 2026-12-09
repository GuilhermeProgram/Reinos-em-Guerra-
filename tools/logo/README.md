# Logo

`gerar_logo.py` gera `src/ReinosEmGuerra.Web/wwwroot/img/logo.svg` no estilo título de filme: metal escovado com relevo e luz (filtro `feSpecularLighting` do SVG). O texto vira desenho (path), então a logo não depende de fonte instalada.

Fonte: **Cinzel**, peso 900 (licença SIL Open Font License), de [google/fonts](https://github.com/google/fonts). O script espera o arquivo em `/tmp/fonts/Cinzel[wght].ttf`.

```bash
pip install fonttools
python3 gerar_logo.py serio logo.svg preview.svg   # paletas: serio, serio2, aco, ferro, bronze
```

A logo oficial usa a paleta `serio` (ferro grafite com borda dourada discreta, sem brilho de luz).
