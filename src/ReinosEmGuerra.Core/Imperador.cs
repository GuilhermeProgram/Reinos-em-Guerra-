namespace ReinosEmGuerra.Core;

public enum ImperadorId { JulioCesar, GengisKhan, QinShiHuang }

/// <summary>Dados de um imperador: quem é, o bônus fixo e o poder especial.</summary>
public sealed record Imperador(
    ImperadorId Id,
    string Nome,
    string Reino,
    string Bonus,
    string Poder,
    string DescricaoPoder,
    double BonusVidaTropas = 0,
    double BonusVelocidadeTiro = 0,
    double DescontoConstrucao = 0)
{
    /// <summary>Os imperadores disponíveis no jogo.</summary>
    public static IReadOnlyList<Imperador> Todos { get; } =
    [
        new(ImperadorId.JulioCesar, "Júlio César", "Roma",
            "Tropas com 20% mais vida",
            "Legião", "Convoca um grupo de soldados na estrada.",
            BonusVidaTropas: 0.2),
        new(ImperadorId.GengisKhan, "Gengis Khan", "Mongólia",
            "Torres de tiro 20% mais rápidas",
            "Chuva de flechas", "Causa dano em todos os inimigos de uma área.",
            BonusVelocidadeTiro: 0.2),
        new(ImperadorId.QinShiHuang, "Qin Shi Huang", "China",
            "Construções 20% mais baratas",
            "Muralha", "Bloqueia a estrada por alguns segundos.",
            DescontoConstrucao: 0.2),
    ];

    public static Imperador Obter(ImperadorId id) => Todos.First(i => i.Id == id);

    /// <summary>Custo final de uma construção para este imperador.</summary>
    public Recursos CustoComBonus(Recursos custoBase) => custoBase.ComDesconto(DescontoConstrucao);
}
