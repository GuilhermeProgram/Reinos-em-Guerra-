namespace ReinosEmGuerra.Core.Mapa;

/// <summary>
/// Posição de um hexágono em coordenadas "axiais" (Q, R).
/// É o jeito mais simples de fazer contas com hexágonos: vizinhos e distância viram somas.
/// Guia de referência: https://www.redblobgames.com/grids/hexagons/
/// </summary>
public readonly record struct Hexagono(int Q, int R)
{
    // As 6 direções de um hexágono "de ponta para cima"
    private static readonly Hexagono[] Direcoes =
        [new(1, 0), new(1, -1), new(0, -1), new(-1, 0), new(-1, 1), new(0, 1)];

    /// <summary>Terceira coordenada implícita: Q + R + S = 0.</summary>
    public int S => -Q - R;

    public IEnumerable<Hexagono> Vizinhos()
    {
        var (q, r) = (Q, R); // struct: copia para usar dentro do lambda
        return Direcoes.Select(d => new Hexagono(q + d.Q, r + d.R));
    }

    /// <summary>Quantos passos de hexágono em hexágono separam os dois.</summary>
    public int DistanciaAte(Hexagono outro) =>
        (Math.Abs(Q - outro.Q) + Math.Abs(R - outro.R) + Math.Abs(S - outro.S)) / 2;

    /// <summary>Converte coluna/linha de uma grade retangular (linhas ímpares deslocadas) para axial.</summary>
    public static Hexagono DeColunaLinha(int coluna, int linha) => new(coluna - (linha - (linha & 1)) / 2, linha);

    public int Coluna => Q + (R - (R & 1)) / 2;
    public int Linha => R;
}
