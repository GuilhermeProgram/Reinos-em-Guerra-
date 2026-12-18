using ReinosEmGuerra.Core;
using ReinosEmGuerra.Core.Jogo;
using ReinosEmGuerra.Core.Mapa;

namespace ReinosEmGuerra.Core.Tests;

public class VisualDosPovosTests
{
    private static Unidade Guerreiro(Era era) =>
        new(1, TipoDeUnidade.Guerreiro, 0, new Hexagono(0, 0), LinhaDoGuerreiro.Para(era));

    [Theory]
    [InlineData(Era.Pedra)]
    [InlineData(Era.Cobre)]
    [InlineData(Era.Bronze)]
    [InlineData(Era.Ferro)]
    [InlineData(Era.Ouro)]
    [InlineData(Era.Aco)]
    [InlineData(Era.Polvora)]
    [InlineData(Era.Industrial)]
    [InlineData(Era.Atomica)]
    public void Roma_tem_um_desenho_proprio_em_cada_era(Era era)
    {
        var p = Partida.Nova(1, ImperadorId.JulioCesar);
        Assert.Equal($"Roma_{era}", p.VisualDe(Guerreiro(era)));
    }

    [Theory]
    [InlineData(ImperadorId.GengisKhan, "Mongolia")]
    [InlineData(ImperadorId.QinShiHuang, "China")]
    public void Cada_povo_tem_o_seu_guerreiro_em_cada_era(ImperadorId reino, string povo)
    {
        var p = Partida.Nova(1, reino);
        foreach (var era in Enum.GetValues<Era>())
            Assert.Equal($"{povo}_{era}", p.VisualDe(Guerreiro(era)));
    }

    [Theory]
    [InlineData(Era.Pedra, "Batedor")]
    [InlineData(Era.Cobre, "Batedor")]
    [InlineData(Era.Bronze, "Lanceiro")]
    [InlineData(Era.Ferro, "Lanceiro")]
    [InlineData(Era.Ouro, "Guerreiro")]
    [InlineData(Era.Aco, "Guerreiro")]
    [InlineData(Era.Polvora, "Mosqueteiro")]
    [InlineData(Era.Industrial, "Fuzileiro")]
    [InlineData(Era.Atomica, "Soldado")]
    public void Sem_povo_vale_o_desenho_generico_da_era(Era era, string esperado)
    {
        var p = Partida.Nova(1);
        Assert.Equal(esperado, p.VisualDe(Guerreiro(era)));
    }

    [Fact]
    public void Construtor_cientista_e_colono_tambem_sao_do_povo()
    {
        var p = Partida.Nova(1, ImperadorId.JulioCesar);
        var c = new Unidade(2, TipoDeUnidade.Colono, 0, new Hexagono(0, 0));
        Assert.Equal("Roma_Colono", p.VisualDe(c));
    }
}
