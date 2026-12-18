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
        Assert.Equal(Era.Cobre, Era.Pedra.Proxima());
        Assert.Equal(Era.Bronze, Era.Cobre.Proxima());
        Assert.Equal(Era.Ferro, Era.Bronze.Proxima());
        Assert.Equal(Era.Ouro, Era.Ferro.Proxima());
        Assert.Equal(Era.Aco, Era.Ouro.Proxima());
        Assert.Equal(Era.Polvora, Era.Aco.Proxima());
        Assert.Equal(Era.Industrial, Era.Polvora.Proxima());
        Assert.Equal(Era.Atomica, Era.Industrial.Proxima());
        Assert.Null(Era.Atomica.Proxima());
        Assert.Equal(9, Enum.GetValues<Era>().Length);
    }
}
