namespace ReinosEmGuerra.Core.Jogo;

/// <summary>Os seis caminhos da árvore de pesquisa. O jogador escolhe onde focar.</summary>
public enum Ramo { Navegacao, Agricultura, Metalurgia, Comercio, Construcao, Guerra }

/// <summary>O que uma descoberta dá ao reino na hora em que é pesquisada (os bônus de todas somam).</summary>
public readonly record struct Bonus(int Visao = 0, int Comida = 0, int Ouro = 0, int VidaDaTropa = 0, int DescontoDaCapital = 0)
{
    public static Bonus operator +(Bonus a, Bonus b) => new(a.Visao + b.Visao, a.Comida + b.Comida, a.Ouro + b.Ouro,
        a.VidaDaTropa + b.VidaDaTropa, a.DescontoDaCapital + b.DescontoDaCapital);

    /// <summary>O texto curto do efeito, para mostrar na tela.</summary>
    public string Texto()
    {
        var partes = new List<string>();
        if (Visao > 0) partes.Add($"+{Visao} visão");
        if (Comida > 0) partes.Add($"+{Comida} comida por turno");
        if (Ouro > 0) partes.Add($"+{Ouro} ouro por turno");
        if (VidaDaTropa > 0) partes.Add($"+{VidaDaTropa} vida das tropas novas");
        if (DescontoDaCapital > 0) partes.Add($"-{DescontoDaCapital}% no custo de evoluir a capital");
        return string.Join(", ", partes);
    }
}

/// <summary>Uma tecnologia da árvore: um ramo, uma era, um nome e um bônus.</summary>
public sealed record Descoberta(string Id, string Nome, Ramo Ramo, Era Era, Bonus Bonus)
{
    public Recursos Custo => Custos.Pesquisa(Era);
    public int Turnos => Custos.TurnosDePesquisa(Era);
}

/// <summary>
/// A árvore de pesquisa: 6 ramos × 9 eras = 54 descobertas. Para entrar na era seguinte o reino precisa de
/// <see cref="Custos.PesquisasPorEra"/> descobertas da era atual, à escolha do jogador; as outras ficam para depois.
/// </summary>
public static class Arvore
{
    public static string NomeDoRamo(this Ramo r) => r switch
    {
        Ramo.Navegacao => "Navegação",
        Ramo.Agricultura => "Agricultura",
        Ramo.Metalurgia => "Metalurgia",
        Ramo.Comercio => "Comércio",
        Ramo.Construcao => "Construção",
        _ => "Guerra",
    };

    public static string DescricaoDoRamo(this Ramo r) => r switch
    {
        Ramo.Navegacao => "Enxerga e explora mais longe",
        Ramo.Agricultura => "Mais comida para crescer",
        Ramo.Metalurgia => "Minas rendem mais e tropas resistem mais",
        Ramo.Comercio => "Mais ouro",
        Ramo.Construcao => "Capital mais barata de evoluir",
        _ => "Tropas mais resistentes",
    };

    // nomes por ramo, uma por era (Pedra, Cobre, Bronze, Ferro, Ouro, Aço, Pólvora, Industrial, Atômica)
    private static readonly string[][] Nomes =
    [
        ["Tronco oco", "Canoa de couro", "Barco a remo", "Trirreme", "Porto comercial", "Bússola e caravela", "Galeão", "Navio a vapor", "Radar e satélite"],
        ["Coleta organizada", "Arado de madeira", "Irrigação", "Arado de ferro", "Celeiros e silos", "Rotação de culturas", "Milho e batata", "Fertilizante", "Trator"],
        ["Pedra lascada", "Cobre fundido", "Liga de bronze", "Ferro forjado", "Ouro e prata", "Aço temperado", "Alto-forno", "Aço industrial", "Ligas modernas"],
        ["Escambo", "Troca de sal", "Balança e pesos", "Estradas e mercados", "Moeda cunhada", "Letra de câmbio", "Companhias de comércio", "Banco e bolsa", "Mercado global"],
        ["Cabana", "Casa de barro", "Tijolo", "Muralha de pedra", "Aqueduto", "Castelo", "Fortaleza abaluartada", "Fábrica e ferrovia", "Concreto armado"],
        ["Lança de pedra", "Arco", "Lança de bronze", "Falange e legião", "Soldo e disciplina", "Armadura de placas", "Mosquete", "Fuzil de ferrolho", "Fuzil de assalto"],
    ];

    private static Bonus BonusDe(Ramo ramo, int era) => ramo switch
    {
        // visão nas eras ímpares (novas rotas), ouro de porto nas pares
        Ramo.Navegacao => era is 1 or 3 or 5 or 7 ? new(Visao: 1) : new(Ouro: 1),
        Ramo.Agricultura => new(Comida: 1),
        Ramo.Metalurgia => era % 2 == 0 ? new(Ouro: 1) : new(VidaDaTropa: 1),
        Ramo.Comercio => era == (int)Era.Ouro ? new(Ouro: 2) : new(Ouro: 1),
        Ramo.Construcao => new(DescontoDaCapital: 5),
        _ => new(VidaDaTropa: 1),
    };

    public static IReadOnlyList<Descoberta> Todas { get; } =
        Enum.GetValues<Ramo>().SelectMany(r => Enum.GetValues<Era>().Select(e =>
            new Descoberta($"{r.ToString().ToLowerInvariant()}-{(int)e}", Nomes[(int)r][(int)e], r, e, BonusDe(r, (int)e)))).ToList();

    public static Descoberta? Buscar(string id) => Todas.FirstOrDefault(d => d.Id == id);

    public static IEnumerable<Descoberta> DaEra(Era era) => Todas.Where(d => d.Era == era);

    public static Descoberta De(Ramo ramo, Era era) => Todas.First(d => d.Ramo == ramo && d.Era == era);
}
