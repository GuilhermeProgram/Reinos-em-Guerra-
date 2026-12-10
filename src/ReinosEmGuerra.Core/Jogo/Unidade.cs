using ReinosEmGuerra.Core.Mapa;

namespace ReinosEmGuerra.Core.Jogo;

/// <summary>
/// Tipos de tropa. Os de luta seguem as eras: o batedor (taco, idade da pedra) existe desde a aldeia;
/// o guerreiro (espada e escudo) só quando a capital já é uma vila.
/// </summary>
public enum TipoDeUnidade { Batedor, Guerreiro, Construtor }

public enum TipoDeTarefa { ConstruirCasa, Explorar }

/// <summary>Um trabalho que prende a tropa por alguns turnos (obra, exploração de caverna...).</summary>
public sealed record Tarefa(TipoDeTarefa Tipo, Hexagono Onde, int TurnosRestantes);

/// <summary>
/// Uma tropa no mapa. Andar e atacar são ações "avulsas" da própria tropa:
/// ela gasta só os pontos de movimento do turno, não recursos do reino.
/// Já construir e explorar prendem a tropa por turnos (ver <see cref="Tarefa"/>).
/// </summary>
public sealed class Unidade
{
    public Unidade(int id, TipoDeUnidade tipo, int dono, Hexagono posicao)
    {
        Id = id;
        Tipo = tipo;
        Dono = dono;
        Posicao = posicao;
        MovimentoRestante = MovimentoMaximo;
        Vida = VidaMaxima;
    }

    public int Id { get; }
    public TipoDeUnidade Tipo { get; }
    public int Dono { get; }
    public Hexagono Posicao { get; internal set; }

    public int MovimentoMaximo => 2;
    public int MovimentoRestante { get; internal set; }

    public int VidaMaxima => Tipo switch { TipoDeUnidade.Guerreiro => 12, TipoDeUnidade.Batedor => 8, _ => 6 };
    public int Vida { get; internal set; }

    /// <summary>Quantos hexágonos em volta a tropa enxerga (é ela quem explora o escuro).</summary>
    public int Visao => 1;

    public string Nome => Tipo switch
    {
        TipoDeUnidade.Batedor => "Batedor",
        TipoDeUnidade.Guerreiro => "Guerreiro",
        TipoDeUnidade.Construtor => "Construtor",
        _ => Tipo.ToString(),
    };

    /// <summary>O que a tropa está fazendo (nula = livre para andar).</summary>
    public Tarefa? Tarefa { get; internal set; }

    public bool Ocupada => Tarefa is not null;

    internal void NovoTurno() => MovimentoRestante = Ocupada ? 0 : MovimentoMaximo;
}
