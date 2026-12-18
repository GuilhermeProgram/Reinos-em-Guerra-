using ReinosEmGuerra.Core.Jogo;
using ReinosEmGuerra.Core.Mapa;

namespace ReinosEmGuerra.Core.Tests;

public class ErasTests
{
    private static Partida Rica(ImperadorId? reino = null)
    {
        var p = Partida.Nova(2026, reino);
        p.Tesouro.Receber(new Recursos(Ouro: 5000, Comida: 0));
        return p;
    }

    private static void Passar(Partida p, int turnos)
    {
        for (var i = 0; i < turnos; i++) p.PassarTurno();
    }

    /// <summary>Treina um cientista (2 turnos) e o leva, de teletransporte, até a zona de pesquisa.</summary>
    private static Unidade CientistaNaZona(Partida p)
    {
        Assert.True(p.Recrutar(TipoDeUnidade.Cientista));
        Passar(p, 2);
        var c = p.Unidades.Single(u => u.Tipo == TipoDeUnidade.Cientista);
        c.Posicao = p.ZonasDePesquisa.Single();
        return c;
    }

    [Fact]
    public void Mundo_muda_de_era_a_cada_15_turnos_e_para_na_ultima()
    {
        var p = Partida.Nova(2026);
        Assert.Equal(Era.Pedra, p.EraDaPartida);

        Passar(p, 14); // turno 15 ainda é a primeira era
        Assert.Equal(15, p.Turno);
        Assert.Equal(Era.Pedra, p.EraDaPartida);

        p.PassarTurno(); // turno 16
        Assert.Equal(Era.Cobre, p.EraDaPartida);
        Assert.Contains(p.EventosDoTurno, e => e.Contains("Era do Cobre"));

        Passar(p, 105); // turno 121: nona era
        Assert.Equal(Era.Atomica, p.EraDaPartida);

        Passar(p, 200); // depois disso a era não passa da Atômica
        Assert.Equal(Era.Atomica, p.EraDaPartida);
    }

    [Fact]
    public void Tecnologia_comeca_na_pedra_e_so_sobe_com_tres_descobertas_da_era()
    {
        var p = Rica();
        Passar(p, 20); // o mundo já está na Era do Cobre...
        Assert.Equal(Era.Cobre, p.EraDaPartida);
        Assert.Equal(Era.Pedra, p.Tecnologia); // ...mas o jogador ainda não pesquisou nada
        Assert.Equal("Batedor", p.TropaAtual.Nome);

        var c = CientistaNaZona(p);
        var d1 = Arvore.De(Ramo.Navegacao, Era.Pedra);
        Assert.True(p.Pesquisar(c, d1));
        Assert.True(c.Ocupada);
        Assert.Equal(d1, p.PesquisaEmAndamento);
        Assert.False(p.JaDescobriu(d1)); // ainda não terminou

        Passar(p, d1.Turnos);
        Assert.True(p.JaDescobriu(d1));
        Assert.Null(p.PesquisaEmAndamento);
        Assert.Contains(p.EventosDoTurno, e => e.Contains("Descoberta: Tronco oco"));
        Assert.Equal(Era.Pedra, p.Tecnologia); // falta chegar a 3
        Assert.Contains(p.Unidades, u => u.Id == c.Id); // o cientista continua no jogo
        Assert.False(c.Ocupada);

        foreach (var ramo in new[] { Ramo.Agricultura, Ramo.Guerra })
        {
            var d = Arvore.De(ramo, Era.Pedra);
            Assert.True(p.Pesquisar(c, d));
            Passar(p, d.Turnos);
        }
        Assert.Equal(Era.Cobre, p.Tecnologia);
        Assert.Equal("Machadeiro", p.TropaAtual.Nome);
        Assert.Contains(p.EventosDoTurno, e => e.Contains("Era do Cobre"));
    }

