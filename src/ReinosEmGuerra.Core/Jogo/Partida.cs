using ReinosEmGuerra.Core.Mapa;

namespace ReinosEmGuerra.Core.Jogo;

public enum Visibilidade { Oculto, Explorado, Visivel }

/// <summary>
/// Uma partida por turnos: o reino começa pequeno, no escuro, e cresce com o tempo.
/// Toda a regra fica aqui (C# puro, testável); a tela só mostra o resultado.
/// </summary>
public sealed class Partida
{
    /// <summary>Quantos hexágonos além da fronteira o reino enxerga.</summary>
    public const int AlcanceDaVisao = 2;


    private readonly HashSet<Hexagono> _territorio;
    private readonly HashSet<Hexagono> _explorados = [];
    private readonly HashSet<Hexagono> _visiveis = [];
    private readonly List<string> _eventos = [];
    private readonly List<Unidade> _unidades = [];
    private int _proximoId = 1;

    public Partida(MapaDoMundo mapa)
    {
        Mapa = mapa;
        Capital = mapa.Reinos[0].Capital;
        // começa pequeno: só a capital e os vizinhos de terra
        _territorio = [Capital, .. Capital.Vizinhos().Where(h => mapa.Em(h)?.Terreno.EhTerra() == true)];
        Tesouro = new Tesouro(new Recursos(Ouro: 20, Comida: 0));
        // o primeiro guerreiro começa ao lado do castelo, pronto para explorar
        var inicio = Capital.Vizinhos().FirstOrDefault(h => mapa.Em(h)?.Terreno == Terreno.Campo, Capital);
        _unidades.Add(new Unidade(_proximoId++, TipoDeUnidade.Guerreiro, dono: 0, inicio));
        AtualizarVisao();
    }

    public static Partida Nova(int semente) => new(GeradorDeMapa.Gerar(semente));

    public MapaDoMundo Mapa { get; }
    public Hexagono Capital { get; }
    public int Turno { get; private set; } = 1;
    public Tesouro Tesouro { get; }

    /// <summary>Comida guardada para o próximo crescimento (0 a <see cref="ComidaParaCrescer"/>).</summary>
    public int Crescimento { get; private set; }

    /// <summary>Comida para ganhar mais um hexágono: quanto maior o reino, mais caro crescer.</summary>
    public int ComidaParaCrescer => 8 + 3 * _territorio.Count;

    /// <summary>O tamanho da capital: começa aldeia e evolui com obras pagas pelo jogador.</summary>
    public NivelDaVila Nivel { get; private set; } = NivelDaVila.Aldeia;

    /// <summary>A obra em andamento na capital (nula se não há obra).</summary>
    public Obra? ObraAtual { get; private set; }

    /// <summary>
    /// Por que a capital não pode evoluir agora (nulo = pode).
    /// Fica no C# para a tela só mostrar o texto, sem repetir a regra.
    /// </summary>
    public string? PorQueNaoEvolui()
    {
        if (ObraAtual is not null) return "Já há uma obra em andamento.";
        if (Nivel.Proximo() is not { } proximo) return "A capital já é um castelo.";
        if (_territorio.Count < proximo.TerritorioMinimo())
            return $"O reino precisa de {proximo.TerritorioMinimo()} hexágonos (tem {_territorio.Count}).";
        if (!Tesouro.Saldo.PodePagar(proximo.CustoDaObra()))
            return $"Faltam {proximo.CustoDaObra().Ouro - Tesouro.Saldo.Ouro} de ouro.";
        return null;
    }

    /// <summary>Paga e começa a obra do próximo nível. Devolve falso se não der.</summary>
    public bool Evoluir()
    {
        if (PorQueNaoEvolui() is not null) return false;
        var proximo = Nivel.Proximo()!.Value;
        if (!Tesouro.TentarGastar(proximo.CustoDaObra())) return false;
        ObraAtual = new Obra(proximo, proximo.TurnosDeObra());
        return true;
    }

    public IReadOnlySet<Hexagono> Territorio => _territorio;
    public IReadOnlyList<string> EventosDoTurno => _eventos;
    public IReadOnlyList<Unidade> Unidades => _unidades;

    public Unidade? UnidadeEm(Hexagono h) => _unidades.FirstOrDefault(u => u.Posicao == h);

    /// <summary>Hexágonos para onde a tropa ainda pode andar neste turno (sem contar onde ela está).</summary>
    public IReadOnlyCollection<Hexagono> AlcanceDe(Unidade u) =>
        Caminhos.Alcance(Mapa, u.Posicao, u.MovimentoRestante, h => UnidadeEm(h) is not null)
            .Keys.Where(h => h != u.Posicao).ToList();

