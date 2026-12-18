namespace ReinosEmGuerra.Core.Jogo;

/// <summary>
/// Uma versão do guerreiro numa era: nome, o que carrega, vida e custo.
/// Todo reino tem a mesma "ideia" de guerreiro, que evolui com as eras; alguns reinos têm
/// uma versão exclusiva em certas eras (<see cref="Exclusiva"/>).
/// </summary>
public sealed record Tropa(string Nome, Era Era, string Equipamento, int Vida, Recursos Custo, ImperadorId? Exclusiva = null)
{
    public bool EhExclusiva => Exclusiva is not null;
}

/// <summary>O catálogo da linha do guerreiro: uma tropa por era, e as exclusivas de cada reino.</summary>
public static class LinhaDoGuerreiro
{
    /// <summary>A tropa de todos os reinos em cada era (índice = era).</summary>
    private static readonly Tropa[] Comuns =
    [
        new("Batedor",        Era.Pedra,      "bastão e lança de pedra",           8,  new(15, 0)),
        new("Machadeiro",     Era.Cobre,      "machado de cobre e arco simples",   9,  new(18, 0)),
        new("Lanceiro",       Era.Bronze,     "lança de bronze e escudo redondo",  11, new(24, 0)),
        new("Espadachim",     Era.Ferro,      "espada de ferro e escudo",          13, new(30, 0)),
        new("Mercenário",     Era.Ouro,       "espada, elmo de bronze e soldo em moedas", 14, new(36, 0)),
        new("Homem de armas", Era.Aco,        "espada, armadura de placas e besta", 16, new(42, 0)),
        new("Mosqueteiro",    Era.Polvora,    "mosquete",                          17, new(50, 0)),
        new("Fuzileiro",      Era.Industrial, "fuzil de ferrolho e capacete",      19, new(60, 0)),
        new("Soldado",        Era.Atomica,    "fuzil de assalto, colete e capacete", 22, new(75, 0)),
    ];

    /// <summary>Tropas exclusivas: substituem a comum daquela era, só para aquele reino.</summary>
    private static readonly Tropa[] Especiais =
    [
        new("Legionário",        Era.Ferro, "gládio e escudo retangular", 14, new(34, 0), ImperadorId.JulioCesar),
        new("Arqueiro montado",  Era.Aco,   "arco curto e cavalo",        15, new(46, 0), ImperadorId.GengisKhan),
        new("Besteiro",          Era.Ferro, "besta de repetição",         12, new(32, 0), ImperadorId.QinShiHuang),
    ];

    /// <summary>A tropa que o reino treina quando está nesta era (a exclusiva, se tiver uma).</summary>
    public static Tropa Para(Era era, ImperadorId? reino = null) =>
        Especiais.FirstOrDefault(t => t.Era == era && t.Exclusiva == reino && reino is not null) ?? Comuns[(int)era];

    /// <summary>A linha completa de um reino, da primeira à última era.</summary>
    public static IReadOnlyList<Tropa> Do(ImperadorId? reino) =>
        Enum.GetValues<Era>().Select(e => Para(e, reino)).ToList();
}
