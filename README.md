# Reinos em Guerra

Tower defense com eras tecnológicas e imperadores da história, feito em **C#** com **Blazor WebAssembly**. Roda no navegador e pode ser instalado no celular como aplicativo (PWA).

> Projeto em desenvolvimento. Etapa atual: **1 de 5 (base do projeto)**.

## A ideia

Invasores marcham até o seu castelo. Você escolhe um imperador (Júlio César, Gengis Khan ou Qin Shi Huang), constrói torres, fazendas e minas, treina tropas e faz o reino evoluir da Era Antiga até a Era da Pólvora para sobreviver a 10 ondas.

## Tecnologias

| Parte | Tecnologia |
| --- | --- |
| Regras do jogo | C# (.NET 10), biblioteca sem dependência de interface |
| Interface | Blazor WebAssembly + PWA |
| Testes | xUnit |
| Publicação | GitHub Actions + GitHub Pages |

## Estrutura

```
src/
  ReinosEmGuerra.Core/    Regras do jogo em C# puro (recursos, eras, imperadores...)
  ReinosEmGuerra.Web/     Aplicação Blazor que roda no navegador
tests/
  ReinosEmGuerra.Core.Tests/   Testes automáticos das regras
```

A lógica do jogo fica separada da interface. Assim ela pode ser testada e reaproveitada depois em um app Android ou em uma versão para PC.

## Rodando localmente

Precisa do [.NET 10 SDK](https://dotnet.microsoft.com/download).

```bash
dotnet test                                  # roda os testes
dotnet run --project src/ReinosEmGuerra.Web  # abre o jogo em http://localhost:5000
```

Sem computador? Abra o repositório no **GitHub Codespaces** (botão Code → Codespaces) e rode os mesmos comandos no navegador.

## Roteiro

- [x] Etapa 1: base do projeto, testes, publicação automática e tela inicial
- [ ] Etapa 2: núcleo jogável (mapa, torre, inimigo e ondas)
- [ ] Etapa 3: economia, quartel, todas as torres e inimigos
- [ ] Etapa 4: eras, poderes dos imperadores e chefe final
- [ ] Etapa 5: ranking online, balanceamento e acabamento
- [ ] Versão 2: Modo Império (RTS com árvore de tecnologias)
