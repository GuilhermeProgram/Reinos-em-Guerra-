using ReinosEmGuerra.Core;

namespace ReinosEmGuerra.Core.Tests;

public class RecursosTests
{
    [Fact]
    public void Soma_e_subtracao_funcionam_por_valor()
    {
        var total = new Recursos(10, 5) + new Recursos(3, 2) - new Recursos(1, 1);

        Assert.Equal(new Recursos(12, 6), total);
    }

    [Theory]
    [InlineData(100, 50, true)]
    [InlineData(99, 50, false)]
    [InlineData(100, 49, false)]
    public void PodePagar_exige_ouro_e_comida_suficientes(int ouro, int comida, bool esperado)
    {
        var estoque = new Recursos(ouro, comida);

        Assert.Equal(esperado, estoque.PodePagar(new Recursos(100, 50)));
    }

    [Fact]
    public void Desconto_arredonda_para_cima()
    {
        // 20% de desconto em 55 = 44; em 7 = 5,6 → 6
        Assert.Equal(new Recursos(44, 6), new Recursos(55, 7).ComDesconto(0.2));
    }

    [Fact]
    public void Tesouro_so_gasta_quando_tem_saldo()
    {
        var tesouro = new Tesouro(new Recursos(50, 10));

        Assert.False(tesouro.TentarGastar(new Recursos(60, 0)));
        Assert.Equal(new Recursos(50, 10), tesouro.Saldo);

        Assert.True(tesouro.TentarGastar(new Recursos(30, 10)));
        Assert.Equal(new Recursos(20, 0), tesouro.Saldo);
    }

    [Fact]
    public void Tesouro_recusa_receber_valor_negativo()
    {
        var tesouro = new Tesouro(Recursos.Nenhum);

        Assert.Throws<ArgumentException>(() => tesouro.Receber(new Recursos(-1, 0)));
    }
}
