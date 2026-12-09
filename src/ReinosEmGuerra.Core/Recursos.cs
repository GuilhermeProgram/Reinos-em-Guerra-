namespace ReinosEmGuerra.Core;

/// <summary>
/// Quantidade de ouro e comida. É um "record struct": imutável e comparado pelo valor,
/// então (10 ouro, 5 comida) é sempre igual a outro (10 ouro, 5 comida).
/// </summary>
public readonly record struct Recursos(int Ouro, int Comida)
{
    public static Recursos Nenhum => new(0, 0);

    public static Recursos operator +(Recursos a, Recursos b) => new(a.Ouro + b.Ouro, a.Comida + b.Comida);
    public static Recursos operator -(Recursos a, Recursos b) => new(a.Ouro - b.Ouro, a.Comida - b.Comida);

    /// <summary>Aplica um desconto percentual (ex.: 0.2 = 20% mais barato), arredondando para cima.</summary>
    public Recursos ComDesconto(double percentual) => new(
        (int)Math.Ceiling(Ouro * (1 - percentual)),
        (int)Math.Ceiling(Comida * (1 - percentual)));

    /// <summary>True se este estoque consegue pagar o <paramref name="custo"/>.</summary>
    public bool PodePagar(Recursos custo) => Ouro >= custo.Ouro && Comida >= custo.Comida;

    public override string ToString() => $"{Ouro} ouro, {Comida} comida";
}

/// <summary>O tesouro do reino: guarda os recursos e só permite gastar o que existe.</summary>
public sealed class Tesouro
{
    public Tesouro(Recursos inicial) => Saldo = inicial;

    public Recursos Saldo { get; private set; }

    public void Receber(Recursos valor)
    {
        if (valor.Ouro < 0 || valor.Comida < 0)
            throw new ArgumentException("Não é possível receber valor negativo.", nameof(valor));
        Saldo += valor;
    }

    /// <summary>Tenta pagar. Retorna false (e não gasta nada) se faltar recurso.</summary>
    public bool TentarGastar(Recursos custo)
    {
        if (!Saldo.PodePagar(custo)) return false;
        Saldo -= custo;
        return true;
    }
}
