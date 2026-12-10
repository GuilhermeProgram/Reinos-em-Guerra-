using ReinosEmGuerra.Core.Mapa;

namespace ReinosEmGuerra.Core.Jogo;

/// <summary>
/// Caminho mais barato entre hexágonos (algoritmo de Dijkstra), respeitando o custo de cada terreno.
/// Com poucos hexágonos por turno, ele é simples e rápido o bastante.
/// </summary>
public static class Caminhos
{
    /// <summary>Todos os hexágonos alcançáveis com o movimento disponível, com o custo para chegar.</summary>
    public static Dictionary<Hexagono, int> Alcance(MapaDoMundo mapa, Hexagono inicio, int movimento, Func<Hexagono, bool>? bloqueado = null)
    {
        var custo = new Dictionary<Hexagono, int> { [inicio] = 0 };
        var fila = new PriorityQueue<Hexagono, int>();
        fila.Enqueue(inicio, 0);
        while (fila.TryDequeue(out var atual, out var gasto))
        {
            if (gasto > custo[atual]) continue;
            foreach (var viz in atual.Vizinhos())
            {
                if (mapa.Em(viz) is not { } celula || !celula.Terreno.EhTerra()) continue;
                if (bloqueado?.Invoke(viz) == true) continue;
                var novo = gasto + celula.Terreno.CustoDeMovimento();
                if (novo > movimento || (custo.TryGetValue(viz, out var antigo) && antigo <= novo)) continue;
                custo[viz] = novo;
                fila.Enqueue(viz, novo);
            }
        }
        return custo;
    }

    /// <summary>Caminho (sem o ponto de partida) até o destino, ou nulo se não der para chegar.</summary>
    public static IReadOnlyList<Hexagono>? Ate(MapaDoMundo mapa, Hexagono inicio, Hexagono destino, int movimento, Func<Hexagono, bool>? bloqueado = null)
    {
        var custo = Alcance(mapa, inicio, movimento, bloqueado);
        if (!custo.ContainsKey(destino) || destino == inicio) return null;

        // volta do destino até o início escolhendo sempre o vizinho que "explica" o custo
        var caminho = new List<Hexagono> { destino };
        var atual = destino;
        while (atual != inicio)
        {
            var passoCusto = mapa.Em(atual)!.Terreno.CustoDeMovimento();
            atual = atual.Vizinhos().First(v => custo.TryGetValue(v, out var c) && c == custo[atual] - passoCusto);
            if (atual != inicio) caminho.Add(atual);
        }
        caminho.Reverse();
        return caminho;
    }
}