    /// <summary>
    /// Anda com a tropa até o destino, se couber no movimento do turno.
    /// Devolve o caminho percorrido (para a tela animar) ou nulo se não deu.
    /// </summary>
    public IReadOnlyList<Hexagono>? Mover(Unidade u, Hexagono destino)
    {
        if (!_unidades.Contains(u)) return null;
        var caminho = Caminhos.Ate(Mapa, u.Posicao, destino, u.MovimentoRestante, h => UnidadeEm(h) is not null);
        if (caminho is null) return null;
        u.MovimentoRestante -= caminho.Sum(h => Mapa.Em(h)!.Terreno.CustoDeMovimento());
        u.Posicao = destino;
        AtualizarVisao();
        return caminho;
    }

    public Visibilidade VisibilidadeDe(Hexagono h) =>
        _visiveis.Contains(h) ? Visibilidade.Visivel
        : _explorados.Contains(h) ? Visibilidade.Explorado
        : Visibilidade.Oculto;

    /// <summary>O que o território rende por turno.</summary>
    public Recursos RendaPorTurno() =>
        _territorio.Select(h => Mapa.Em(h)!.Terreno).Aggregate(Nivel.Renda(), (soma, t) => soma + Rende(t));

    public static Recursos Rende(Terreno t) => t switch
    {
        Terreno.Campo => new(Ouro: 0, Comida: 2),
        Terreno.Floresta => new(Ouro: 1, Comida: 1),
        Terreno.Colina => new(Ouro: 2, Comida: 0),
        Terreno.Montanha => new(Ouro: 1, Comida: 0),
        _ => Recursos.Nenhum,
    };

    /// <summary>Fecha o turno: recolhe a renda, cresce se tiver comida e revela o que ficou à vista.</summary>
    public void PassarTurno()
    {
        _eventos.Clear();
        var renda = RendaPorTurno();
        Tesouro.Receber(renda with { Comida = 0 });
        Crescimento += renda.Comida;

        // no máximo um hexágono por turno: o reino cresce aos poucos
        if (Crescimento >= ComidaParaCrescer && ProximoHexagono() is { } novo)
        {
            Crescimento -= ComidaParaCrescer;
            _territorio.Add(novo);
            _eventos.Add($"O reino cresceu: um novo hexágono de {Mapa.Em(novo)!.Terreno.ToString().ToLowerInvariant()}.");
        }
        Crescimento = Math.Min(Crescimento, ComidaParaCrescer);

        foreach (var u in _unidades) u.NovoTurno();

        // a obra avança um turno; quando acaba, a capital sobe de nível
        if (ObraAtual is { } obra)
        {
            if (obra.TurnosRestantes <= 1)
            {
                Nivel = obra.Para;
                ObraAtual = null;
                _eventos.Add($"Obra concluída: a capital agora é {Nivel.ComArtigo()}!");
            }
            else ObraAtual = obra with { TurnosRestantes = obra.TurnosRestantes - 1 };
        }

        var antes = _explorados.Count;
        Turno++;
        AtualizarVisao();
        if (_explorados.Count > antes)
            _eventos.Add($"{_explorados.Count - antes} hexágonos novos descobertos.");
    }

    /// <summary>
    /// Escolhe para onde o reino cresce: terra livre encostada no território,
    /// preferindo o que rende comida e o que está mais perto da capital.
    /// </summary>
    public Hexagono? ProximoHexagono() =>
        _territorio
            .SelectMany(h => h.Vizinhos())
            .Distinct()
            .Where(h => !_territorio.Contains(h) && Mapa.Em(h) is { } c && c.Terreno.EhTerra() && c.Dono is null or 0)
            .OrderByDescending(h => Rende(Mapa.Em(h)!.Terreno).Comida)
            .ThenBy(h => h.DistanciaAte(Capital))
            .ThenBy(h => h.Q).ThenBy(h => h.R) // desempate fixo: o mesmo jogo sempre cresce igual
            .Select(h => (Hexagono?)h)
            .FirstOrDefault();

    private void AtualizarVisao()
    {
        _visiveis.Clear();
        foreach (var c in Mapa.Celulas)
            if (_territorio.Any(t => t.DistanciaAte(c.Posicao) <= AlcanceDaVisao)
                || Capital.DistanciaAte(c.Posicao) <= Nivel.Visao()
                || _unidades.Any(u => u.Dono == 0 && u.Posicao.DistanciaAte(c.Posicao) <= u.Visao))
                _visiveis.Add(c.Posicao);
        _explorados.UnionWith(_visiveis);
    }
}
