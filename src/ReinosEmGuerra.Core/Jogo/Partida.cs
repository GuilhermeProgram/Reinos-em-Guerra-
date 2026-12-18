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
    private readonly Dictionary<Hexagono, int> _casas = [];   // obras do construtor: turnos que faltam (0 = pronta)
    private readonly Dictionary<Hexagono, TipoDeObra> _tipoDaObra = [];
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
        EspalharZonaDePesquisa(new Random(semente + 303));
        AtualizarVisao();
    }

    public static Partida Nova(int semente, ImperadorId? reino = null) => new(GeradorDeMapa.Gerar(semente), semente, reino);

    // ---------------- Eras ----------------

    /// <summary>
    /// A era do mundo: avança sozinha com os turnos (<see cref="Custos.TurnosPorEra"/> por era),
    /// quer o jogador tenha pesquisado ou não.
    /// </summary>
    public Era EraDaPartida => (Era)Math.Min((Turno - 1) / Custos.TurnosPorEra, (int)Era.Atomica);

    /// <summary>A era da tecnologia do jogador: só sobe quando ele pesquisa, e nunca passa da era do mundo.</summary>
    public Era Tecnologia
    {
        get
        {
            var era = Era.Pedra;
            while (era.Proxima() is { } prox && prox <= EraDaPartida && DescobertasDaEra(era) >= Custos.PesquisasPorEra) era = prox;
            return era;
        }
    }

    private readonly HashSet<string> _descobertas = [];
    private Descoberta? _pesquisando;

    /// <summary>As descobertas que o reino já fez.</summary>
    public IReadOnlyCollection<string> Descobertas => _descobertas;

    public bool JaDescobriu(Descoberta d) => _descobertas.Contains(d.Id);

    /// <summary>Quantas descobertas desta era o reino já tem.</summary>
    public int DescobertasDaEra(Era era) => Arvore.DaEra(era).Count(JaDescobriu);

    /// <summary>A soma dos bônus de tudo o que o reino descobriu.</summary>
    public Bonus Bonus => Arvore.Todas.Where(JaDescobriu).Aggregate(new Bonus(), (soma, d) => soma + d.Bonus);

    /// <summary>O preço de evoluir a capital para este nível, já com o desconto da Construção.</summary>
    public Recursos CustoDeEvoluir(NivelDaVila nivel)
    {
        var base_ = nivel.CustoDaObra();
        return new Recursos(Ouro: base_.Ouro * (100 - Math.Min(50, Bonus.DescontoDaCapital)) / 100, Comida: base_.Comida);
    }

    /// <summary>A tropa que o castelo treina agora (a da tecnologia do jogador, com a exclusiva do reino se houver).</summary>
    /// <summary>
    /// O desenho da unidade na tela. Cada povo tem o seu rosto, pele e cabelo, e um guerreiro por era
    /// ("Roma_Pedra", "Mongolia_Ferro"...); construtor, cientista e colono também são do povo ("China_Colono").
    /// No menu (sem povo) vale o desenho genérico.
    /// </summary>
    public string VisualDe(Unidade u)
    {
        if (_reino is not { } r || !Povos.TryGetValue(r, out var povo)) return u.Visual;
        return u.Tipo == TipoDeUnidade.Guerreiro && u.Tropa is not null ? $"{povo}_{u.Tropa.Era}" : $"{povo}_{u.Tipo}";
    }

    private static readonly Dictionary<ImperadorId, string> Povos = new()
    {
        [ImperadorId.JulioCesar] = "Roma",
        [ImperadorId.GengisKhan] = "Mongolia",
        [ImperadorId.QinShiHuang] = "China",
    };

    public Tropa TropaAtual => LinhaDoGuerreiro.Para(Tecnologia, _reino);

    /// <summary>A tecnologia que o cientista está descobrindo agora (nula = nenhuma pesquisa em andamento).</summary>
    public Descoberta? PesquisaEmAndamento => _pesquisando;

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

    // ---------------- Zona de pesquisa ----------------

    private readonly HashSet<Hexagono> _zonas = [];

    /// <summary>Onde o cientista pesquisa. É um acampamento de escavação, a poucos hexágonos da capital.</summary>
    public IReadOnlySet<Hexagono> ZonasDePesquisa => _zonas;

    /// <summary>Uma zona em campo ou colina, a 3 a 5 hexágonos da capital e que dá para alcançar por terra.</summary>
    private void EspalharZonaDePesquisa(Random rnd)
    {
        var alcancaveis = Caminhos.Alcance(Mapa, Capital, 30, _ => false).Keys.ToHashSet();
        var inimigas = Mapa.Reinos.Skip(1).Select(r => r.Capital).ToList();
        var candidatas = Mapa.Celulas
            .Where(c => c.Terreno is Terreno.Campo or Terreno.Colina
                && Capital.DistanciaAte(c.Posicao) is >= 3 and <= 5
                && inimigas.All(i => i.DistanciaAte(c.Posicao) >= 4)
                && !_locais.ContainsKey(c.Posicao) && alcancaveis.Contains(c.Posicao))
            .OrderBy(_ => rnd.Next()).ToList();
        if (candidatas.Count > 0) _zonas.Add(candidatas[0].Posicao);
    }

    /// <summary>A descoberta que o jogo sugere quando o jogador não escolheu nenhuma: a primeira que falta na era atual.</summary>
    public Descoberta? Sugestao => Arvore.DaEra(Tecnologia).FirstOrDefault(d => !JaDescobriu(d));

    /// <summary>Por que esta descoberta não pode ser pesquisada agora (nulo = pode), sem olhar o cientista.</summary>
    public string? PorQueNaoDescobre(Descoberta d)
    {
        if (JaDescobriu(d)) return "O reino já descobriu isso.";
        if (_pesquisando is not null) return "Já há uma pesquisa em andamento.";
        if (d.Era > Tecnologia)
            return d.Era > EraDaPartida
                ? $"O mundo ainda não chegou à {d.Era.Nome()}: não há o que descobrir."
                : $"Descubra {Custos.PesquisasPorEra} tecnologias da {Tecnologia.Nome()} para chegar à {d.Era.Nome()} ({DescobertasDaEra(Tecnologia)} de {Custos.PesquisasPorEra}).";
        if (!Tesouro.Saldo.PodePagar(d.Custo)) return $"Faltam {d.Custo.Ouro - Tesouro.Saldo.Ouro} de ouro.";
        return null;
    }

    /// <summary>Por que este cientista não pode começar a pesquisar agora (nulo = pode).</summary>
    public string? PorQueNaoPesquisa(Unidade u, Descoberta? d = null)
    {
        if (u.Tipo != TipoDeUnidade.Cientista) return "Só o cientista pesquisa.";
        if (u.Ocupada) return "O cientista já está trabalhando.";
        if (!_zonas.Contains(u.Posicao)) return "Leve o cientista até a zona de pesquisa.";
        d ??= Sugestao;
        if (d is null) return "O reino já conhece tudo desta era.";
        return PorQueNaoDescobre(d);
    }

    /// <summary>Paga e começa a pesquisar a descoberta escolhida: o cientista fica na zona alguns turnos.</summary>
    public bool Pesquisar(Unidade u, Descoberta? d = null)
    {
        d ??= Sugestao;
        if (d is null || PorQueNaoPesquisa(u, d) is not null) return false;
        if (!Tesouro.TentarGastar(d.Custo)) return false;
        _pesquisando = d;
        u.Tarefa = new Tarefa(TipoDeTarefa.Pesquisar, u.Posicao, d.Turnos);
        u.MovimentoRestante = 0;
        return true;
    }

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
    public Recursos CustoDeRecrutar(TipoDeUnidade tipo) => tipo switch
    {
        TipoDeUnidade.Guerreiro => TropaAtual.Custo,
        TipoDeUnidade.Construtor => Custos.Construtor,
        TipoDeUnidade.Colono => Custos.Colono,
        _ => Custos.Cientista,
    };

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

    // ---------------- Colono: cidades ----------------

    private readonly Dictionary<Hexagono, int> _cidades = [];   // turnos que faltam (0 = pronta)

    /// <summary>Cidades fundadas por colonos: 0 = pronta; mais que 0 = turnos que faltam. A capital não entra aqui.</summary>
    public IReadOnlyDictionary<Hexagono, int> Cidades => _cidades;

    /// <summary>Por que este colono não pode fundar uma cidade onde está (nulo = pode).</summary>
    public string? PorQueNaoFunda(Unidade u)
    {
        if (u.Tipo != TipoDeUnidade.Colono) return "Só o colono funda cidades.";
        if (u.Ocupada) return "O colono já está trabalhando.";
        var c = Mapa.Em(u.Posicao)!;
        if (c.Terreno is not (Terreno.Campo or Terreno.Floresta or Terreno.Colina)) return "Cidades só em campo, floresta ou colina.";
        if (c.Dono is { } dono && dono != 0) return "Esta terra pertence a outro reino.";
        if (_locais.ContainsKey(u.Posicao) || _zonas.Contains(u.Posicao)) return "Este lugar já tem um uso: caverna, ruína ou zona de pesquisa.";
        if (_casas.ContainsKey(u.Posicao)) return "Já existe uma obra aqui.";
        if (Mapa.Reinos.Select(r => r.Capital).Concat(_cidades.Keys).Any(h => h.DistanciaAte(u.Posicao) < Custos.DistanciaEntreCidades))
            return $"Muito perto de outra cidade (mínimo de {Custos.DistanciaEntreCidades} hexágonos entre elas).";
        return null;
    }

    /// <summary>O colono começa a montar a cidade. Ao terminar, ela existe, o território cresce em volta e ele sai do jogo.</summary>
    public bool FundarCidade(Unidade u)
    {
        if (PorQueNaoFunda(u) is not null) return false;
        _cidades[u.Posicao] = Custos.TurnosParaFundar;
        u.Tarefa = new Tarefa(TipoDeTarefa.FundarCidade, u.Posicao, Custos.TurnosParaFundar);
        u.MovimentoRestante = 0;
        return true;
    }

    private void TerminarCidade(Unidade u, Hexagono onde)
    {
        _cidades[onde] = 0;
        _unidades.Remove(u);
        _territorio.Add(onde);
        foreach (var v in onde.Vizinhos())
            if (Mapa.Em(v) is { } viz && viz.Terreno.EhTerra() && (viz.Dono is null or 0)) _territorio.Add(v);
        _eventos.Add("O colono fundou uma cidade! O território do reino cresceu em volta dela (+1 ouro e +1 comida por turno).");
    }

    // ---------------- Construtor: obras ----------------

    /// <summary>Obra no hexágono: nula = sem obra; 0 = pronta; mais que 0 = turnos de obra que faltam.</summary>
    public int? CasaEm(Hexagono h) => _casas.TryGetValue(h, out var t) ? t : null;

    /// <summary>Que tipo de obra existe no hexágono (nula = nenhuma).</summary>
    public TipoDeObra? ObraEm(Hexagono h) => _tipoDaObra.TryGetValue(h, out var o) ? o : null;

    public IReadOnlyDictionary<Hexagono, int> Casas => _casas;

    public string? PorQueNaoConstroi(Unidade u, TipoDeObra obra = TipoDeObra.Casa)
    {
        if (u.Tipo != TipoDeUnidade.Construtor) return "Só o construtor faz obras.";
        if (u.Ocupada) return "O construtor já está trabalhando.";
        if (_zonas.Contains(u.Posicao)) return "Não dá para construir na zona de pesquisa.";
        if (!_territorio.Contains(u.Posicao)) return "Obras só dentro do reino.";
        if (u.Posicao == Capital || _cidades.ContainsKey(u.Posicao)) return "Aqui já é uma cidade.";
        if (!obra.Aceita(Mapa.Em(u.Posicao)!.Terreno)) return $"{obra.Nome()} só em {obra.OndeFica()}.";
        if (_casas.ContainsKey(u.Posicao)) return "Já existe uma obra aqui.";
        if (_locais.ContainsKey(u.Posicao)) return "Não dá para construir em cima de uma ruína.";
        var custo = obra.Custo();
        if (!Tesouro.Saldo.PodePagar(custo)) return $"Faltam {custo.Ouro - Tesouro.Saldo.Ouro} de ouro.";
        return null;
    }

    public bool Construir(Unidade u, TipoDeObra obra)
    {
        if (PorQueNaoConstroi(u, obra) is not null || !Tesouro.TentarGastar(obra.Custo())) return false;
        _casas[u.Posicao] = obra.Turnos();
        _tipoDaObra[u.Posicao] = obra;
        u.Tarefa = new Tarefa(TipoDeTarefa.ConstruirCasa, u.Posicao, obra.Turnos());
        u.MovimentoRestante = 0;
        return true;
    }

    public bool ConstruirCasa(Unidade u) => Construir(u, TipoDeObra.Casa);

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
                if (t.Tipo == TipoDeTarefa.FundarCidade) _cidades[t.Onde] = t.TurnosRestantes - 1;
                continue;
            }
            u.Tarefa = null;
            if (t.Tipo == TipoDeTarefa.ConstruirCasa)
            {
                _casas[t.Onde] = 0;
                u.CasasFeitas++;
                var obra = _tipoDaObra.GetValueOrDefault(t.Onde, TipoDeObra.Casa);
                var renda = obra.Renda();
                var rende = string.Join(" e ", new[] { renda.Ouro > 0 ? $"+{renda.Ouro} ouro" : null, renda.Comida > 0 ? $"+{renda.Comida} comida" : null }.Where(x => x is not null));
                if (u.CasasFeitas >= Custos.CasasPorConstrutor)
                {
                    _unidades.Remove(u);
                    var rotulo = obra == TipoDeObra.Casa ? "casa" : "obra";
                    _eventos.Add($"O construtor terminou a segunda {rotulo} ({obra.Nome().ToLowerInvariant()}: {rende} por turno) e foi morar no reino: ele sai do jogo. Para mais obras, treine outro construtor.");
                }
                else _eventos.Add($"O construtor terminou {(obra == TipoDeObra.Casa ? "uma casa" : "uma obra")} ({obra.Nome().ToLowerInvariant()}, {u.CasasFeitas} de {Custos.CasasPorConstrutor}): {rende} por turno.");
            }
            else if (t.Tipo == TipoDeTarefa.FundarCidade) TerminarCidade(u, t.Onde);
            else if (t.Tipo == TipoDeTarefa.Pesquisar)
            {
                if (_pesquisando is { } d)
                {
                    var antes = Tecnologia;
                    _descobertas.Add(d.Id);
                    _pesquisando = null;
                    var b = d.Bonus.Texto();
                    _eventos.Add($"Descoberta: {d.Nome} ({d.Ramo.NomeDoRamo()}){(b.Length > 0 ? ": " + b : "")}.");
                    if (Tecnologia > antes) _eventos.Add($"O reino agora conhece a {Tecnologia.Nome()}. Novos guerreiros: {TropaAtual.Nome}.");
                    else if (Tecnologia.Proxima() is { } prox && DescobertasDaEra(Tecnologia) >= Custos.PesquisasPorEra && prox > EraDaPartida)
                        _eventos.Add($"Você já pode chegar à {prox.Nome()}, mas o mundo ainda não chegou lá.");
                }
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
                if (nova.Tropa is not null) { nova.VidaExtra = Bonus.VidaDaTropa; nova.Vida = nova.VidaMaxima; }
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
        if (!Tesouro.Saldo.PodePagar(CustoDeEvoluir(proximo)))
            return $"Faltam {CustoDeEvoluir(proximo).Ouro - Tesouro.Saldo.Ouro} de ouro.";
        return null;
    }

    /// <summary>Paga e começa a obra do próximo nível. Devolve falso se não der.</summary>
    public bool Evoluir()
    {
        if (PorQueNaoEvolui() is not null) return false;
        var proximo = Nivel.Proximo()!.Value;
        if (!Tesouro.TentarGastar(CustoDeEvoluir(proximo))) return false;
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
        new Recursos(Ouro: Bonus.Ouro, Comida: Bonus.Comida)
        + _territorio.Select(h => Mapa.Em(h)!.Terreno).Aggregate(Nivel.Renda(), (soma, t) => soma + Rende(t))
        + _casas.Where(c => c.Value == 0 && _territorio.Contains(c.Key))
                .Aggregate(Recursos.Nenhum, (soma, c) => soma + _tipoDaObra.GetValueOrDefault(c.Key, TipoDeObra.Casa).Renda())
        + _cidades.Where(c => c.Value == 0)
                .Aggregate(Recursos.Nenhum, (soma, _) => soma + Custos.RendaDaCidade);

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
                || Capital.DistanciaAte(c.Posicao) <= Nivel.Visao() + Bonus.Visao
                || _unidades.Any(u => u.Dono == 0 && u.Posicao.DistanciaAte(c.Posicao) <= u.Visao + Bonus.Visao))
                _visiveis.Add(c.Posicao);
        _explorados.UnionWith(_visiveis);
    }
}
