namespace ReinosEmGuerra.Core;

public enum ModoDeJogoId { Defesa, Imperio }

/// <summary>Os modos de jogo e se já estão disponíveis.</summary>
public sealed record ModoDeJogo(ModoDeJogoId Id, string Nome, string Descricao, bool Disponivel)
{
    public static IReadOnlyList<ModoDeJogo> Todos { get; } =
    [
        new(ModoDeJogoId.Defesa, "Defesa",
            "Segure 10 ondas de invasores numa estrada até o seu castelo. Construa torres, cuide da economia e avance de era.",
            Disponivel: true),
        new(ModoDeJogoId.Imperio, "Império",
            "Faça o reino crescer de 3000 a.C. a 1800 d.C., pesquise tecnologias e comande tropas contra reinos rivais.",
            Disponivel: false),
    ];
}
