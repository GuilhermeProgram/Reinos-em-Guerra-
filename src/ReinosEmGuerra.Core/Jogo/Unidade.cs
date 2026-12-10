using ReinosEmGuerra.Core.Mapa;

namespace ReinosEmGuerra.Core.Jogo;

public enum TipoDeUnidade { Guerreiro }

/// <summary>
/// Uma tropa no mapa. Andar e atacar são ações "avulsas" da própria tropa:
/// ela gasta só os pontos de movimento do turno, não recursos do reino.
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

    public int MovimentoMaximo => Tipo switch { TipoDeUnidade.Guerreiro => 2, _ => 1 };
    public int MovimentoRestante { get; internal set; }

    public int VidaMaxima => Tipo switch { TipoDeUnidade.Guerreiro => 10, _ => 5 };
    public int Vida { get; internal set; }

    /// <summary>Quantos hexágonos em volta a tropa enxerga (é ela quem explora o escuro).</summary>
    public int Visao => 1;

    public string Nome => Tipo switch { TipoDeUnidade.Guerreiro => "Guerreiro", _ => Tipo.ToString() };

    internal void NovoTurno() => MovimentoRestante = MovimentoMaximo;
}
