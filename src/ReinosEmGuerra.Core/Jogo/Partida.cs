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
    private readonly Dictionary<Hexagono, LocalDeAventura> _locais = [];
    private readonly Dictionary<Hexagono, int> _casas = [];   // turnos que faltam (0 = pronta)
    private readonly Random _sorte;
    private int _proximoId = 1;

    private readonly ImperadorId? _reino;

    public Partida(MapaDoMundo mapa, int semente = 0, ImperadorId? reino = null)
    {
        _reino = reino;
        _sorte = new Random(semente * 7 + 3);
        Mapa = mapa;
        Capital = mapa.Reinos[0].Capital;
        // começa pequeno: só a capital e os vizinhos de terra
        _territorio = [Capital, .. Capital.Vizinhos().Where(h => mapa.Em(h)?.Terreno.EhTerra() == true)];
        Tesouro = new Tesouro(new Recursos(Ouro: 20, Comida: 0));
        // o primeiro guerreiro (Idade da Pedra: um batedor com bastão) começa ao lado da aldeia, pronto para explorar
        var inicio = Capital.Vizinhos().FirstOrDefault(h => mapa.Em(h)?.Terreno == Terreno.Campo, Capital);
        _unidades.Add(new Unidade(_proximoId++, TipoDeUnidade.Guerreiro, dono: 0, inicio, TropaAtual));
        EspalharAventuras(new Random(semente + 101));
        AtualizarVisao();
    }

    public static Partida Nova(int semente, ImperadorId? reino = null) => new(GeradorDeMapa.Gerar(semente), semente, reino);

    // ---------------- Eras ----------------

    /// <summary>
    /// A era do mundo: avança sozinha com os turnos (<see cref="Custos.TurnosPorEra"/> por era),
    /// quer o jogador tenha pesquisado ou não.
    /// </summary>
    public Era EraDaPartida => (Era)Math.Min((Turno - 1) / Custos.TurnosPorEra, (int)Era.Futuro);

    /// <summary>A era da tecnologia do jogador: só sobe quando ele pesquisa, e nunca passa da era do mundo.</summary>
    public Era Tecnologia { get; private set; } = Era.Pedra;

    /// <summary>A tropa que o castelo treina agora (a da tecnologia do jogador, com a exclusiva do reino se houver).</summary>
    public Tropa TropaAtual => LinhaDoGuerreiro.Para(Tecnologia, _reino);

    /// <summary>Por que não dá para pesquisar a próxima era agora (nulo = pode).</summary>
    public string? PorQueNaoPesquisa()
    {
        if (Tecnologia.Proxima() is not { } proxima) return "Já é a última era.";
        if (proxima > EraDaPartida) return $"O mundo ainda não chegou à {proxima.Nome()}.";
        var custo = Custos.Pesquisa(proxima);
        if (!Tesouro.Saldo.PodePagar(custo)) return $"Faltam {custo.Ouro - Tesouro.Saldo.Ouro} de ouro.";
        return null;
    }

    /// <summary>
    /// Pesquisa a próxima era (provisório, direto no castelo; o plano é fazer isso numa zona de pesquisa).
    /// </summary>
    public bool Pesquisar()
    {
        if (PorQueNaoPesquisa() is not null) return false;
        var proxima = Tecnologia.Proxima()!.Value;
        if (!Tesouro.TentarGastar(Custos.Pesquisa(proxima))) return false;
        Tecnologia = proxima;
        _eventos.Add($"Pesquisa concluída: o reino agora conhece a {proxima.Nome()}. Novos guerreiros: {TropaAtual.Nome}.");
        return true;
    }

    // ---------------- Aventuras ----------------

    /// <summary>Cavernas (nas colinas) e ruínas (em campos e florestas), longe das capitais e longe umas das outras.</summary>
    private void EspalharAventuras(Random rnd)
    {
        var capitais = Mapa.Reinos.Select(r => r.Capital).ToList();
        bool Livre(Celula c) => capitais.All(cap => cap.DistanciaAte(c.Posicao) >= 3)
                                && _locais.Keys.All(l => l.DistanciaAte(c.Posicao) >= 3);
        void Espalhar(TipoDeLocal tipo, Func<Terreno, bool> ondePode, int quantos)
        {
            var candidatas = Mapa.Celulas.Where(c => ondePode(c.Terreno)).OrderBy(_ => rnd.Next()).ToList();
            foreach (var c in candidatas)
            {
                if (_locais.Count(l => l.Value.Tipo == tipo) >= quantos) break;
                if (Livre(c)) _locais[c.Posicao] = new LocalDeAventura(tipo);
            }
        }
        Espalhar(TipoDeLocal.Caverna, t => t == Terreno.Colina, 4);
        Espalhar(TipoDeLocal.Ruina, t => t is Terreno.Campo or Terreno.Floresta, 4);
    }

    public IReadOnlyDictionary<Hexagono, LocalDeAventura> Locais => _locais;

    public string? PorQueNaoExplora(Unidade u)
    {
        if (u.Ocupada) return "A tropa já está ocupada.";
        if (!_locais.TryGetValue(u.Posicao, out var local)) return "Não há nada para explorar aqui.";
        if (local.Explorado) return $"{local.Nome} já foi explorada.";
        return null;
    }

    /// <summary>A tropa entra no local e fica presa alguns turnos; o resultado sai no fim.</summary>
    public bool Explorar(Unidade u)
    {
        if (PorQueNaoExplora(u) is not null) return false;
        u.Tarefa = new Tarefa(TipoDeTarefa.Explorar, u.Posicao, _locais[u.Posicao].Turnos);
        u.MovimentoRestante = 0;
        return true;
    }

    private void TerminarExploracao(Unidade u, Hexagono onde)
    {
        var local = _locais[onde];
        _locais[onde] = local with { Explorado = true };
        var sorte = _sorte.Next(100);
        var lugar = local.Tipo == TipoDeLocal.Caverna ? "na caverna" : "nas ruínas";

        // chances: caverna é mais arriscada e mais rica que as ruínas
        var (tesouro, monstro, mapa) = local.Tipo == TipoDeLocal.Caverna ? (35, 65, 80) : (40, 52, 82);
        if (sorte < tesouro)
        {
            var ouro = local.Tipo == TipoDeLocal.Caverna ? _sorte.Next(30, 61) : _sorte.Next(20, 41);
            Tesouro.Receber(new Recursos(ouro, 0));
            _eventos.Add($"Tesouro {lugar}! O {u.Nome.ToLowerInvariant()} achou {ouro} de ouro.");
        }
        else if (sorte < monstro)
        {
            var dano = _sorte.Next(4, 9);
            u.Vida -= dano;
            if (u.Vida <= 0)
            {
                _unidades.Remove(u);
                _eventos.Add($"Uma criatura vivia {lugar}. O {u.Nome.ToLowerInvariant()} não voltou.");
            }
            else _eventos.Add($"Uma criatura atacou {lugar}: o {u.Nome.ToLowerInvariant()} perdeu {dano} de vida, mas escapou.");
        }
        else if (sorte < mapa)
        {
            foreach (var c in Mapa.Celulas)
                if (c.Posicao.DistanciaAte(onde) <= 4) _explorados.Add(c.Posicao);
            _eventos.Add($"Um mapa antigo {lugar} revelou as terras em volta.");
        }
        else
        {
            var vaga = onde.Vizinhos().Prepend(onde).FirstOrDefault(h => Mapa.Em(h) is { } c && c.Terreno.EhTerra()
                && c.Terreno.CustoDeMovimento() <= 2 && UnidadeEm(h) is null, onde);
            if (UnidadeEm(vaga) is null)
            {
                var perdido = new Unidade(_proximoId++, TipoDeUnidade.Guerreiro, dono: 0, vaga, TropaAtual);
                _unidades.Add(perdido);
                _eventos.Add($"Um {perdido.Nome.ToLowerInvariant()} perdido {lugar} se juntou ao reino!");
            }
            else _eventos.Add($"Só poeira e ossos {lugar}.");
        }
    }

    // ---------------- Castelo: recrutar ----------------

    /// <summary>Quem está sendo treinado no castelo (um por vez).</summary>
    public Recrutamento? Recrutando { get; private set; }

    /// <summary>Quanto custa treinar este tipo agora (o guerreiro custa o da tropa da era do jogador).</summary>
    public Recursos CustoDeRecrutar(TipoDeUnidade tipo) => tipo == TipoDeUnidade.Guerreiro ? TropaAtual.Custo : Custos.Construtor;

    public string? PorQueNaoRecruta(TipoDeUnidade tipo)
    {
        if (Recrutando is not null) return $"O castelo já está treinando um {Recrutando.Nome.ToLowerInvariant()}.";
        var custo = CustoDeRecrutar(tipo);
        if (!Tesouro.Saldo.PodePagar(custo)) return $"Faltam {custo.Ouro - Tesouro.Saldo.Ouro} de ouro.";
        return null;
    }

    public bool Recrutar(TipoDeUnidade tipo)
    {
        if (PorQueNaoRecruta(tipo) is not null || !Tesouro.TentarGastar(CustoDeRecrutar(tipo))) return false;
        Recrutando = new Recrutamento(tipo, Custos.TurnosParaRecrutar(tipo), tipo == TipoDeUnidade.Guerreiro ? TropaAtual : null);
        return true;
    }

    // ---------------- Construtor: casas ----------------

    /// <summary>Casa no hexágono: nula = sem casa; 0 = pronta; mais que 0 = turnos de obra que faltam.</summary>
    public int? CasaEm(Hexagono h) => _casas.TryGetValue(h, out var t) ? t : null;

    public IReadOnlyDictionary<Hexagono, int> Casas => _casas;

    public string? PorQueNaoConstroi(Unidade u)
    {
        if (u.Tipo != TipoDeUnidade.Construtor) return "Só o construtor levanta casas.";
        if (u.Ocupada) return "O construtor já está trabalhando.";
        if (!_territorio.Contains(u.Posicao)) return "Casas só dentro do reino.";
        if (u.Posicao == Capital) return "Aqui já é a capital.";
        if (Mapa.Em(u.Posicao)!.Terreno != Terreno.Campo) return "Casas só em campo aberto.";
        if (_casas.ContainsKey(u.Posicao)) return "Já existe uma casa aqui.";
        if (_locais.ContainsKey(u.Posicao)) return "Não dá para construir em cima de uma ruína.";
        if (!Tesouro.Saldo.PodePagar(Custos.Casa)) return $"Faltam {Custos.Casa.Ouro - Tesouro.Saldo.Ouro} de ouro.";
        return null;
    }

    public bool ConstruirCasa(Unidade u)
    {
        if (PorQueNaoConstroi(u) is not null || !Tesouro.TentarGastar(Custos.Casa)) return false;
        _casas[u.Posicao] = Custos.TurnosDaCasa;
        u.Tarefa = new Tarefa(TipoDeTarefa.ConstruirCasa, u.Posicao, Custos.TurnosDaCasa);
        u.MovimentoRestante = 0;
        return true;
    }

    /// <summary>Avança os trabalhos das tropas e o treino do castelo (chamado ao passar o turno).</summary>
    private void AvancarTrabalhos()
    {
        foreach (var u in _unidades.ToList())
        {
            if (u.Tarefa is not { } t) continue;
            if (t.TurnosRestantes > 1)
            {
                u.Tarefa = t with { TurnosRestantes = t.TurnosRestantes - 1 };
                if (t.Tipo == TipoDeTarefa.ConstruirCasa) _casas[t.Onde] = t.TurnosRestantes - 1;
                continue;
            }
            u.Tarefa = null;
            if (t.Tipo == TipoDeTarefa.ConstruirCasa)
            {
                _casas[t.Onde] = 0;
                u.CasasFeitas++;
                if (u.CasasFeitas >= Custos.CasasPorConstrutor)
                {
                    _unidades.Remove(u);
                    _eventos.Add("O construtor terminou a segunda casa e foi morar nela: ele sai do jogo. Para mais casas, treine outro construtor.");
                }
                else _eventos.Add($"O construtor terminou uma casa ({u.CasasFeitas} de {Custos.CasasPorConstrutor}): +1 ouro e +1 comida por turno.");
            }
            else TerminarExploracao(u, t.Onde);
        }

        if (Recrutando is { } rec)
        {
            if (rec.TurnosRestantes > 1) Recrutando = rec with { TurnosRestantes = rec.TurnosRestantes - 1 };
            else
            {
                Recrutando = null;
                var vaga = Capital.Vizinhos().Prepend(Capital).FirstOrDefault(h => Mapa.Em(h) is { } c && c.Terreno.EhTerra()
                    && c.Terreno.CustoDeMovimento() <= 2 && UnidadeEm(h) is null, Capital);
                var nova = new Unidade(_proximoId++, rec.Tipo, dono: 0, vaga, rec.Tropa);
                _unidades.Add(nova);
                _eventos.Add($"Um novo {nova.Nome.ToLowerInvariant()} saiu do castelo.");
            }
        }
    }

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
    public IReadOnlyCollection<Hexagono> AlcanceDe(Unidade u) => u.Ocupada ? [] :
        Caminhos.Alcance(Mapa, u.Posicao, u.MovimentoRestante, h => UnidadeEm(h) is not null)
            .Keys.Where(h => h != u.Posicao).ToList();

    /// <summary>
    /// Anda com a tropa até o destino, se couber no movimento do turno.
    /// Devolve o caminho percorrido (para a tela animar) ou nulo se não deu.
    /// </summary>
    public IReadOnlyList<Hexagono>? Mover(Unidade u, Hexagono destino)
    {
        if (!_unidades.Contains(u) || u.Ocupada) return null;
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
        _territorio.Select(h => Mapa.Em(h)!.Terreno).Aggregate(Nivel.Renda(), (soma, t) => soma + Rende(t))
        + _casas.Where(c => c.Value == 0 && _territorio.Contains(c.Key))
                .Aggregate(Recursos.Nenhum, (soma, _) => soma + Custos.RendaDaCasa);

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

        AvancarTrabalhos();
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
        var eraAntes = EraDaPartida;
        Turno++;
        if (EraDaPartida != eraAntes)
            _eventos.Add(Tecnologia < EraDaPartida
                ? $"O mundo entrou na {EraDaPartida.Nome()}! Sua tecnologia ainda é a da {Tecnologia.Nome()}: pesquise para acompanhar."
                : $"O mundo entrou na {EraDaPartida.Nome()}.");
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
