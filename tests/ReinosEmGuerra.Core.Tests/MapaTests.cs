using ReinosEmGuerra.Core.Mapa;

namespace ReinosEmGuerra.Core.Tests;

public class MapaTests
{
    [Fact]
    public void Todo_hexagono_tem_6_vizinhos_a_1_passo()
    {
        var centro = new Hexagono(3, -2);
        var vizinhos = centro.Vizinhos().ToList();

        Assert.Equal(6, vizinhos.Distinct().Count());
        Assert.All(vizinhos, v => Assert.Equal(1, centro.DistanciaAte(v)));
    }

    [Theory]
    [InlineData(0, 0)]
    [InlineData(5, 3)]
    [InlineData(12, 8)]
    public void Coluna_e_linha_vao_e_voltam(int coluna, int linha)
    {
        var h = Hexagono.DeColunaLinha(coluna, linha);
        Assert.Equal((coluna, linha), (h.Coluna, h.Linha));
    }

    [Fact]
    public void Mesma_semente_gera_o_mesmo_mapa()
    {
        var a = GeradorDeMapa.Gerar(42).Celulas.OrderBy(c => c.Posicao.Q).ThenBy(c => c.Posicao.R).ToList();
        var b = GeradorDeMapa.Gerar(42).Celulas.OrderBy(c => c.Posicao.Q).ThenBy(c => c.Posicao.R).ToList();
        Assert.Equal(a, b);
    }

    [Fact]
    public void Sementes_diferentes_geram_mapas_diferentes()
    {
        Assert.NotEqual(
            GeradorDeMapa.Gerar(1).Celulas.OrderBy(c => c.Posicao.Q).ThenBy(c => c.Posicao.R).Select(c => c.Terreno),
            GeradorDeMapa.Gerar(2).Celulas.OrderBy(c => c.Posicao.Q).ThenBy(c => c.Posicao.R).Select(c => c.Terreno));
    }

    [Theory]
    [InlineData(1)]
    [InlineData(7)]
    [InlineData(2026)]
    public void Bordas_do_mapa_sao_mar(int semente)
    {
        var mapa = GeradorDeMapa.Gerar(semente);
        var bordas = mapa.Celulas.Where(c => c.Posicao.Linha == 0 || c.Posicao.Coluna == 0
            || c.Posicao.Linha == mapa.Altura - 1 || c.Posicao.Coluna == mapa.Largura - 1);
        Assert.All(bordas, c => Assert.Equal(Terreno.Agua, c.Terreno));
    }

    [Theory]
    [InlineData(1)]
    [InlineData(7)]
    [InlineData(2026)]
    public void Capitais_ficam_em_campo_do_proprio_reino_e_longe_uma_da_outra(int semente)
    {
        var mapa = GeradorDeMapa.Gerar(semente);
        Assert.Equal(2, mapa.Reinos.Count);
        foreach (var reino in mapa.Reinos)
        {
            var celula = mapa.Em(reino.Capital)!;
            Assert.Equal(Terreno.Campo, celula.Terreno);
            Assert.Equal(reino.Id, celula.Dono);
        }
        Assert.True(mapa.Reinos[0].Capital.DistanciaAte(mapa.Reinos[1].Capital) > GeradorDeMapa.RaioDoTerritorio * 2);
    }

    [Fact]
    public void Territorio_fica_em_terra_e_perto_da_capital()
    {
        var mapa = GeradorDeMapa.Gerar(2026);
        foreach (var c in mapa.Celulas.Where(c => c.Dono is not null))
        {
            Assert.NotEqual(Terreno.Agua, c.Terreno);
            Assert.True(c.Posicao.DistanciaAte(mapa.Reinos[c.Dono!.Value].Capital) <= GeradorDeMapa.RaioDoTerritorio);
        }
    }
}
