namespace ReinosEmGuerra.Core;

/// <summary>As três eras tecnológicas do reino, na ordem em que são alcançadas.</summary>
public enum Era
{
    Antiga = 0,
    Medieval = 1,
    Polvora = 2,
}

public static class EraExtensions
{
    /// <summary>Nome da era para mostrar na tela.</summary>
    public static string Nome(this Era era) => era switch
    {
        Era.Antiga => "Era Antiga",
        Era.Medieval => "Era Medieval",
        Era.Polvora => "Era da Pólvora",
        _ => throw new ArgumentOutOfRangeException(nameof(era)),
    };

    /// <summary>A próxima era, ou null se já estiver na última.</summary>
    public static Era? Proxima(this Era era) => era == Era.Polvora ? null : era + 1;
}
