using ReinosEmGuerra.Core.Mapa;

namespace ReinosEmGuerra.Core.Jogo;

/// <summary>
/// Tipos de tropa. O guerreiro é um só e evolui com as eras (veja <see cref="LinhaDoGuerreiro"/>):
/// bastão na Idade da Pedra, lança, espada, mosquete... O construtor levanta casas (só duas) e
/// o cientista vai até a zona de pesquisa para descobrir a tecnologia da próxima era
/// e o colono funda uma cidade nova (só uma: depois de fundar, ele vira morador e sai do jogo).
/// </summary>
public enum TipoDeUnidade { Guerreiro, Construtor, Cientista, Colono }

public enum TipoDeTarefa { ConstruirCasa, Explorar, Pesquisar, FundarCidade }

/// <summary>Um trabalho que prende a tropa por alguns turnos (obra, exploração de caverna...).</summary>
public sealed record Tarefa(TipoDeTarefa Tipo, Hexagono Onde, int TurnosRestantes);

/// <summary>
/// Uma tropa no mapa. Andar e atacar são ações "avulsas" da própria tropa:
/// ela gasta só os pontos de movimento do turno, não recursos do reino.
/// Já construir e explorar prendem a tropa por turnos (ver <see cref="Tarefa"/>).
/// </summary>
public sealed class Unidade
{
    public Unidade(int id, TipoDeUnidade tipo, int dono, Hexagono posicao, Tropa? tropa = null)
    {
        Id = id;
        Tipo = tipo;
        Tropa = tipo == TipoDeUnidade.Guerreiro ? tropa ?? LinhaDoGuerreiro.Para(Era.Pedra) : null;
        Dono = dono;
        Posicao = posicao;
        MovimentoRestante = MovimentoMaximo;
        Vida = VidaMaxima;
    }

    public int Id { get; }
    public TipoDeUnidade Tipo { get; }

    /// <summary>A versão do guerreiro (nome, equipamento, era). Nula para o construtor.</summary>
    public Tropa? Tropa { get; }

    /// <summary>Quantas casas este construtor já terminou. Ao terminar a segunda, ele sai do jogo.</summary>
    public int CasasFeitas { get; internal set; }

    /// <summary>
    /// Qual desenho genérico usar na tela (o de quem não tem arte própria): um por era na linha do guerreiro.
    /// Para o desenho de um povo específico, use <see cref="Partida.VisualDe"/>.
    /// </summary>
    public string Visual => Tipo != TipoDeUnidade.Guerreiro ? Tipo.ToString() : VisualGenerico(Tropa!.Era);

    /// <summary>Provisório para os povos sem arte própria: o desenho de uma era vale também para a vizinha (Cobre usa o da Pedra, Ferro o do Bronze, Aço o do Ouro).</summary>
    internal static string VisualGenerico(Era era) => era switch
    {
        Era.Pedra or Era.Cobre => "Batedor",
        Era.Bronze or Era.Ferro => "Lanceiro",
        Era.Ouro or Era.Aco => "Guerreiro",
        Era.Polvora => "Mosqueteiro",
        Era.Industrial => "Fuzileiro",
        _ => "Soldado",
    };

    public int Dono { get; }
    public Hexagono Posicao { get; internal set; }

    public int MovimentoMaximo => 2;
    public int MovimentoRestante { get; internal set; }

    /// <summary>Vida a mais que as descobertas do reino deram a esta tropa quando ela foi treinada.</summary>
    internal int VidaExtra { get; set; }

    public int VidaMaxima => (Tropa?.Vida ?? (Tipo == TipoDeUnidade.Cientista ? 5 : Tipo == TipoDeUnidade.Colono ? 4 : 6)) + VidaExtra;
    public int Vida { get; internal set; }

    /// <summary>Quantos hexágonos em volta a tropa enxerga (é ela quem explora o escuro).</summary>
    public int Visao => 1;

    public string Nome => Tropa?.Nome ?? Tipo.ToString();

    /// <summary>O que a tropa está fazendo (nula = livre para andar).</summary>
    public Tarefa? Tarefa { get; internal set; }

    public bool Ocupada => Tarefa is not null;

    internal void NovoTurno() => MovimentoRestante = Ocupada ? 0 : MovimentoMaximo;
}
