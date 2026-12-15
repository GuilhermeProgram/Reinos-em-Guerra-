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
        new("Batedor",      Era.Pedra,    "bastão",                    8,  new(15, 0)),
        new("Lanceiro",     Era.Antiga,   "lança e escudo de madeira", 10, new(22, 0)),
        new("Espadachim",   Era.Medieval, "espada e escudo",           12, new(30, 0)),
        new("Mosqueteiro",  Era.Polvora,  "mosquete",                  14, new(40, 0)),
        new("Fuzileiro",    Era.Futuro,   "fuzil de plasma",           18, new(55, 0)),
    ];

    /// <summary>Tropas exclusivas: substituem a comum daquela era, só para aquele reino.</summary>
    private static readonly Tropa[] Especiais =
    [
        new("Legionário",        Era.Antiga,   "gládio e escudo retangular", 12, new(26, 0), ImperadorId.JulioCesar),
        new("Arqueiro montado",  Era.Medieval, "arco curto e cavalo",        12, new(34, 0), ImperadorId.GengisKhan),
        new("Besteiro",          Era.Antiga,   "besta de repetição",         10, new(24, 0), ImperadorId.QinShiHuang),
    ];

    /// <summary>A tropa que o reino treina quando está nesta era (a exclusiva, se tiver uma).</summary>
    public static Tropa Para(Era era, ImperadorId? reino = null) =>
        Especiais.FirstOrDefault(t => t.Era == era && t.Exclusiva == reino && reino is not null) ?? Comuns[(int)era];

    /// <summary>A linha completa de um reino, da primeira à última era.</summary>
    public static IReadOnlyList<Tropa> Do(ImperadorId? reino) =>
        Enum.GetValues<Era>().Select(e => Para(e, reino)).ToList();
}
