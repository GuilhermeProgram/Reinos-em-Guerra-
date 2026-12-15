using ReinosEmGuerra.Core;

namespace ReinosEmGuerra.Core.Tests;

public class ImperadorTests
{
    [Fact]
    public void Existem_tres_imperadores_com_ids_unicos()
    {
        Assert.Equal(3, Imperador.Todos.Count);
        Assert.Equal(3, Imperador.Todos.Select(i => i.Id).Distinct().Count());
    }

    [Fact]
    public void Qin_Shi_Huang_constroi_mais_barato()
    {
        var qin = Imperador.Obter(ImperadorId.QinShiHuang);
        var cesar = Imperador.Obter(ImperadorId.JulioCesar);
        var custo = new Recursos(100, 0);

        Assert.Equal(new Recursos(80, 0), qin.CustoComBonus(custo));
        Assert.Equal(custo, cesar.CustoComBonus(custo));
    }

    [Fact]
    public void Eras_avancam_em_ordem_e_param_na_ultima()
    {
        Assert.Equal(Era.Antiga, Era.Pedra.Proxima());
        Assert.Equal(Era.Medieval, Era.Antiga.Proxima());
        Assert.Equal(Era.Polvora, Era.Medieval.Proxima());
        Assert.Equal(Era.Futuro, Era.Polvora.Proxima());
        Assert.Null(Era.Futuro.Proxima());
        Assert.Equal(5, Enum.GetValues<Era>().Length);
    }
}
