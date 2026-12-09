using ReinosEmGuerra.Core.Jogo;
using ReinosEmGuerra.Core.Mapa;

namespace ReinosEmGuerra.Core.Tests;

public class PartidaTests
{
    [Fact]
    public void Reino_comeca_pequeno_na_capital()
    {
        var p = Partida.Nova(2026);

        Assert.Contains(p.Capital, p.Territorio);
        Assert.True(p.Territorio.Count <= 7);
        Assert.All(p.Territorio, h => Assert.True(h.DistanciaAte(p.Capital) <= 1));
        Assert.Equal(1, p.Turno);
    }

    [Fact]
    public void Mapa_comeca_escuro_longe_do_reino()
    {
        var p = Partida.Nova(2026);
        var inimigo = p.Mapa.Reinos[1].Capital;

        Assert.Equal(Visibilidade.Visivel, p.VisibilidadeDe(p.Capital));
        Assert.Equal(Visibilidade.Oculto, p.VisibilidadeDe(inimigo));
        Assert.True(p.Mapa.Celulas.Count(c => p.VisibilidadeDe(c.Posicao) == Visibilidade.Oculto) > p.Mapa.Celulas.Count() / 2);
    }

    [Fact]
    public void Passar_turno_recolhe_ouro_e_avanca_o_contador()
    {
        var p = Partida.Nova(2026);
        var ouroAntes = p.Tesouro.Saldo.Ouro;
        var renda = p.RendaPorTurno();

        p.PassarTurno();

        Assert.Equal(2, p.Turno);
        Assert.Equal(ouroAntes + renda.Ouro, p.Tesouro.Saldo.Ouro);
    }

    [Fact]
    public void Com_o_tempo_o_reino_cresce_e_descobre_mais_mapa()
    {
        var p = Partida.Nova(2026);
        var tamanho = p.Territorio.Count;
        var ocultos = p.Mapa.Celulas.Count(c => p.VisibilidadeDe(c.Posicao) == Visibilidade.Oculto);

        for (var i = 0; i < 10; i++) p.PassarTurno();

        Assert.True(p.Territorio.Count > tamanho);
        Assert.True(p.Mapa.Celulas.Count(c => p.VisibilidadeDe(c.Posicao) == Visibilidade.Oculto) < ocultos);
    }

    [Fact]
    public void Reino_so_cresce_por_terra_e_encostado_no_territorio()
    {
        var p = Partida.Nova(7);
        for (var i = 0; i < 15; i++) p.PassarTurno();

        Assert.All(p.Territorio, h =>
        {
            Assert.NotEqual(Terreno.Agua, p.Mapa.Em(h)!.Terreno);
            Assert.True(h == p.Capital || h.Vizinhos().Any(p.Territorio.Contains));
        });
    }

    [Fact]
    public void Area_explorada_nunca_volta_a_ficar_oculta()
    {
        var p = Partida.Nova(1);
        var explorados = p.Mapa.Celulas.Where(c => p.VisibilidadeDe(c.Posicao) != Visibilidade.Oculto).Select(c => c.Posicao).ToList();

        for (var i = 0; i < 5; i++) p.PassarTurno();

        Assert.All(explorados, h => Assert.NotEqual(Visibilidade.Oculto, p.VisibilidadeDe(h)));
    }

    [Fact]
    public void Cresce_no_maximo_um_hexagono_por_turno_e_fica_mais_caro()
    {
        var p = Partida.Nova(2026);
        var custoInicial = p.ComidaParaCrescer;
        for (var i = 0; i < 12; i++)
        {
            var antes = p.Territorio.Count;
            p.PassarTurno();
            Assert.InRange(p.Territorio.Count - antes, 0, 1);
        }
        Assert.True(p.ComidaParaCrescer > custoInicial);
    }

    [Theory]
    [InlineData(Terreno.Campo, 0, 2)]
    [InlineData(Terreno.Floresta, 1, 1)]
    [InlineData(Terreno.Colina, 2, 0)]
    [InlineData(Terreno.Agua, 0, 0)]
    public void Cada_terreno_rende_o_seu(Terreno terreno, int ouro, int comida)
    {
        Assert.Equal(new Recursos(ouro, comida), Partida.Rende(terreno));
    }
}
