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

    [Fact]
    public void Mundo_muda_de_era_a_cada_20_turnos_e_para_na_ultima()
    {
        var p = Partida.Nova(2026);
        Assert.Equal(Era.Pedra, p.EraDaPartida);

        Passar(p, 19); // turno 20 ainda é a primeira era
        Assert.Equal(20, p.Turno);
        Assert.Equal(Era.Pedra, p.EraDaPartida);

        p.PassarTurno(); // turno 21
        Assert.Equal(Era.Antiga, p.EraDaPartida);
        Assert.Contains(p.EventosDoTurno, e => e.Contains("Era Antiga"));

        Passar(p, 60); // turno 81: quinta era
        Assert.Equal(Era.Futuro, p.EraDaPartida);

        Passar(p, 200); // depois disso a era não passa de Futuro
        Assert.Equal(Era.Futuro, p.EraDaPartida);
    }

    [Fact]
    public void Tecnologia_comeca_na_pedra_e_so_sobe_pesquisando()
    {
        var p = Rica();
        Passar(p, 25); // o mundo já está na Era Antiga...
        Assert.Equal(Era.Antiga, p.EraDaPartida);
        Assert.Equal(Era.Pedra, p.Tecnologia); // ...mas o jogador ainda não pesquisou nada
        Assert.Equal("Batedor", p.TropaAtual.Nome);

        Assert.True(p.Pesquisar());
        Assert.Equal(Era.Antiga, p.Tecnologia);
        Assert.Equal("Lanceiro", p.TropaAtual.Nome);
    }

    [Fact]
    public void Tecnologia_nao_passa_da_era_do_mundo()
    {
        var p = Rica();
        Assert.Contains("mundo ainda não chegou", p.PorQueNaoPesquisa());
        Assert.False(p.Pesquisar());
        Assert.Equal(Era.Pedra, p.Tecnologia);
    }

    [Fact]
    public void Pesquisar_custa_ouro()
    {
        var p = Partida.Nova(2026);
        Passar(p, 20);
        p.Tesouro.TentarGastar(p.Tesouro.Saldo); // zera o ouro acumulado
        Assert.Contains("Faltam", p.PorQueNaoPesquisa());

        p.Tesouro.Receber(new Recursos(Ouro: 500, Comida: 0));
        var antes = p.Tesouro.Saldo.Ouro;
        Assert.True(p.Pesquisar());
        Assert.Equal(antes - Custos.Pesquisa(Era.Antiga).Ouro, p.Tesouro.Saldo.Ouro);
    }

    [Fact]
    public void Aviso_quando_o_mundo_anda_mais_rapido_que_a_tecnologia()
    {
        var p = Partida.Nova(2026);
        Passar(p, 20);
        Assert.Contains(p.EventosDoTurno, e => e.Contains("pesquise"));
    }

    [Fact]
    public void Castelo_treina_a_tropa_da_tecnologia_do_jogador_nao_a_do_mundo()
    {
        var p = Rica();
        Passar(p, 45); // mundo na Medieval, jogador na Pedra
        Assert.Equal(Era.Medieval, p.EraDaPartida);

        Assert.True(p.Recrutar(TipoDeUnidade.Guerreiro));
        Passar(p, 2);
        Assert.Contains(p.Unidades, u => u.Nome == "Batedor" && u.Id > 1);
    }

    [Fact]
    public void Guerreiro_evolui_uma_tropa_por_era_com_mais_vida_e_custo()
    {
        var linha = LinhaDoGuerreiro.Do(null);
        Assert.Equal(["Batedor", "Lanceiro", "Espadachim", "Mosqueteiro", "Fuzileiro"], linha.Select(t => t.Nome));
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
        Assert.Equal("Legionário", LinhaDoGuerreiro.Para(Era.Antiga, ImperadorId.JulioCesar).Nome);
        Assert.Equal("Besteiro", LinhaDoGuerreiro.Para(Era.Antiga, ImperadorId.QinShiHuang).Nome);
        Assert.Equal("Arqueiro montado", LinhaDoGuerreiro.Para(Era.Medieval, ImperadorId.GengisKhan).Nome);

        // nas outras eras (e para quem não tem exclusiva) vale a tropa comum
        Assert.Equal("Lanceiro", LinhaDoGuerreiro.Para(Era.Antiga, ImperadorId.GengisKhan).Nome);
        Assert.Equal("Espadachim", LinhaDoGuerreiro.Para(Era.Medieval, ImperadorId.JulioCesar).Nome);
        Assert.Equal("Lanceiro", LinhaDoGuerreiro.Para(Era.Antiga).Nome);
        Assert.All(LinhaDoGuerreiro.Do(ImperadorId.JulioCesar), t => Assert.Equal(t.Era, LinhaDoGuerreiro.Do(ImperadorId.JulioCesar)[(int)t.Era].Era));
    }

    [Fact]
    public void Partida_de_roma_treina_legionario_na_era_antiga()
    {
        var p = Rica(ImperadorId.JulioCesar);
        Passar(p, 20);
        Assert.True(p.Pesquisar());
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
