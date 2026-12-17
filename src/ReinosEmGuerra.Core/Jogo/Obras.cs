using ReinosEmGuerra.Core.Mapa;

namespace ReinosEmGuerra.Core.Jogo;

/// <summary>O que o construtor pode levantar. Cada obra pede um tipo de terreno e rende algo por turno.</summary>
public enum TipoDeObra { Casa, Fazenda, Serraria, Mina }

public static class Obras
{
    public static string Nome(this TipoDeObra o) => o switch
    {
        TipoDeObra.Casa => "Casa",
        TipoDeObra.Fazenda => "Fazenda",
        TipoDeObra.Serraria => "Serraria",
        _ => "Mina de ferro",
    };

    /// <summary>Em que terreno a obra pode ser feita.</summary>
    public static bool Aceita(this TipoDeObra o, Terreno t) => o switch
    {
        TipoDeObra.Casa or TipoDeObra.Fazenda => t == Terreno.Campo,
        TipoDeObra.Serraria => t == Terreno.Floresta,
        _ => t == Terreno.Colina,
    };

    /// <summary>A obra que o construtor oferece neste terreno (a casa não entra: os arredores das cidades já crescem sozinhos).</summary>
    public static TipoDeObra? ParaTerreno(Terreno t) => t switch
    {
        Terreno.Campo => TipoDeObra.Fazenda,
        Terreno.Floresta => TipoDeObra.Serraria,
        Terreno.Colina => TipoDeObra.Mina,
        _ => null,
    };

    public static string OndeFica(this TipoDeObra o) => o switch
    {
        TipoDeObra.Casa or TipoDeObra.Fazenda => "campo aberto",
        TipoDeObra.Serraria => "floresta",
        _ => "colina",
    };

    public static Recursos Custo(this TipoDeObra o) => o switch
    {
        TipoDeObra.Casa => new(Ouro: 15, Comida: 0),
        TipoDeObra.Fazenda => new(Ouro: 15, Comida: 0),
        TipoDeObra.Serraria => new(Ouro: 20, Comida: 0),
        _ => new(Ouro: 30, Comida: 0),
    };

    public static int Turnos(this TipoDeObra o) => o switch
    {
        TipoDeObra.Mina => 3,
        _ => 2,
    };

    /// <summary>O que a obra pronta rende por turno, além do que o terreno já rende.</summary>
    public static Recursos Renda(this TipoDeObra o) => o switch
    {
        TipoDeObra.Casa => new(Ouro: 1, Comida: 1),
        TipoDeObra.Fazenda => new(Ouro: 0, Comida: 3),
        TipoDeObra.Serraria => new(Ouro: 2, Comida: 0),
        _ => new(Ouro: 3, Comida: 0),
    };

    public static string Descricao(this TipoDeObra o) => o switch
    {
        TipoDeObra.Casa => "Casa para o povo.",
        TipoDeObra.Fazenda => "Planta e celeiro: muita comida.",
        TipoDeObra.Serraria => "Corta e vende madeira.",
        _ => "Extrai minério para a forja do reino.",
    };
}
