namespace ReinosEmGuerra.Core;

/// <summary>
/// As cinco eras do jogo, na ordem. Existem dois "relógios" de era:
/// a da partida (o mundo, que avança com os turnos) e a do jogador (a tecnologia que ele já pesquisou).
/// </summary>
public enum Era
{
    Pedra = 0,
    Antiga = 1,
    Medieval = 2,
    Polvora = 3,
    Futuro = 4,
}

public static class EraExtensions
{
    /// <summary>Nome da era para mostrar na tela.</summary>
    public static string Nome(this Era era) => era switch
    {
        Era.Pedra => "Idade da Pedra",
        Era.Antiga => "Era Antiga",
        Era.Medieval => "Era Medieval",
        Era.Polvora => "Era da Pólvora",
        Era.Futuro => "Era do Futuro",
        _ => throw new ArgumentOutOfRangeException(nameof(era)),
    };

    /// <summary>A próxima era, ou null se já estiver na última.</summary>
    public static Era? Proxima(this Era era) => era == Era.Futuro ? null : era + 1;
}
