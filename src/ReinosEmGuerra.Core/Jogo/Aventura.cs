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
    /// <summary>O construtor custa sempre o mesmo; o guerreiro custa o da tropa da era (veja <see cref="LinhaDoGuerreiro"/>).</summary>
    public static Recursos Construtor => new(Ouro: 20, Comida: 0);

    public static Recursos Cientista => new(Ouro: 25, Comida: 0);

    /// <summary>O colono é caro: carrega o povo e as ferramentas de uma cidade inteira. Cada colono funda uma cidade só.</summary>
    public static Recursos Colono => new(Ouro: 45, Comida: 0);

    /// <summary>Quantos turnos o colono fica no lugar montando a cidade antes de ela existir.</summary>
    public const int TurnosParaFundar = 2;

    /// <summary>Distância mínima (em hexágonos) entre duas cidades, para uma não ocupar o terreno da outra.</summary>
    public const int DistanciaEntreCidades = 3;

    /// <summary>O que cada cidade fundada rende por turno, além do terreno em volta dela.</summary>
    public static Recursos RendaDaCidade => new(Ouro: 1, Comida: 1);

    /// <summary>Quantas casas um construtor levanta antes de sair do jogo.</summary>
    public const int CasasPorConstrutor = 2;

    /// <summary>Quantos turnos dura cada era da partida (as 8 primeiras; a Era Atômica vai até o fim).</summary>
    public const int TurnosPorEra = 15;

    /// <summary>Quantas descobertas da era atual o reino precisa para entrar na era seguinte.</summary>
    public const int PesquisasPorEra = 3;

    /// <summary>Preço de uma descoberta desta era, pago quando o cientista começa na zona de pesquisa.</summary>
    public static Recursos Pesquisa(Era era) => new(Ouro: 15 + 10 * (int)era, Comida: 0);

    /// <summary>Quantos turnos o cientista fica na zona para descobrir uma tecnologia desta era (as últimas demoram mais).</summary>
    public static int TurnosDePesquisa(Era era) => 2 + (int)era / 3;

    public static int TurnosParaRecrutar(TipoDeUnidade t) => t == TipoDeUnidade.Colono ? 3 : 2;

    public static Recursos Casa => new(Ouro: 15, Comida: 0);
    public const int TurnosDaCasa = 2;

    /// <summary>O que cada casa pronta rende por turno.</summary>
    public static Recursos RendaDaCasa => new(Ouro: 1, Comida: 1);
}

/// <summary>Um recrutamento em andamento no castelo.</summary>
public sealed record Recrutamento(TipoDeUnidade Tipo, int TurnosRestantes, Tropa? Tropa = null)
{
    public string Nome => Tropa?.Nome ?? Tipo.ToString();
}
