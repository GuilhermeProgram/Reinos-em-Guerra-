using ReinosEmGuerra.Core.Jogo;
using ReinosEmGuerra.Core.Mapa;

namespace ReinosEmGuerra.Core.Tests;

public class ObrasTests
{
    /// <summary>Uma partida (entre várias sementes) em que o reino já tem um hexágono do terreno pedido, com um construtor pronto.</summary>
    private static (Partida p, Unidade c, Hexagono h)? Achar(Terreno t)
    {
        for (var semente = 1; semente <= 80; semente++)
        {
            var p = Partida.Nova(semente);
            p.Tesouro.Receber(new Recursos(Ouro: 500, Comida: 0));
            var h = p.Territorio.Where(x => x != p.Capital && p.Mapa.Em(x)!.Terreno == t && !p.Locais.ContainsKey(x))
                .Cast<Hexagono?>().FirstOrDefault();
            if (h is null) continue;
            p.Recrutar(TipoDeUnidade.Construtor);
            p.PassarTurno(); p.PassarTurno();
            var c = p.Unidades.Single(u => u.Tipo == TipoDeUnidade.Construtor);
            if (p.ZonasDePesquisa.Contains(h.Value)) continue;
            c.Posicao = h.Value;
            return (p, c, h.Value);
        }
        return null;
    }

    private static void Passar(Partida p, int n) { for (var i = 0; i < n; i++) p.PassarTurno(); }

    [Fact]
    public void Cada_obra_pede_o_seu_terreno()
    {
        Assert.True(TipoDeObra.Fazenda.Aceita(Terreno.Campo));
        Assert.False(TipoDeObra.Fazenda.Aceita(Terreno.Floresta));
        Assert.True(TipoDeObra.Serraria.Aceita(Terreno.Floresta));
        Assert.False(TipoDeObra.Serraria.Aceita(Terreno.Campo));
        Assert.True(TipoDeObra.Mina.Aceita(Terreno.Colina));
        Assert.False(TipoDeObra.Mina.Aceita(Terreno.Montanha));
    }

    [Fact]
    public void Fazenda_rende_comida_e_a_mina_rende_ouro()
    {
        Assert.Equal(3, TipoDeObra.Fazenda.Renda().Comida);
        Assert.Equal(0, TipoDeObra.Fazenda.Renda().Ouro);
        Assert.True(TipoDeObra.Mina.Renda().Ouro > TipoDeObra.Casa.Renda().Ouro);
        Assert.True(TipoDeObra.Mina.Custo().Ouro > TipoDeObra.Fazenda.Custo().Ouro);
    }

    [Theory]
    [InlineData(Terreno.Campo, TipoDeObra.Fazenda)]
    [InlineData(Terreno.Floresta, TipoDeObra.Serraria)]
    [InlineData(Terreno.Colina, TipoDeObra.Mina)]
    public void Construtor_faz_a_obra_no_terreno_certo_e_ela_rende(Terreno terreno, TipoDeObra obra)
    {
        var achado = Achar(terreno);
        Assert.NotNull(achado);
        var (p, c, h) = achado.Value;
        var antes = p.RendaPorTurno();
        var ouro = p.Tesouro.Saldo.Ouro;

        Assert.Null(p.PorQueNaoConstroi(c, obra));
        Assert.True(p.Construir(c, obra));
        Assert.Equal(ouro - obra.Custo().Ouro, p.Tesouro.Saldo.Ouro);
        Assert.Equal(obra, p.ObraEm(h));
        Assert.Equal(obra.Turnos(), p.CasaEm(h));

        Passar(p, obra.Turnos());
        Assert.Equal(0, p.CasaEm(h));
        var depois = p.RendaPorTurno();
        Assert.True(depois.Ouro >= antes.Ouro + obra.Renda().Ouro);
        Assert.True(depois.Comida >= antes.Comida + obra.Renda().Comida);
    }

    [Fact]
    public void Obra_errada_para_o_terreno_e_recusada_com_motivo()
    {
        var achado = Achar(Terreno.Campo);
        Assert.NotNull(achado);
        var (p, c, _) = achado.Value;

        Assert.Contains("floresta", p.PorQueNaoConstroi(c, TipoDeObra.Serraria));
        Assert.Contains("colina", p.PorQueNaoConstroi(c, TipoDeObra.Mina));
        Assert.False(p.Construir(c, TipoDeObra.Mina));
    }

    [Fact]
    public void Construtor_sai_depois_de_duas_obras_de_tipos_diferentes()
    {
        var achado = Achar(Terreno.Campo);
        Assert.NotNull(achado);
        var (p, c, h) = achado.Value;
        Assert.True(p.Construir(c, TipoDeObra.Fazenda));
        Passar(p, TipoDeObra.Fazenda.Turnos());
        Assert.Equal(1, c.CasasFeitas);

        var outro = p.Territorio.FirstOrDefault(x => x != h && x != p.Capital && p.Mapa.Em(x)!.Terreno == Terreno.Campo
            && p.CasaEm(x) is null && !p.Locais.ContainsKey(x) && !p.ZonasDePesquisa.Contains(x));
        if (outro == default) return; // sem outro campo livre (raro)
        c.Posicao = outro;
        Assert.True(p.Construir(c, TipoDeObra.Casa));
        Passar(p, TipoDeObra.Casa.Turnos());
        Assert.DoesNotContain(p.Unidades, u => u.Id == c.Id);
        Assert.Contains(p.EventosDoTurno, e => e.Contains("segunda casa"));
    }
}
