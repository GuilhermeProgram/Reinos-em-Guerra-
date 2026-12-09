// Brasas subindo pelo fundo do menu. A cor muda conforme a era da faixa:
// passado = brasa vermelha, presente = fagulha da forja, futuro = faísca digital azul.

let canvas, ctx, raf = 0, ativo = false, particulas = [], ultimo = 0;

const reduzirMovimento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function iniciar(id) {
    canvas = document.getElementById(id);
    if (!canvas || reduzirMovimento) return;
    ctx = canvas.getContext("2d");
    redimensionar();
    window.addEventListener("resize", redimensionar);
    ativo = true;
    ultimo = performance.now();
    raf = requestAnimationFrame(quadro);
}

export function parar() {
    ativo = false;
    cancelAnimationFrame(raf);
    window.removeEventListener("resize", redimensionar);
    particulas = [];
    if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
}

function redimensionar() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = innerWidth * dpr;
    canvas.height = innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function era(x, y) {
    // As divisas do fundo são diagonais; aproximamos pelo terço da tela.
    // Deitado: passado à esquerda. Em pé (celular): passado embaixo.
    if (innerHeight > innerWidth) {
        const t = 1 - y / innerHeight;
        return t < 0.32 ? 0 : t < 0.66 ? 1 : 2;
    }
    const t = x / innerWidth;
    return t < 0.36 ? 0 : t < 0.66 ? 1 : 2;
}

function nova() {
    const x = Math.random() * innerWidth;
    const e = era(x, innerHeight);
    return {
        x, y: innerHeight + 10, e,
        vy: -(30 + Math.random() * (e === 2 ? 40 : 70)),
        vx: (Math.random() - 0.5) * 20,
        vida: 0, max: 4 + Math.random() * 5,
        r: e === 2 ? 1.5 + Math.random() * 1.5 : 1 + Math.random() * 2.2,
        fase: Math.random() * Math.PI * 2,
    };
}

function quadro(agora) {
    if (!ativo) return;
    const dt = Math.min((agora - ultimo) / 1000, 0.05);
    ultimo = agora;

    const alvo = Math.round(innerWidth / 14);
    while (particulas.length < alvo && Math.random() < 0.5) particulas.push(nova());

    ctx.clearRect(0, 0, innerWidth, innerHeight);
    ctx.globalCompositeOperation = "lighter";

    for (const p of particulas) {
        p.vida += dt;
        p.fase += dt * 2;
        p.x += (p.vx + Math.sin(p.fase) * 12) * dt;
        p.y += p.vy * dt;
        if (innerHeight > innerWidth) p.e = era(p.x, p.y);
        const t = p.vida / p.max;
        const alfa = Math.max(0, t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85);

        if (p.e === 2) {
            // faísca digital: quadradinho azul que pisca
            ctx.fillStyle = `rgba(95,224,255,${alfa * (0.6 + 0.4 * Math.sin(p.fase * 6))})`;
            ctx.fillRect(p.x, p.y, p.r * 2, p.r * 2);
        } else {
            const cor = p.e === 0 ? "255,90,40" : "255,170,60";
            const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 4);
            g.addColorStop(0, `rgba(255,240,200,${alfa})`);
            g.addColorStop(0.3, `rgba(${cor},${alfa * 0.8})`);
            g.addColorStop(1, `rgba(${cor},0)`);
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r * 4, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    particulas = particulas.filter(p => p.vida < p.max && p.y > -20);
    ctx.globalCompositeOperation = "source-over";
    raf = requestAnimationFrame(quadro);
}
