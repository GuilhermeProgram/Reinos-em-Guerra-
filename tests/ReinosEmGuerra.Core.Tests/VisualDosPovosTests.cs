using ReinosEmGuerra.Core;
using ReinosEmGuerra.Core.Jogo;
using ReinosEmGuerra.Core.Mapa;

namespace ReinosEmGuerra.Core.Tests;

public class VisualDosPovosTests
{
    private static Unidade Guerreiro(Era era) =>
        new(1, TipoDeUnidade.Guerreiro, 0, new Hexagono(0, 0), LinhaDoGuerreiro.Para(era));

    [Theory]
    [InlineData(Era.Pedra, "Roma_Pedra")]
    [InlineData(Era.Antiga, "Roma_Antiga")]
    [InlineData(Era.Medieval, "Roma_Medieval")]
    [InlineData(Era.Polvora, "Roma_Polvora")]
    [InlineData(Era.Futuro, "Roma_Futuro")]
    public void Roma_tem_um_desenho_proprio_em_cada_era(Era era, string esperado)
    {
        var p = Partida.Nova(1, ImperadorId.JulioCesar);
        Assert.Equal(esperado, p.VisualDe(Guerreiro(era)));
    }

    [Theory]
    [InlineData(Era.Pedra, "Batedor")]
    [InlineData(Era.Antiga, "Lanceiro")]
    [InlineData(Era.Medieval, "Guerreiro")]
    [InlineData(Era.Polvora, "Mosqueteiro")]
    [InlineData(Era.Futuro, "Fuzileiro")]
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
