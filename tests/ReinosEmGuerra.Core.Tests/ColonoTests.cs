using ReinosEmGuerra.Core.Jogo;
using ReinosEmGuerra.Core.Mapa;

namespace ReinosEmGuerra.Core.Tests;

public class ColonoTests
{
    private static Partida Rica()
    {
        var p = Partida.Nova(2026);
        p.Tesouro.Receber(new Recursos(Ouro: 5000, Comida: 0));
        return p;
    }

    private static void Passar(Partida p, int turnos)
    {
        for (var i = 0; i < turnos; i++) p.PassarTurno();
    }

    /// <summary>Treina um colono (3 turnos) e o leva, de teletransporte, até um lugar onde dá para fundar uma cidade.</summary>
    private static (Unidade colono, Hexagono lugar) ColonoEmLugarLivre(Partida p)
    {
        Assert.True(p.Recrutar(TipoDeUnidade.Colono));
        Passar(p, Custos.TurnosParaRecrutar(TipoDeUnidade.Colono));
        var colono = p.Unidades.Single(u => u.Tipo == TipoDeUnidade.Colono);
        var lugar = p.Mapa.Celulas
            .Where(c => c.Terreno == Terreno.Campo && c.Dono is null && !p.Locais.ContainsKey(c.Posicao) && !p.ZonasDePesquisa.Contains(c.Posicao)
                && p.Mapa.Reinos.All(r => r.Capital.DistanciaAte(c.Posicao) >= 4))
            .OrderBy(c => c.Posicao.DistanciaAte(p.Capital)).First().Posicao;
        colono.Posicao = lugar;
        return (colono, lugar);
    }

    [Fact]
    public void Colono_custa_45_de_ouro_e_leva_3_turnos_para_ficar_pronto()
    {
        var p = Partida.Nova(2026);
        Assert.Equal(new Recursos(Ouro: 45, Comida: 0), p.CustoDeRecrutar(TipoDeUnidade.Colono));
        Assert.NotNull(p.PorQueNaoRecruta(TipoDeUnidade.Colono)); // começa com 20 de ouro

        var rica = Rica();
        var ouro = rica.Tesouro.Saldo.Ouro;
        Assert.True(rica.Recrutar(TipoDeUnidade.Colono));
        Assert.Equal(ouro - 45, rica.Tesouro.Saldo.Ouro);
        Passar(rica, 2);
        Assert.DoesNotContain(rica.Unidades, u => u.Tipo == TipoDeUnidade.Colono);
        rica.PassarTurno();
        Assert.Single(rica.Unidades, u => u.Tipo == TipoDeUnidade.Colono);
    }

    [Fact]
    public void Colono_funda_uma_cidade_em_dois_turnos_e_sai_do_jogo()
    {
        var p = Rica();
        var (colono, lugar) = ColonoEmLugarLivre(p);
        Assert.Null(p.PorQueNaoFunda(colono));
        Assert.True(p.FundarCidade(colono));
        Assert.True(colono.Ocupada);
        Assert.Equal(Custos.TurnosParaFundar, p.Cidades[lugar]);
        Assert.False(p.Territorio.Contains(lugar)); // ainda em obra

        Passar(p, Custos.TurnosParaFundar);
        Assert.Equal(0, p.Cidades[lugar]);
        Assert.DoesNotContain(p.Unidades, u => u.Tipo == TipoDeUnidade.Colono); // cada colono funda uma cidade só
        Assert.Contains(lugar, p.Territorio);
        Assert.Contains(p.EventosDoTurno, e => e.Contains("fundou uma cidade"));
    }

    [Fact]
    public void Cidade_amplia_o_territorio_e_rende_ouro_e_comida()
    {
        var p = Rica();
        var (colono, lugar) = ColonoEmLugarLivre(p);
        var antes = p.Territorio.Count;
        var rendaAntes = p.RendaPorTurno();
        p.FundarCidade(colono);
        Passar(p, Custos.TurnosParaFundar);

        Assert.True(p.Territorio.Count > antes + 1);
        foreach (var v in lugar.Vizinhos().Where(v => p.Mapa.Em(v)?.Terreno.EhTerra() == true && p.Mapa.Em(v)!.Dono is null))
            Assert.Contains(v, p.Territorio);
        var renda = p.RendaPorTurno();
        Assert.True(renda.Ouro >= rendaAntes.Ouro + Custos.RendaDaCidade.Ouro);
        Assert.True(renda.Comida >= rendaAntes.Comida + Custos.RendaDaCidade.Comida);
    }

    [Fact]
    public void So_o_colono_funda_e_nao_funda_perto_de_outra_cidade_nem_em_cima_da_capital()
    {
        var p = Rica();
        var (colono, lugar) = ColonoEmLugarLivre(p);
        var guerreiro = p.Unidades.First(u => u.Tipo == TipoDeUnidade.Guerreiro);
        Assert.NotNull(p.PorQueNaoFunda(guerreiro));
        Assert.False(p.FundarCidade(guerreiro));

        colono.Posicao = p.Capital;
        Assert.Contains("perto", p.PorQueNaoFunda(colono));
        colono.Posicao = lugar;

        p.FundarCidade(colono);
        Passar(p, Custos.TurnosParaFundar);

        // um segundo colono ao lado da cidade nova não pode fundar outra colada nela
        Assert.True(p.Recrutar(TipoDeUnidade.Colono));
        Passar(p, 3);
        var segundo = p.Unidades.Single(u => u.Tipo == TipoDeUnidade.Colono);
        segundo.Posicao = lugar.Vizinhos().First(v => p.Mapa.Em(v)?.Terreno.EhTerra() == true);
        Assert.Contains("perto", p.PorQueNaoFunda(segundo));
    }

    [Fact]
    public void Nao_funda_na_agua_nem_na_montanha_nem_em_ruina()
    {
        var p = Rica();
        var (colono, _) = ColonoEmLugarLivre(p);
        var agua = p.Mapa.Celulas.First(c => c.Terreno == Terreno.Agua && p.Mapa.Reinos.All(r => r.Capital.DistanciaAte(c.Posicao) >= 4));
        colono.Posicao = agua.Posicao;
        Assert.Contains("só em campo", p.PorQueNaoFunda(colono));
        if (p.Mapa.Celulas.FirstOrDefault(c => c.Terreno == Terreno.Montanha) is { } montanha)
        {
            colono.Posicao = montanha.Posicao;
            Assert.NotNull(p.PorQueNaoFunda(colono));
        }
        colono.Posicao = p.Locais.Keys.First();
        Assert.NotNull(p.PorQueNaoFunda(colono));
    }
}
