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

    /// <summary>Cenário 3D realista atrás do menu. Desligado, o menu usa a ilustração leve (bom para celular fraco).</summary>
    public bool Cenario3D { get; init; } = true;

    public static Configuracoes Padrao { get; } = new();
}
