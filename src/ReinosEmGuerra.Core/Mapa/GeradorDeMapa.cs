namespace ReinosEmGuerra.Core.Mapa;

/// <summary>
/// Gera um continente aleatório, mas sempre igual para a mesma semente
/// (assim dá para testar e para dois jogadores verem o mesmo mapa).
/// </summary>
public static class GeradorDeMapa
{
    public const int RaioDoTerritorio = 3;

    public static MapaDoMundo Gerar(int semente, int largura = 26, int altura = 18)
    {
        if (largura < 10 || altura < 8) throw new ArgumentOutOfRangeException(nameof(largura), "Mapa pequeno demais.");

        var ruidoAltura = new Ruido(semente);
        var ruidoUmidade = new Ruido(semente * 31 + 7);

        // 1) altura de cada célula: ruído suave + queda nas bordas (vira uma ilha/continente)
        var alturas = new Dictionary<Hexagono, double>();
        for (var linha = 0; linha < altura; linha++)
        for (var coluna = 0; coluna < largura; coluna++)
        {
            var h = Hexagono.DeColunaLinha(coluna, linha);
            double x = coluna + (linha & 1) * 0.5, y = linha * 0.866;
            var nx = x / largura * 2 - 1;
            var ny = y / (altura * 0.866) * 2 - 1;
            var borda = Math.Max(Math.Abs(nx), Math.Abs(ny));
            var valor = ruidoAltura.Fractal(x / 7, y / 7) - Math.Pow(borda, 3) * 0.9;
            alturas[h] = valor;
        }

        // 2) terreno por "fatias": 40% mais baixo é mar, topo vira montanha e colina
        var ordenadas = alturas.Values.OrderBy(v => v).ToArray();
        double Corte(double fracao) => ordenadas[(int)(fracao * (ordenadas.Length - 1))];
        double mar = Corte(0.42), colina = Corte(0.86), montanha = Corte(0.955);

        var terrenos = new Dictionary<Hexagono, Terreno>();
        foreach (var (h, v) in alturas)
        {
            var naBorda = h.Linha == 0 || h.Linha == altura - 1 || h.Coluna == 0 || h.Coluna == largura - 1;
            var c = h.Coluna + (h.Linha & 1) * 0.5;
            terrenos[h] = naBorda || v <= mar ? Terreno.Agua
                : v >= montanha ? Terreno.Montanha
                : v >= colina ? Terreno.Colina
                : ruidoUmidade.Fractal(c / 4.0, h.Linha / 4.0) > 0.56 ? Terreno.Floresta
                : Terreno.Campo;
        }

        // 3) capitais: campo mais perto de 1/4 e de 3/4 da largura
        var reinos = new List<ReinoNoMapa>
        {
            new(0, "Seu reino", "#c0392b", EscolherCapital(terrenos, largura * 0.25, altura / 2.0, null)),
        };
        reinos.Add(new(1, "Invasores", "#2e6fd1", EscolherCapital(terrenos, largura * 0.75, altura / 2.0, reinos[0].Capital)));

        // 4) território: terra a até 3 passos da capital; empate fica com quem chegou primeiro
        var dono = new Dictionary<Hexagono, int>();
        foreach (var reino in reinos)
            foreach (var h in AlcancePorTerra(terrenos, reino.Capital, RaioDoTerritorio))
                if (!dono.TryGetValue(h, out var atual) ||
                    h.DistanciaAte(reino.Capital) < h.DistanciaAte(reinos[atual].Capital))
                    dono[h] = reino.Id;

        var celulas = terrenos.Select(t => new Celula(t.Key, t.Value, dono.TryGetValue(t.Key, out var d) ? d : null));
        return new MapaDoMundo(largura, altura, celulas, reinos);
    }

    private static Hexagono EscolherCapital(Dictionary<Hexagono, Terreno> terrenos, double coluna, double linha, Hexagono? longeDe)
    {
        return terrenos
            .Where(t => t.Value == Terreno.Campo && t.Key.Vizinhos().Count(v => terrenos.GetValueOrDefault(v).EhTerra()) >= 4)
            .Where(t => longeDe is null || t.Key.DistanciaAte(longeDe.Value) >= RaioDoTerritorio * 2 + 1)
            .OrderBy(t => Math.Pow(t.Key.Coluna - coluna, 2) + Math.Pow(t.Key.Linha - linha, 2))
            .Select(t => t.Key)
            .DefaultIfEmpty(Hexagono.DeColunaLinha((int)coluna, (int)linha))
            .First();
    }

    /// <summary>Busca em largura (BFS): só anda por terra, até o raio pedido.</summary>
    private static IEnumerable<Hexagono> AlcancePorTerra(Dictionary<Hexagono, Terreno> terrenos, Hexagono inicio, int raio)
    {
        var visitados = new HashSet<Hexagono> { inicio };
        var fila = new Queue<Hexagono>([inicio]);
        while (fila.Count > 0)
        {
            var atual = fila.Dequeue();
            yield return atual;
            foreach (var v in atual.Vizinhos())
                if (terrenos.TryGetValue(v, out var t) && t.EhTerra() && v.DistanciaAte(inicio) <= raio && visitados.Add(v))
                    fila.Enqueue(v);
        }
    }

    /// <summary>Ruído de valor (value noise) simples, determinístico pela semente.</summary>
    private sealed class Ruido(int semente)
    {
        private double Valor(int x, int y)
        {
            unchecked
            {
                var h = semente * 374761393 + x * 668265263 + y * 2147483647;
                h = (h ^ (h >> 13)) * 1274126177;
                return ((h ^ (h >> 16)) & 0x7fffffff) / (double)int.MaxValue;
            }
        }

        private double Suave(double x, double y)
        {
            int x0 = (int)Math.Floor(x), y0 = (int)Math.Floor(y);
            double fx = x - x0, fy = y - y0;
            fx = fx * fx * (3 - 2 * fx);
            fy = fy * fy * (3 - 2 * fy);
            var a = Valor(x0, y0) + (Valor(x0 + 1, y0) - Valor(x0, y0)) * fx;
            var b = Valor(x0, y0 + 1) + (Valor(x0 + 1, y0 + 1) - Valor(x0, y0 + 1)) * fx;
            return a + (b - a) * fy;
        }

        public double Fractal(double x, double y) =>
            Suave(x, y) * 0.6 + Suave(x * 2.1 + 17, y * 2.1 + 5) * 0.3 + Suave(x * 4.3 + 3, y * 4.3 + 11) * 0.1;
    }
}
