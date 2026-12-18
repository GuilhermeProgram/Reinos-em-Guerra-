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
    [InlineData(Era.Pedra, "Batedor")]
    [InlineData(Era.Cobre, "Batedor")]
    [InlineData(Era.Bronze, "Lanceiro")]
    [InlineData(Era.Ferro, "Lanceiro")]
    [InlineData(Era.Ouro, "Guerreiro")]
    [InlineData(Era.Aco, "Guerreiro")]
    [InlineData(Era.Polvora, "Mosqueteiro")]
    [InlineData(Era.Industrial, "Fuzileiro")]
    [InlineData(Era.Atomica, "Soldado")]
    public void Povo_sem_arte_propria_usa_o_desenho_generico_da_era(Era era, string esperado)
    {
        var p = Partida.Nova(1, ImperadorId.GengisKhan);
        Assert.Equal(esperado, p.VisualDe(Guerreiro(era)));
    }

    [Fact]
    public void Unidades_que_nao_sao_guerreiros_mantem_o_desenho()
    {
        var p = Partida.Nova(1, ImperadorId.JulioCesar);
        var c = new Unidade(2, TipoDeUnidade.Colono, 0, new Hexagono(0, 0));
        Assert.Equal("Colono", p.VisualDe(c));
    }
}