    [Fact]
    public void Jogador_escolhe_o_ramo_e_so_o_escolhido_da_o_bonus()
    {
        var p = Rica();
        var c = CientistaNaZona(p);
        var visao = p.Bonus.Visao;
        var nav = Arvore.De(Ramo.Navegacao, Era.Pedra);
        Assert.True(p.Pesquisar(c, nav));
        Passar(p, nav.Turnos);
        Assert.Equal(nav.Bonus, p.Bonus);
        Assert.Equal(visao + nav.Bonus.Visao, p.Bonus.Visao);

        var agr = Arvore.De(Ramo.Agricultura, Era.Pedra);
        var comida = p.RendaPorTurno().Comida;
        Assert.True(p.Pesquisar(c, agr));
        Passar(p, agr.Turnos);
        Assert.Equal(1, p.Bonus.Comida);
        Assert.True(p.RendaPorTurno().Comida >= comida + 1);
    }

    [Fact]
    public void Descoberta_de_era_a_frente_fica_bloqueada()
    {
        var p = Rica();
        Passar(p, 20);
        var c = CientistaNaZona(p);
        var futura = Arvore.De(Ramo.Guerra, Era.Cobre);
        Assert.Contains("Descubra 3 tecnologias", p.PorQueNaoPesquisa(c, futura));
        Assert.False(p.Pesquisar(c, futura));
    }

    [Fact]
    public void Arvore_tem_seis_ramos_em_nove_eras()
    {
        Assert.Equal(54, Arvore.Todas.Count);
        Assert.Equal(54, Arvore.Todas.Select(d => d.Id).Distinct().Count());
        Assert.All(Enum.GetValues<Era>(), e => Assert.Equal(6, Arvore.DaEra(e).Count()));
        Assert.All(Arvore.Todas, d => Assert.False(string.IsNullOrWhiteSpace(d.Bonus.Texto())));
    }

    [Fact]
    public void Tecnologia_nao_passa_da_era_do_mundo()
    {
        var p = Rica();
        var c = CientistaNaZona(p);
        foreach (var ramo in new[] { Ramo.Navegacao, Ramo.Agricultura, Ramo.Guerra })
        {
            var d = Arvore.De(ramo, Era.Pedra);
            Assert.True(p.Pesquisar(c, d));
            Passar(p, d.Turnos);
        }
        // três descobertas feitas, mas o mundo ainda está na Pedra
        Assert.Equal(Era.Pedra, p.EraDaPartida);
        Assert.Equal(Era.Pedra, p.Tecnologia);
        Passar(p, 15);
        Assert.Equal(Era.Cobre, p.Tecnologia); // quando o mundo chega, a tecnologia sobe junto
    }

    [Fact]
    public void Pesquisar_custa_ouro_pago_ao_comecar()
    {
        var p = Rica();
        Passar(p, 15);
        var c = CientistaNaZona(p);
        p.Tesouro.TentarGastar(p.Tesouro.Saldo); // zera o ouro acumulado
        Assert.Contains("Faltam", p.PorQueNaoPesquisa(c));

        p.Tesouro.Receber(new Recursos(Ouro: 500, Comida: 0));
        var antes = p.Tesouro.Saldo.Ouro;
        Assert.True(p.Pesquisar(c));
        Assert.Equal(antes - Custos.Pesquisa(Era.Pedra).Ouro, p.Tesouro.Saldo.Ouro);
    }

    [Fact]
    public void Cientista_so_pesquisa_na_zona_e_so_ele_pesquisa()
    {
        var p = Rica();
        Passar(p, 15);
        Assert.True(p.Recrutar(TipoDeUnidade.Cientista));
        Passar(p, 2);
        var c = p.Unidades.Single(u => u.Tipo == TipoDeUnidade.Cientista);

        Assert.Contains("zona de pesquisa", p.PorQueNaoPesquisa(c)); // fora da zona
        Assert.Contains("Só o cientista", p.PorQueNaoPesquisa(p.Unidades.First(u => u.Tipo == TipoDeUnidade.Guerreiro)));
    }

