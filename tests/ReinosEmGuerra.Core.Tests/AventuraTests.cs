using ReinosEmGuerra.Core.Jogo;
using ReinosEmGuerra.Core.Mapa;

namespace ReinosEmGuerra.Core.Tests;

public class AventuraTests
{
    private static Partida Rica(int semente = 2026)
    {
        var p = Partida.Nova(semente);
        p.Tesouro.Receber(new Recursos(Ouro: 500, Comida: 0));
        return p;
    }

    [Fact]
    public void Mapa_tem_cavernas_nas_colinas_e_ruinas_longe_das_capitais()
    {
        var p = Partida.Nova(2026);

        Assert.Contains(p.Locais.Values, l => l.Tipo == TipoDeLocal.Caverna);
        Assert.Contains(p.Locais.Values, l => l.Tipo == TipoDeLocal.Ruina);
        foreach (var (h, l) in p.Locais)
        {
            if (l.Tipo == TipoDeLocal.Caverna) Assert.Equal(Terreno.Colina, p.Mapa.Em(h)!.Terreno);
            Assert.All(p.Mapa.Reinos, r => Assert.True(r.Capital.DistanciaAte(h) >= 3));
        }
    }

    [Fact]
    public void Castelo_treina_um_construtor_em_dois_turnos()
    {
        var p = Rica();
        var ouro = p.Tesouro.Saldo.Ouro;

        Assert.True(p.Recrutar(TipoDeUnidade.Construtor));
        Assert.Equal(ouro - 20, p.Tesouro.Saldo.Ouro);
        Assert.NotNull(p.PorQueNaoRecruta(TipoDeUnidade.Guerreiro)); // um por vez

        p.PassarTurno();
        Assert.DoesNotContain(p.Unidades, u => u.Tipo == TipoDeUnidade.Construtor);
        p.PassarTurno();
        var construtor = Assert.Single(p.Unidades, u => u.Tipo == TipoDeUnidade.Construtor);
        Assert.True(construtor.Posicao.DistanciaAte(p.Capital) <= 1);
        Assert.Null(p.Recrutando);
    }

    [Fact]
    public void Construtor_levanta_casa_que_rende_por_turno()
    {
        var p = Rica();
        p.Recrutar(TipoDeUnidade.Construtor);
        p.PassarTurno(); p.PassarTurno();
        var c = p.Unidades.Single(u => u.Tipo == TipoDeUnidade.Construtor);
        // anda até um campo do reino que não seja a capital
        var campo = p.AlcanceDe(c).FirstOrDefault(h => p.Territorio.Contains(h) && h != p.Capital && p.Mapa.Em(h)!.Terreno == Terreno.Campo);
        if (campo == default) return; // mapa sem campo por perto (raro): nada a testar
        Assert.NotNull(p.Mover(c, campo));
        var renda = p.RendaPorTurno();

        Assert.True(p.ConstruirCasa(c));
        Assert.True(c.Ocupada);
        Assert.Null(p.Mover(c, p.Capital)); // trabalhando, não anda
        Assert.Equal(2, p.CasaEm(campo));

        p.PassarTurno(); p.PassarTurno();
        Assert.Equal(0, p.CasaEm(campo));
        Assert.False(c.Ocupada);
        // o reino pode ter crescido nesses turnos, então a renda é "pelo menos" a de antes + a casa
        Assert.True(p.RendaPorTurno().Ouro >= renda.Ouro + Custos.RendaDaCasa.Ouro);
    }

    [Fact]
    public void Guerreiro_de_espada_so_depois_que_a_aldeia_vira_vila()
    {
        var p = Rica();
        Assert.Contains("vila", p.PorQueNaoRecruta(TipoDeUnidade.Guerreiro));
        Assert.Null(p.PorQueNaoRecruta(TipoDeUnidade.Batedor));

        for (var i = 0; i < 40 && p.Nivel == NivelDaVila.Aldeia; i++)
        {
            if (p.ObraAtual is null) p.Evoluir(); // assim que o reino tiver tamanho para a obra
            p.PassarTurno();
        }
        Assert.Equal(NivelDaVila.Vila, p.Nivel);
        Assert.Null(p.PorQueNaoRecruta(TipoDeUnidade.Guerreiro));
    }

    [Fact]
    public void Batedor_nao_constroi_casa()
    {
        var p = Rica();
        Assert.Contains("construtor", p.PorQueNaoConstroi(p.Unidades[0]));
    }

    [Fact]
    public void Explorar_prende_a_tropa_e_da_um_resultado()
    {
        var p = new Partida(GeradorDeMapa.Gerar(2026), 2026);
        var (onde, local) = p.Locais.First();
        var tropa = p.Unidades[0];
        tropa.Posicao = onde; // teletransporta para o teste

        Assert.True(p.Explorar(tropa));
        Assert.Empty(p.AlcanceDe(tropa));
        for (var i = 0; i < local.Turnos; i++) p.PassarTurno();

        Assert.True(p.Locais[onde].Explorado);
        Assert.NotEmpty(p.EventosDoTurno);
        Assert.False(tropa.Ocupada);
        Assert.NotNull(p.PorQueNaoExplora(tropa)); // só dá para explorar uma vez
    }
}
