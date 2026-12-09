namespace ReinosEmGuerra.Core.Mapa;

public enum Terreno { Agua, Campo, Floresta, Colina, Montanha }

public static class TerrenoExtensoes
{
    public static bool EhTerra(this Terreno t) => t != Terreno.Agua;

    /// <summary>Onde dá para fundar cidade e erguer construções.</summary>
    public static bool PodeConstruir(this Terreno t) => t is Terreno.Campo or Terreno.Colina;

    /// <summary>Custo para uma tropa atravessar (usado depois no movimento das unidades).</summary>
    public static int CustoDeMovimento(this Terreno t) => t switch
    {
        Terreno.Campo => 1,
        Terreno.Floresta or Terreno.Colina => 2,
        Terreno.Montanha => 3,
        _ => int.MaxValue,
    };
}