    [Fact]
    public void Uma_pesquisa_por_vez()
    {
        var p = Rica();
        Passar(p, 15);
        var a = CientistaNaZona(p);
        Assert.True(p.Recrutar(TipoDeUnidade.Cientista));
        Passar(p, 2);
        var b = p.Unidades.Last(u => u.Tipo == TipoDeUnidade.Cientista);
        Assert.NotEqual(a.Id, b.Id);
        b.Posicao = p.ZonasDePesquisa.Single();
        Assert.True(p.Pesquisar(a));
        Assert.Contains("já há uma pesquisa", p.PorQueNaoPesquisa(b), StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public void Zona_de_pesquisa_fica_perto_da_capital_em_campo_ou_colina()
    {
        var achou = 0;
        for (var semente = 1; semente <= 20; semente++)
        {
            var p = Partida.Nova(semente);
            foreach (var z in p.ZonasDePesquisa)
            {
                achou++;
                Assert.InRange(p.Capital.DistanciaAte(z), 3, 5);
                Assert.True(p.Mapa.Em(z)!.Terreno is Terreno.Campo or Terreno.Colina);
                Assert.False(p.Locais.ContainsKey(z));
            }
        }
        Assert.True(achou >= 18); // quase todo mapa tem uma zona
    }

    [Fact]
    public void Nao_da_para_construir_casa_na_zona_de_pesquisa()
    {
        var p = Rica();
        Assert.True(p.Recrutar(TipoDeUnidade.Construtor));
        Passar(p, 2);
        var c = p.Unidades.Single(u => u.Tipo == TipoDeUnidade.Construtor);
        c.Posicao = p.ZonasDePesquisa.Single();
        Assert.Contains("zona de pesquisa", p.PorQueNaoConstroi(c));
    }

    [Fact]
    public void Castelo_treina_cientista_por_25_de_ouro_em_dois_turnos()
    {
        var p = Rica();
        var ouro = p.Tesouro.Saldo.Ouro;
        Assert.True(p.Recrutar(TipoDeUnidade.Cientista));
        Assert.Equal(ouro - 25, p.Tesouro.Saldo.Ouro);
        Passar(p, 2);
        var c = Assert.Single(p.Unidades, u => u.Tipo == TipoDeUnidade.Cientista);
        Assert.Equal("Cientista", c.Nome);
        Assert.Equal("Cientista", c.Visual);
    }

    [Fact]
    public void Aviso_quando_o_mundo_anda_mais_rapido_que_a_tecnologia()
    {
        var p = Partida.Nova(2026);
        Passar(p, 15);
        Assert.Contains(p.EventosDoTurno, e => e.Contains("pesquise"));
    }

    [Fact]
    public void Castelo_treina_a_tropa_da_tecnologia_do_jogador_nao_a_do_mundo()
    {
        var p = Rica();
        Passar(p, 35); // mundo no Bronze, jogador na Pedra
        Assert.Equal(Era.Bronze, p.EraDaPartida);

        Assert.True(p.Recrutar(TipoDeUnidade.Guerreiro));
        Passar(p, 2);
        Assert.Contains(p.Unidades, u => u.Nome == "Batedor" && u.Id > 1);
    }

    [Fact]
    public void Guerreiro_evolui_uma_tropa_por_era_com_mais_vida_e_custo()
    {
        var linha = LinhaDoGuerreiro.Do(null);
        Assert.Equal(["Batedor", "Machadeiro", "Lanceiro", "Espadachim", "Mercenário", "Homem de armas", "Mosqueteiro", "Fuzileiro", "Soldado"], linha.Select(t => t.Nome));
        Assert.Equal(linha.Select(t => t.Era), Enum.GetValues<Era>());
        for (var i = 1; i < linha.Count; i++)
        {
            Assert.True(linha[i].Vida > linha[i - 1].Vida);
            Assert.True(linha[i].Custo.Ouro > linha[i - 1].Custo.Ouro);
        }
    }

    [Fact]
    public void Reino_tem_tropa_exclusiva_so_nas_eras_dele()
    {
        Assert.Equal("Legionário", LinhaDoGuerreiro.Para(Era.Ferro, ImperadorId.JulioCesar).Nome);
        Assert.Equal("Besteiro", LinhaDoGuerreiro.Para(Era.Ferro, ImperadorId.QinShiHuang).Nome);
        Assert.Equal("Arqueiro montado", LinhaDoGuerreiro.Para(Era.Aco, ImperadorId.GengisKhan).Nome);

        // nas outras eras (e para quem não tem exclusiva) vale a tropa comum
        Assert.Equal("Espadachim", LinhaDoGuerreiro.Para(Era.Ferro, ImperadorId.GengisKhan).Nome);
        Assert.Equal("Homem de armas", LinhaDoGuerreiro.Para(Era.Aco, ImperadorId.JulioCesar).Nome);
        Assert.Equal("Espadachim", LinhaDoGuerreiro.Para(Era.Ferro).Nome);
        Assert.All(LinhaDoGuerreiro.Do(ImperadorId.JulioCesar), t => Assert.Equal(t.Era, LinhaDoGuerreiro.Do(ImperadorId.JulioCesar)[(int)t.Era].Era));
    }

    [Fact]
    public void Partida_de_roma_treina_legionario_na_era_do_ferro()
    {
        var p = Rica(ImperadorId.JulioCesar);
        Passar(p, 15 * 3); // o mundo chega ao Ferro (turno 46)
        var c = CientistaNaZona(p);
        for (var era = Era.Pedra; era < Era.Ferro; era++)
            foreach (var ramo in new[] { Ramo.Agricultura, Ramo.Comercio, Ramo.Guerra })
            {
                var d = Arvore.De(ramo, era);
                Assert.True(p.Pesquisar(c, d), p.PorQueNaoPesquisa(c, d));
                Passar(p, d.Turnos);
            }
        Assert.Equal(Era.Ferro, p.Tecnologia);
        Assert.Equal("Legionário", p.TropaAtual.Nome);
        Assert.True(p.TropaAtual.EhExclusiva);
    }

    [Fact]
    public void Construtor_some_ao_terminar_a_segunda_casa()
    {
        var p = Rica();
        p.Recrutar(TipoDeUnidade.Construtor);
        Passar(p, 2);
        var c = p.Unidades.Single(u => u.Tipo == TipoDeUnidade.Construtor);

        Hexagono? Campo() => p.Territorio.Where(h => h != p.Capital && p.Mapa.Em(h)!.Terreno == Terreno.Campo
                && p.CasaEm(h) is null && !p.Locais.ContainsKey(h) && p.UnidadeEm(h) is null)
            .Cast<Hexagono?>().FirstOrDefault();

        var primeiro = Campo();
        if (primeiro is null) return; // mapa sem campo livre (raro): nada a testar
        c.Posicao = primeiro.Value; // teletransporta para o teste
        Assert.True(p.ConstruirCasa(c));
        Passar(p, Custos.TurnosDaCasa);
        Assert.Equal(1, c.CasasFeitas);
        Assert.Contains(p.Unidades, u => u.Id == c.Id); // ainda está no jogo

        var segundo = Campo();
        if (segundo is null) return;
        c.Posicao = segundo.Value;
        Assert.True(p.ConstruirCasa(c));
        Passar(p, Custos.TurnosDaCasa);

        Assert.DoesNotContain(p.Unidades, u => u.Id == c.Id);
        Assert.Contains(p.EventosDoTurno, e => e.Contains("segunda casa"));
        Assert.Equal(0, p.CasaEm(segundo.Value));
        Assert.Equal(0, p.CasaEm(primeiro.Value));
    }

    [Fact]
    public void Construtor_continua_enquanto_a_segunda_casa_nao_fica_pronta()
    {
        var p = Rica();
        p.Recrutar(TipoDeUnidade.Construtor);
        Passar(p, 2);
        var c = p.Unidades.Single(u => u.Tipo == TipoDeUnidade.Construtor);
        var campo = p.Territorio.FirstOrDefault(h => h != p.Capital && p.Mapa.Em(h)!.Terreno == Terreno.Campo && !p.Locais.ContainsKey(h) && p.UnidadeEm(h) is null);
        if (campo == default) return;
        c.Posicao = campo;
        c.CasasFeitas = 1; // já fez uma
        Assert.True(p.ConstruirCasa(c));
        p.PassarTurno(); // falta um turno da segunda
        Assert.Contains(p.Unidades, u => u.Id == c.Id);
        p.PassarTurno();
        Assert.DoesNotContain(p.Unidades, u => u.Id == c.Id);
    }
}
