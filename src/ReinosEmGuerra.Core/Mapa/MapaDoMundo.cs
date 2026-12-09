namespace ReinosEmGuerra.Core.Mapa;

public sealed record Celula(Hexagono Posicao, Terreno Terreno, int? Dono);

public sealed record ReinoNoMapa(int Id, string Nome, string Cor, Hexagono Capital);

/// <summary>Mapa de hexágonos já gerado: terreno de cada célula e a qual reino ela pertence.</summary>
public sealed class MapaDoMundo
{
    private readonly Dictionary<Hexagono, Celula> _celulas;

    public MapaDoMundo(int largura, int altura, IEnumerable<Celula> celulas, IReadOnlyList<ReinoNoMapa> reinos)
    {
        Largura = largura;
        Altura = altura;
        _celulas = celulas.ToDictionary(c => c.Posicao);
        Reinos = reinos;
    }

    public int Largura { get; }
    public int Altura { get; }
    public IReadOnlyList<ReinoNoMapa> Reinos { get; }
    public IEnumerable<Celula> Celulas => _celulas.Values;

    public Celula? Em(Hexagono h) => _celulas.GetValueOrDefault(h);

    public bool EstaDentro(Hexagono h) => _celulas.ContainsKey(h);

    /// <summary>Células de um reino que tocam em terra de outro dono: é onde desenhamos a fronteira.</summary>
    public bool EhFronteira(Celula c) =>
        c.Dono is not null && c.Posicao.Vizinhos().Any(v => Em(v) is { } viz && viz.Dono != c.Dono);
}
