namespace ReinosEmGuerra.Core;

/// <summary>
/// As nove eras do jogo, na ordem. Cada uma é batizada pelo material ou pela fonte de poder que domina
/// a guerra e a economia daquele tempo. Existem dois "relógios" de era:
/// a da partida (o mundo, que avança com os turnos) e a do jogador (a tecnologia que ele já pesquisou).
/// </summary>
public enum Era
{
    Pedra = 0,
    Cobre = 1,
    Bronze = 2,
    Ferro = 3,
    /// <summary>Era do comércio e das moedas: exércitos profissionais pagos em ouro.</summary>
    Ouro = 4,
    Aco = 5,
    Polvora = 6,
    Industrial = 7,
    /// <summary>A de hoje: o soldado é o de hoje e o que muda o mundo é a bomba nuclear.</summary>
    Atomica = 8,
}

public static class EraExtensions
{
    /// <summary>Nome da era para mostrar na tela.</summary>
    public static string Nome(this Era era) => era switch
    {
        Era.Pedra => "Idade da Pedra",
        Era.Cobre => "Era do Cobre",
        Era.Bronze => "Era do Bronze",
        Era.Ferro => "Era do Ferro",
        Era.Ouro => "Era do Ouro",
        Era.Aco => "Era do Aço",
        Era.Polvora => "Era da Pólvora",
        Era.Industrial => "Era Industrial",
        Era.Atomica => "Era Atômica",
        _ => throw new ArgumentOutOfRangeException(nameof(era)),
    };

    /// <summary>A próxima era, ou null se já estiver na última.</summary>
    public static Era? Proxima(this Era era) => era == Era.Atomica ? null : era + 1;
}
