using ReinosEmGuerra.Core.Mapa;

namespace ReinosEmGuerra.Core.Jogo;

public enum TipoDeLocal { Caverna, Ruina }

/// <summary>Um lugar do mapa que vale a pena explorar. Só dá para explorar uma vez.</summary>
public sealed record LocalDeAventura(TipoDeLocal Tipo, bool Explorado = false)
{
    public string Nome => Tipo == TipoDeLocal.Caverna ? "Caverna" : "Ruínas antigas";

    /// <summary>Quantos turnos a tropa fica presa explorando.</summary>
    public int Turnos => Tipo == TipoDeLocal.Caverna ? 3 : 2;

    public string Descricao => Tipo == TipoDeLocal.Caverna
        ? "Uma boca escura na encosta. Pode guardar tesouros... ou alguma criatura."
        : "Pedras de um povo esquecido. Pode haver ouro, mapas ou sobreviventes.";
}

/// <summary>Custos das ações do castelo e das tropas (um só lugar para ajustar o equilíbrio do jogo).</summary>
public static class Custos
{
    public static Recursos Recrutar(TipoDeUnidade t) => t switch
    {
        TipoDeUnidade.Guerreiro => new(Ouro: 30, Comida: 0),
        TipoDeUnidade.Batedor => new(Ouro: 15, Comida: 0),
        _ => new(Ouro: 20, Comida: 0),
    };

    /// <summary>Tamanho mínimo da capital para treinar cada tropa (as armas melhoram com as eras).</summary>
    public static NivelDaVila NivelParaRecrutar(TipoDeUnidade t) => t switch
    {
        TipoDeUnidade.Guerreiro => NivelDaVila.Vila,
        _ => NivelDaVila.Aldeia,
    };

    public static int TurnosParaRecrutar(TipoDeUnidade t) => 2;

    public static Recursos Casa => new(Ouro: 15, Comida: 0);
    public const int TurnosDaCasa = 2;

    /// <summary>O que cada casa pronta rende por turno.</summary>
    public static Recursos RendaDaCasa => new(Ouro: 1, Comida: 1);
}

/// <summary>Um recrutamento em andamento no castelo.</summary>
public sealed record Recrutamento(TipoDeUnidade Tipo, int TurnosRestantes);
