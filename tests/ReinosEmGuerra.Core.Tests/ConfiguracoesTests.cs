using ReinosEmGuerra.Core;

namespace ReinosEmGuerra.Core.Tests;

public class ConfiguracoesTests
{
    [Fact]
    public void Volumes_ficam_entre_0_e_100()
    {
        var c = new Configuracoes { VolumeMusica = 150, VolumeEfeitos = -10 };

        Assert.Equal(100, c.VolumeMusica);
        Assert.Equal(0, c.VolumeEfeitos);
    }

    [Theory]
    [InlineData(0, 1)]
    [InlineData(1, 1)]
    [InlineData(2, 2)]
    [InlineData(5, 2)]
    public void Velocidade_so_aceita_1x_ou_2x(int pedida, int esperada)
    {
        Assert.Equal(esperada, new Configuracoes { Velocidade = pedida }.Velocidade);
    }

    [Fact]
    public void With_cria_copia_sem_alterar_o_original()
    {
        var original = Configuracoes.Padrao;
        var alterada = original with { MostrarDicas = false };

        Assert.True(original.MostrarDicas);
        Assert.False(alterada.MostrarDicas);
    }

    [Fact]
    public void Mapa_comeca_em_2D_por_padrao()
    {
        Assert.False(Configuracoes.Padrao.MapaEm3D);
        Assert.False(Configuracoes.Padrao.MostrarFps);
    }

    [Fact]
    public void So_o_modo_Defesa_esta_disponivel_por_enquanto()
    {
        Assert.Equal([ModoDeJogoId.Defesa], ModoDeJogo.Todos.Where(m => m.Disponivel).Select(m => m.Id));
    }
}
