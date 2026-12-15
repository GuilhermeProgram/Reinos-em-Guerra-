using ReinosEmGuerra.Core.Jogo;
using ReinosEmGuerra.Core.Mapa;

namespace ReinosEmGuerra.Core.Tests;

public class UnidadeTests
{
    [Fact]
    public void Partida_comeca_com_um_batedor_da_idade_da_pedra_perto_do_castelo()
    {
        var p = Partida.Nova(2026);
        var g = Assert.Single(p.Unidades);

        Assert.Equal(TipoDeUnidade.Guerreiro, g.Tipo);
        Assert.Equal("Batedor", g.Nome);
        Assert.Equal(Era.Pedra, g.Tropa!.Era);
        Assert.True(g.Posicao.DistanciaAte(p.Capital) <= 1);
        Assert.Equal(g.MovimentoMaximo, g.MovimentoRestante);
    }

    [Fact]
    public void Guerreiro_so_alcanca_terra_dentro_do_movimento()
    {
        var p = Partida.Nova(2026);
        var g = p.Unidades[0];

        var alcance = p.AlcanceDe(g);

        Assert.NotEmpty(alcance);
        Assert.All(alcance, h =>
        {
            Assert.True(p.Mapa.Em(h)!.Terreno.EhTerra());
            Assert.True(h.DistanciaAte(g.Posicao) <= g.MovimentoMaximo);
        });
    }

    [Fact]
    public void Andar_gasta_movimento_e_o_turno_seguinte_devolve()
    {
        var p = Partida.Nova(2026);
        var g = p.Unidades[0];
        var destino = p.AlcanceDe(g).First(h => p.Mapa.Em(h)!.Terreno == Terreno.Campo);

        var caminho = p.Mover(g, destino);

        Assert.NotNull(caminho);
        Assert.Equal(destino, g.Posicao);
        Assert.True(g.MovimentoRestante < g.MovimentoMaximo);

        p.PassarTurno();
        Assert.Equal(g.MovimentoMaximo, g.MovimentoRestante);
    }

    [Fact]
    public void Nao_anda_para_longe_demais_nem_para_o_mar()
    {
        var p = Partida.Nova(2026);
        var g = p.Unidades[0];
        var longe = p.Mapa.Reinos[1].Capital;
        var mar = p.Mapa.Celulas.First(c => c.Terreno == Terreno.Agua).Posicao;

        Assert.Null(p.Mover(g, longe));
        Assert.Null(p.Mover(g, mar));
        Assert.Equal(g.MovimentoMaximo, g.MovimentoRestante);
    }

    [Fact]
    public void Caminho_desvia_da_agua_e_cada_passo_e_vizinho_do_anterior()
    {
        var mapa = GeradorDeMapa.Gerar(2026);
        var inicio = mapa.Reinos[0].Capital;
        var destino = Caminhos.Alcance(mapa, inicio, 6).Keys.OrderByDescending(h => h.DistanciaAte(inicio)).First();

        var caminho = Caminhos.Ate(mapa, inicio, destino, 6)!;

        var anterior = inicio;
        foreach (var h in caminho)
        {
            Assert.Equal(1, anterior.DistanciaAte(h));
            Assert.NotEqual(Terreno.Agua, mapa.Em(h)!.Terreno);
            anterior = h;
        }
        Assert.Equal(destino, caminho[^1]);
    }

    [Fact]
    public void Guerreiro_explorando_revela_o_escuro()
    {
        var p = Partida.Nova(2026);
        var g = p.Unidades[0];
        int Ocultos() => p.Mapa.Celulas.Count(c => p.VisibilidadeDe(c.Posicao) == Visibilidade.Oculto);
        var antes = Ocultos();

        // anda alguns turnos para o mais longe possível do castelo
        for (var i = 0; i < 5; i++)
        {
            var destino = p.AlcanceDe(g).OrderByDescending(h => h.DistanciaAte(p.Capital)).FirstOrDefault();
            if (destino != default) p.Mover(g, destino);
            p.PassarTurno();
        }

        Assert.True(Ocultos() < antes);
    }
}
