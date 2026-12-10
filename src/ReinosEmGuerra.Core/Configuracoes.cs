namespace ReinosEmGuerra.Core;

/// <summary>Preferências do jogador. Os valores são sempre mantidos dentro dos limites válidos.</summary>
public sealed record Configuracoes
{
    public const int VolumeMaximo = 100;

    private readonly int _volumeMusica = 70;
    private readonly int _volumeEfeitos = 80;
    private readonly int _velocidade = 1;

    public int VolumeMusica { get => _volumeMusica; init => _volumeMusica = Math.Clamp(value, 0, VolumeMaximo); }
    public int VolumeEfeitos { get => _volumeEfeitos; init => _volumeEfeitos = Math.Clamp(value, 0, VolumeMaximo); }

    /// <summary>Velocidade inicial da partida: 1x ou 2x.</summary>
    public int Velocidade { get => _velocidade; init => _velocidade = value >= 2 ? 2 : 1; }

    public bool MostrarDicas { get; init; } = true;

    /// <summary>Efeitos de fundo animados (brasas). Pode ser desligado em celulares mais fracos.</summary>
    public bool AnimacoesDeFundo { get; init; } = true;

    /// <summary>
    /// Abre o mapa já em 3D. Desligado (padrão), o mapa abre em 2D visto de cima, que é bem mais leve;
    /// o 3D continua a um Ctrl (ou um toque no botão "3D") de distância.
    /// O nome mudou de "Cenario3D" de propósito: quem tinha o 3D salvo volta a começar no 2D.
    /// </summary>
    public bool MapaEm3D { get; init; }

    /// <summary>Mostra um contador de quadros por segundo (para conferir se o jogo está leve).</summary>
    public bool MostrarFps { get; init; }

    public static Configuracoes Padrao { get; } = new();
}
