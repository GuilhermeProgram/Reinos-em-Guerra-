namespace ReinosEmGuerra.Core.Jogo;

/// <summary>
/// O tamanho da sede do reino. O jogo começa com uma aldeia de tendas
/// e o jogador decide quando pagar a obra para ela evoluir.
/// </summary>
public enum NivelDaVila
{
    Aldeia = 1,
    Vila = 2,
    Cidade = 3,
    Castelo = 4,
}

/// <summary>Uma obra em andamento na capital: para qual nível vai e quantos turnos faltam.</summary>
public sealed record Obra(NivelDaVila Para, int TurnosRestantes);

public static class NivelDaVilaExtensions
{
    public static string Nome(this NivelDaVila n) => n switch
    {
        NivelDaVila.Aldeia => "Aldeia",
        NivelDaVila.Vila => "Vila",
        NivelDaVila.Cidade => "Cidade",
        NivelDaVila.Castelo => "Castelo",
        _ => throw new ArgumentOutOfRangeException(nameof(n)),
    };

    public static string Descricao(this NivelDaVila n) => n switch
    {
        NivelDaVila.Aldeia => "Algumas tendas em volta de uma fogueira. Todo reino começa assim.",
        NivelDaVila.Vila => "Casas de madeira e um poço. O povo deixou de ser nômade.",
        NivelDaVila.Cidade => "Mercado, igreja e uma torre de vigia. O comércio chegou.",
        NivelDaVila.Castelo => "Muralhas de pedra. A capital virou uma fortaleza.",
        _ => throw new ArgumentOutOfRangeException(nameof(n)),
    };

    /// <summary>"uma vila", "um castelo": para frases.</summary>
    public static string ComArtigo(this NivelDaVila n) =>
        (n == NivelDaVila.Castelo ? "um " : "uma ") + n.Nome().ToLowerInvariant();

    /// <summary>O próximo nível, ou nulo se já for castelo.</summary>
    public static NivelDaVila? Proximo(this NivelDaVila n) => n == NivelDaVila.Castelo ? null : n + 1;

    /// <summary>Quanto custa a obra para chegar a este nível.</summary>
    public static Recursos CustoDaObra(this NivelDaVila para) => para switch
    {
        NivelDaVila.Vila => new(Ouro: 30, Comida: 0),
        NivelDaVila.Cidade => new(Ouro: 60, Comida: 0),
        NivelDaVila.Castelo => new(Ouro: 100, Comida: 0),
        _ => Recursos.Nenhum,
    };

    /// <summary>Quantos turnos a obra leva.</summary>
    public static int TurnosDeObra(this NivelDaVila para) => para switch
    {
        NivelDaVila.Vila => 2,
        NivelDaVila.Cidade => 3,
        NivelDaVila.Castelo => 4,
        _ => 0,
    };

    /// <summary>Tamanho mínimo do reino (em hexágonos) para começar a obra.</summary>
    public static int TerritorioMinimo(this NivelDaVila para) => para switch
    {
        NivelDaVila.Vila => 8,
        NivelDaVila.Cidade => 13,
        NivelDaVila.Castelo => 20,
        _ => 0,
    };

    /// <summary>O que a capital rende por turno, além do terreno: cada nível rende mais.</summary>
    public static Recursos Renda(this NivelDaVila n) => new(Ouro: (int)n - 1, Comida: (int)n - 1);

    /// <summary>Quantos hexágonos a capital enxerga: a torre de uma cidade vê mais longe que uma tenda.</summary>
    public static int Visao(this NivelDaVila n) => 1 + (int)n;
}
