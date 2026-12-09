# Logo

`gerar_logo.py` gera `src/ReinosEmGuerra.Web/wwwroot/img/logo.svg`. O texto vira desenho (path), então a logo não depende de fonte instalada.

Fontes usadas (licença SIL Open Font License), baixadas de [google/fonts](https://github.com/google/fonts):

- UnifrakturMaguntia: letra gótica do título, pintada como tinta sobre pergaminho rasgado

```bash
pip install fonttools
# coloque as fontes em /tmp/fonts e rode:
python3 gerar_logo.py logo.svg preview.svg
```
