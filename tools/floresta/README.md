# Otimizador da floresta 3D

Transforma a cena "Pine Forest with Montaigle Ruins" (Poly Haven, CC0) em `wwwroot/modelos/floresta.glb`, leve o bastante para navegador e celular.

O que ele faz:
1. **Folhagem** (agulhas dos pinheiros): mantém 1 a cada N "cartões" de agulhas e aumenta cada um, para a copa continuar cheia com bem menos vértices.
2. **Cópias** (instâncias): limita quantas vezes cada planta ou pedra se repete. Árvores têm orçamento maior.
3. **Troncos e ruínas** muito pesados são simplificados com meshoptimizer.

```bash
npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer
node otimizar.mjs entrada.glb floresta.glb 15000 40000 70000 160000
#                 (limite de vértices) (orçamento de cópias) (folhagem) (orçamento das árvores)
```
