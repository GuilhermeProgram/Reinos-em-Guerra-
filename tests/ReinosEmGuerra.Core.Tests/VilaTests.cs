using ReinosEmGuerra.Core.Jogo;

namespace ReinosEmGuerra.Core.Tests;

public class VilaTests
{
    /// <summary>Partida com ouro e território de sobra, para testar só a regra da obra.</summary>
    private static Partida PartidaRica()
    {
        var p = Partida.Nova(2026);
        p.Tesouro.Receber(new Recursos(Ouro: 500, Comida: 0));
        // cresce o reino passando turnos até ter território para a vila
        for (var i = 0; i < 60 && p.Territorio.Count < NivelDaVila.Vila.TerritorioMinimo(); i++) p.PassarTurno();
        return p;
    }

    [Fact]
    public void Reino_comeca_como_aldeia_sem_obra()
    {
        var p = Partida.Nova(2026);

        Assert.Equal(NivelDaVila.Aldeia, p.Nivel);
        Assert.Null(p.ObraAtual);
    }

    [Fact]
    public void Aldeia_pequena_nao_pode_evoluir()
    {
        var p = Partida.Nova(2026);
        p.Tesouro.Receber(new Recursos(Ouro: 500, Comida: 0));

        Assert.Contains("hexágonos", p.PorQueNaoEvolui());
        Assert.False(p.Evoluir());
    }

    [Fact]
    public void Sem_ouro_nao_pode_evoluir()
    {
        var p = PartidaRica();
        p.Tesouro.TentarGastar(new Recursos(Ouro: p.Tesouro.Saldo.Ouro, Comida: 0));

        Assert.Contains("ouro", p.PorQueNaoEvolui());
    }

    [Fact]
    public void Obra_cobra_ouro_e_leva_turnos()
    {
        var p = PartidaRica();
        var ouro = p.Tesouro.Saldo.Ouro;

        Assert.True(p.Evoluir());
        Assert.Equal(ouro - NivelDaVila.Vila.CustoDaObra().Ouro, p.Tesouro.Saldo.Ouro);
        Assert.Equal(new Obra(NivelDaVila.Vila, 2), p.ObraAtual);
        Assert.False(p.Evoluir()); // uma obra por vez

        p.PassarTurno();
        Assert.Equal(NivelDaVila.Aldeia, p.Nivel);
        Assert.Equal(1, p.ObraAtual!.TurnosRestantes);

        p.PassarTurno();
        Assert.Equal(NivelDaVila.Vila, p.Nivel);
        Assert.Null(p.ObraAtual);
        Assert.Contains(p.EventosDoTurno, e => e.Contains("uma vila"));
    }

    [Fact]
    public void Nivel_maior_rende_mais_e_ve_mais_longe()
    {
        Assert.Equal(Recursos.Nenhum, NivelDaVila.Aldeia.Renda());
        Assert.True(NivelDaVila.Castelo.Renda().Ouro > NivelDaVila.Vila.Renda().Ouro);
        Assert.True(NivelDaVila.Castelo.Visao() > NivelDaVila.Aldeia.Visao());
        Assert.Null(NivelDaVila.Castelo.Proximo());
        Assert.Equal("um castelo", NivelDaVila.Castelo.ComArtigo());
    }
}
