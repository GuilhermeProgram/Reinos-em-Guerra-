import { receitaDaCelula, casasDasCapitais, sorteio } from "./receitas.js";

// Mapa de estratégia em 2D, visto de cima e um pouco inclinado.
// A arte são "fotos" das próprias peças 3D (tools/sprites/fotografar.py), então o 2D tem a mesma cara do 3D.
// É o modo padrão porque é muito leve: usa o canvas 2D comum (sem placa de vídeo)
// e só redesenha quando algo muda (arrastar, zoom, tropa andando, novo turno).
// Tem as mesmas funções do mapa3d.js, então o C# troca um pelo outro sem mudar nada.

const RAIO = 1.1547, LARG = 2, PASSO_Z = 1.732;  // mesmas medidas do mapa 3D

const NEVOA = "#1b1813", MAR = "#4681ad"; // MAR = cor da peça de água nas fotos; NEVOA = cor de fundo do "mapa ainda em branco"
// A câmera das fotos é inclinada: o chão aparece "achatado" na vertical por este fator (cos da inclinação).
let ACHATA = 1;
let folha = null, medidas = null, pecas = null, costa = null;   // folha de imagens das peças e tabela das praias
const CORES = {
    Agua: "#2c6aa3", Campo: "#a9c25c", Floresta: "#5c9444", Colina: "#c2ab68", Montanha: "#8d8f93",
};

let canvas, ctx, dotnet, mapa, porPos = new Map();
let modo = "fundo", pedido = 0, medidor = null, vivo = false, pausado = false;
let cam = { x: 0, y: 0, zoom: 26 };          // zoom = pixels por unidade do mundo
let alcance = [], selecionada = null;
const tropas = new Map();                     // id -> { x, y, caminho, inicio }
let terrenoPronto = null;                     // camada do terreno já desenhada (só refaz quando o mapa muda)

// ---------------- Papel de mapa (o que ainda não foi descoberto) ----------------
// Como nos jogos de estratégia de mesa: o mundo desconhecido é um mapa antigo, escuro, com a grade dos hexágonos
// desenhada a tinta. O que o reino descobre "rasga" o papel e aparece colorido, com a borda desfeita e um traço de pena.

const PAPEL_UNIDADES = 14;           // quanto do mundo (em unidades) cada ladrilho do papel cobre
let papel = null, grade = null;

function criarPapel() {
    const N = 512, c = document.createElement("canvas"); c.width = c.height = N;
    const g = c.getContext("2d");
    const img = g.createImageData(N, N);
    let a = 12345;
    const rnd = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    for (let i = 0; i < N * N; i++) {
        const v = (rnd() - 0.5) * 10;
        img.data[i * 4] = 38 + v; img.data[i * 4 + 1] = 33 + v; img.data[i * 4 + 2] = 26 + v * 0.8; img.data[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    // manchas grandes (umidade, tempo) e fibras do papel; repetem do outro lado da borda para não ter emenda
    const volta = (x, y, f) => { for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) f(x + dx, y + dy); };
    for (let i = 0; i < 70; i++) {
        const x = rnd() * N, y = rnd() * N, r = 30 + rnd() * 90, claro = rnd() < 0.45;
        volta(x, y, (px, py) => {
            const gr = g.createRadialGradient(px, py, 0, px, py, r);
            gr.addColorStop(0, claro ? "rgba(120,104,78,0.10)" : "rgba(8,6,4,0.16)"); gr.addColorStop(1, "rgba(0,0,0,0)");
            g.fillStyle = gr; g.fillRect(px - r, py - r, r * 2, r * 2);
        });
    }
    g.lineCap = "round";
    for (let i = 0; i < 520; i++) {
        const x = rnd() * N, y = rnd() * N, l = 5 + rnd() * 14, an = rnd() * Math.PI;
        g.strokeStyle = rnd() < 0.5 ? "rgba(150,128,96,0.07)" : "rgba(5,4,2,0.12)"; g.lineWidth = 0.7;
        volta(x, y, (px, py) => { g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(an) * l, py + Math.sin(an) * l); g.stroke(); });
    }
    return c;
}

/** Ladrilho da grade: dois hexágonos desenhados a tinta fina, no tamanho exato da repetição do mapa. */
function criarGrade() {
    const W = 128, Ht = Math.round(W * Math.sqrt(3) * ACHATA), c = document.createElement("canvas");
    c.width = W; c.height = Ht;
    const g = c.getContext("2d"), px = W / LARG;                  // pixels por unidade do mundo (horizontal)
    const py = Ht / (2 * PASSO_Z * ACHATA);                        // e na vertical
    g.strokeStyle = "rgba(150,124,86,0.13)"; g.lineWidth = 1.1; g.lineJoin = "round";
    for (const [cx, cy] of [[0, 0], [1, PASSO_Z * ACHATA]]) for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
        g.beginPath();
        for (let i = 0; i < 6; i++) {
            const an = Math.PI / 180 * (60 * i - 90);
            const x = (cx + dx * LARG + RAIO * Math.cos(an)) * px, y = (cy + dy * 2 * PASSO_Z * ACHATA + RAIO * Math.sin(an) * ACHATA) * py;
            i ? g.lineTo(x, y) : g.moveTo(x, y);
        }
        g.closePath(); g.stroke();
    }
    return c;
}

/** Pinta o papel do mapa em toda a tela (o contexto já está com a câmera aplicada). */
function pintarPapel(x0, y0, x1, y1) {
    papel ??= ctx.createPattern(criarPapel(), "repeat");
    grade ??= ctx.createPattern(criarGrade(), "repeat");
    papel.setTransform(new DOMMatrix().scale(PAPEL_UNIDADES / 512));
    ctx.fillStyle = papel; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    grade.setTransform(new DOMMatrix().scale(LARG / 128, 2 * PASSO_Z * ACHATA / Math.round(128 * Math.sqrt(3) * ACHATA)));
    ctx.fillStyle = grade; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    // escurece as bordas da tela (um vinhetado de mesa à luz de vela)
}

function avisar(evento, valor) { dotnet?.invokeMethodAsync("EventoMapa", evento, valor ?? ""); }

function mundo(q, r) { return { x: LARG * (q + r / 2), y: PASSO_Z * r * ACHATA }; }

function hexDoPonto(x, y) {
    const r = y / (PASSO_Z * ACHATA), q = x / LARG - r / 2, s = -q - r;
    let rq = Math.round(q), rr = Math.round(r), rs = Math.round(s);
    const dq = Math.abs(rq - q), dr = Math.abs(rr - r), ds = Math.abs(rs - s);
    if (dq > dr && dq > ds) rq = -rr - rs; else if (dr > ds) rr = -rq - rs;
    return { q: rq, r: rr };
}

function telaParaMundo(px, py) {
    return { x: (px - canvas.clientWidth / 2) / cam.zoom + cam.x, y: (py - canvas.clientHeight / 2) / cam.zoom + cam.y };
}

export async function iniciar(canvasId, dotnetRef, dados) {
    canvas = document.getElementById(canvasId);
    dotnet = dotnetRef;
    ctx = canvas.getContext("2d");
    vivo = true; pausado = false;
    await carregarFolha();
    // ajuda a depurar pelo console: posição na tela de um hexágono
    globalThis.__mapa2d = { naTela: (q, r) => { const p = mundo(q, r); return { x: (p.x - cam.x) * cam.zoom + canvas.clientWidth / 2, y: (p.y - cam.y) * cam.zoom + canvas.clientHeight / 2 }; }, tropas, mapa: () => mapa, refazer: () => { terrenoPronto = null; pedirDesenho(); } };
    redimensionar();
    addEventListener("resize", redimensionar);
    configurarEntrada();
    desenhar(dados);
    definirModo(modo);
    avisar("carregado2d");
    return true;
}

/** Baixa a folha de imagens das peças (uma vez). Se falhar, o mapa usa o desenho simples. */
async function carregarFolha() {
    if (folha) return;
    try {
        const base = document.baseURI.replace(/[^/]*$/, "");
        const [json, img] = await Promise.all([
            fetch(base + "img/mapa-pecas.json").then(r => r.json()),
            new Promise((ok, falha) => { const i = new Image(); i.onload = () => ok(i); i.onerror = falha; i.src = base + "img/mapa-pecas.webp"; }),
        ]);
        medidas = json.medidas; pecas = json.pecas; costa = json.costa; folha = img;
        ACHATA = Math.cos(medidas.inclinacao);
    } catch (e) { console.warn("mapa 2D sem a folha de peças:", e); }
}

/** Desenha uma peça com o centro do hexágono em (x, y); "tamanho" em unidades por pixel da foto. */
function peca(nome, x, y, tamanho = 1) {
    const pos = pecas?.[nome];
    if (!pos) return false;
    const k = tamanho / medidas.k;
    ctx.drawImage(folha, pos[0], pos[1], medidas.largura, medidas.altura,
        x - medidas.largura / 2 * k, y - medidas.ancoraY * k, medidas.largura * k, medidas.altura * k);
    return true;
}

function redimensionar() {
    if (!canvas) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = canvas.clientWidth * dpr;
    canvas.height = canvas.clientHeight * dpr;
    pedirDesenho();
}

// ---------------- Dados ----------------

function desenhar(dados) {
    mapa = dados;
    porPos = new Map(dados.celulas.map(c => [c.q + "," + c.r, c]));
    terrenoPronto = null;
    // tropas novas aparecem; as que sumiram saem
    const ids = new Set((dados.unidades ?? []).map(u => u.id));
    for (const id of [...tropas.keys()]) if (!ids.has(id)) tropas.delete(id);
    for (const u of dados.unidades ?? []) {
        const t = tropas.get(u.id);
        const p = mundo(u.q, u.r);
        if (!t) { tropas.set(u.id, { x: p.x, y: p.y, dono: u.dono, tipo: u.visual, ocupada: u.ocupada }); continue; }
        t.ocupada = u.ocupada; t.tipo = u.visual;
        if (!t.caminho) { t.x = p.x; t.y = p.y; }
    }
    if (dados.centralizar && dados.reinos.length) {
        const c = mundo(dados.reinos[0].capitalQ, dados.reinos[0].capitalR);
        cam.x = c.x; cam.y = c.y;
        cam.zoom = Math.min(canvas.clientWidth, canvas.clientHeight) / 18;
    }
    pedirDesenho();
}

export function redesenhar(dados) { desenhar(dados); if (modo === "fundo") enquadrarFundo(); }

export function definirModo(novo) {
    modo = novo;
    if (modo === "fundo") enquadrarFundo();
    pedirDesenho();
}

function enquadrarFundo() {
    if (!mapa) return;
    const xs = mapa.celulas.map(c => mundo(c.q, c.r).x), ys = mapa.celulas.map(c => mundo(c.q, c.r).y);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    cam.x = (minX + maxX) / 2; cam.y = (minY + maxY) / 2;
    cam.zoom = Math.max(canvas.clientWidth / (maxX - minX + 4), canvas.clientHeight / (maxY - minY + 4)) * 1.15;
    fundoInicio = performance.now();
}

// ---------------- Desenho ----------------

function pedirDesenho() { if (!pedido && vivo && !pausado) pedido = requestAnimationFrame(quadro); }

let fundoInicio = 0, contagem = 0;

function quadro(agora) {
    pedido = 0;
    let continuar = false;

    // tropas andando
    for (const t of tropas.values()) if (t.caminho) { avancarTropa(t, agora); continuar = true; }

    // no menu, o mapa desliza devagar (desenha poucas vezes por segundo)
    if (modo === "fundo") {
        const tempo = (agora - fundoInicio) / 1000;
        cam.x += Math.sin(tempo * 0.05) * 0.004;
        cam.y += Math.cos(tempo * 0.04) * 0.003;
        setTimeout(pedirDesenho, 60);
    }

    pintar();
    medir();
    if (continuar) pedirDesenho();
}

// conta os desenhos do mapa (parado, o 2D não desenha nada: 0 é o normal)
function medir() { contagem++; }

/** O contador mede a fluidez real do navegador (quadros/s) e quantas vezes o mapa foi desenhado. */
let lacoMedidor = 0;
function rodarMedidor() {
    let quadros = 0, inicio = performance.now();
    const passo = agora => {
        if (!medidor) return;
        quadros++;
        if (agora - inicio >= 1000) {
            const s = (agora - inicio) / 1000;
            medidor.textContent = `${Math.round(quadros / s)} quadros/s · mapa 2D desenhado ${Math.round(contagem / s)}x/s`;
            quadros = 0; contagem = 0; inicio = agora;
        }
        lacoMedidor = requestAnimationFrame(passo);
    };
    lacoMedidor = requestAnimationFrame(passo);
}

function caminhoHex(x, y, raio) {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
        const a = Math.PI / 180 * (60 * i - 90); // ponta para cima, igual às peças 3D
        const px = x + raio * Math.cos(a), py = y + raio * Math.sin(a) * ACHATA;
        i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath();
}

/** O terreno (a parte pesada) é desenhado uma vez numa imagem e só reaproveitado ao arrastar. */
function prepararTerreno() {
    const xs = mapa.celulas.map(c => mundo(c.q, c.r).x), ys = mapa.celulas.map(c => mundo(c.q, c.r).y);
    const minX = Math.min(...xs) - 2.5, minY = Math.min(...ys) - 3.5; // espaço em cima para torres e montanhas
    const escala = 48; // pixels por unidade na imagem guardada
    const img = document.createElement("canvas");
    img.width = (Math.max(...xs) - minX + 2.5) * escala;
    img.height = (Math.max(...ys) - minY + 2.5) * escala;
    const c2 = img.getContext("2d");
    const salvo = ctx; ctx = c2;
    ctx.translate(-minX * escala, -minY * escala);
    ctx.scale(escala, escala);
    ctx.lineJoin = "round";
    casasEmVolta = casasDasCapitais(mapa, porPos);
    const nevoa = modo === "jogo";
    const conhecida = cel => !nevoa || (cel.vis ?? 2) > 0;

    // de trás para a frente (linha a linha), para as peças da frente cobrirem as de trás
    const ordem = [...mapa.celulas].filter(conhecida).sort((a, b) => a.r - b.r || a.q - b.q);
    let camada = null;
    if (nevoa) {
        // a terra descoberta é desenhada à parte e depois "rasgada" nas bordas
        camada = document.createElement("canvas"); camada.width = img.width; camada.height = img.height;
        ctx = camada.getContext("2d");
        ctx.translate(-minX * escala, -minY * escala); ctx.scale(escala, escala); ctx.lineJoin = "round";
    }
    for (const cel of ordem) folha ? pintarPeca(cel) : pintarCelula(cel);
    for (const reino of mapa.reinos) pintarFronteira(reino);

    if (nevoa) {
        const feitoComBorda = bordaDesfeita(camada, ordem, escala, minX, minY);
        ctx = c2;
        // sombra do pedaço de mapa sobre o papel, depois o terreno por cima
        ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = 0.38; ctx.drawImage(feitoComBorda.sombra, 0.1 * escala, 0.2 * escala);
        ctx.globalAlpha = 1; ctx.drawImage(feitoComBorda.terra, 0, 0);
        ctx.restore();
        ctx.translate(0, 0);
        for (const cel of ordem) tracoDePena(cel);
    }
    ctx = salvo;
    terrenoPronto = { img, minX, minY, escala };
}

/**
 * Faz as bordas do que foi descoberto ficarem desfeitas (como papel rasgado e esmaecido) em vez de cortadas em hexágono.
 * Devolve a terra com a borda macia e uma silhueta preta macia (para a sombra). Sem suporte a filter no canvas, só corta reto.
 */
function bordaDesfeita(camada, celulas, escala, minX, minY) {
    const terra = document.createElement("canvas"); terra.width = camada.width; terra.height = camada.height;
    const sombra = document.createElement("canvas"); sombra.width = camada.width; sombra.height = camada.height;
    const tc = terra.getContext("2d"), sc = sombra.getContext("2d");
    tc.drawImage(camada, 0, 0);
    if (!("filter" in tc)) { sc.drawImage(camada, 0, 0); sc.globalCompositeOperation = "source-in"; sc.fillStyle = "#000"; sc.fillRect(0, 0, sombra.width, sombra.height); return { terra, sombra }; }
    // máscara: os hexágonos descobertos (um pouco maiores), borrados
    const mascara = document.createElement("canvas"); mascara.width = camada.width; mascara.height = camada.height;
    const mc = mascara.getContext("2d");
    mc.translate(-minX * escala, -minY * escala); mc.scale(escala, escala);
    mc.fillStyle = "#fff";
    for (const cel of celulas) { const { x, y } = mundo(cel.q, cel.r); caminhoHexEm(mc, x, y, RAIO * 1.03); mc.fill(); }
    mc.setTransform(1, 0, 0, 1, 0, 0);
    const suave = document.createElement("canvas"); suave.width = camada.width; suave.height = camada.height;
    const uc = suave.getContext("2d");
    uc.filter = `blur(${0.2 * escala}px)`; uc.drawImage(mascara, 0, 0); uc.filter = "none";
    tc.globalCompositeOperation = "destination-in"; tc.drawImage(suave, 0, 0); tc.globalCompositeOperation = "source-over";
    // sombra: a mesma silhueta, preta e mais borrada
    sc.filter = `blur(${0.22 * escala}px)`; sc.drawImage(mascara, 0, 0); sc.filter = "none";
    sc.globalCompositeOperation = "source-in"; sc.fillStyle = "#050302"; sc.fillRect(0, 0, sombra.width, sombra.height);
    return { terra, sombra };
}

function caminhoHexEm(g, x, y, raio) {
    g.beginPath();
    for (let i = 0; i < 6; i++) {
        const a = Math.PI / 180 * (60 * i - 90);
        const px = x + raio * Math.cos(a), py = y + raio * Math.sin(a) * ACHATA;
        i ? g.lineTo(px, py) : g.moveTo(px, py);
    }
    g.closePath();
}

/** Traço de pena na divisa com o desconhecido, mais riscos de sombreado para o lado do papel (como mapa desenhado à mão). */
function tracoDePena(cel) {
    const { x, y } = mundo(cel.q, cel.r);
    for (let i = 0; i < 6; i++) {
        const viz = porPos.get((cel.q + DIR[i][0]) + "," + (cel.r + DIR[i][1]));
        if (viz && (viz.vis ?? 2) > 0) continue;
        const a1 = Math.PI / 180 * (60 * LADO[i] - 90), a2 = a1 + Math.PI / 3;
        const nx = Math.cos((a1 + a2) / 2), ny = Math.sin((a1 + a2) / 2);          // para fora do hexágono
        const ponto = (t, k, desvio = 0) => [
            x + (RAIO * k * (Math.cos(a1) * (1 - t) + Math.cos(a2) * t)) + nx * desvio,
            y + (RAIO * k * (Math.sin(a1) * (1 - t) + Math.sin(a2) * t) + ny * desvio) * ACHATA];
        // fio tremido na divisa
        ctx.strokeStyle = "rgba(30,20,10,0.85)"; ctx.lineWidth = 0.045; ctx.lineCap = "round";
        ctx.beginPath();
        for (let n = 0; n <= 6; n++) {
            const j = (sorteio(cel.q * 7 + i * 3 + n, cel.r * 5 + n, 100) - 50) / 100 * 0.07;
            const [px, py] = ponto(n / 6, 1.0, j);
            n ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        }
        ctx.stroke();
        // riscos de sombreado para fora
        ctx.strokeStyle = "rgba(118,92,58,0.5)"; ctx.lineWidth = 0.024;
        for (let n = 1; n < 7; n++) {
            const t = n / 7, comp = 0.1 + sorteio(cel.q + n * 13, cel.r + i * 7, 100) / 100 * 0.16;
            const [bx, by] = ponto(t, 1.04), [ex, ey] = ponto(t, 1.04, comp);
            ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(ex, ey); ctx.stroke();
        }
    }
}

let casasEmVolta = new Map();

/** Uma célula com a foto da peça 3D. */
function pintarPeca(cel) {
    const { x, y } = mundo(cel.q, cel.r);
    const vis = cel.vis ?? 2;
    if (vis === 0) return;                                  // o desconhecido é o papel do mapa, desenhado por baixo
    const capital = mapa.reinos.find(r => r.capitalQ === cel.q && r.capitalR === cel.r);
    const nome = receitaDaCelula(cel, mapa, porPos, casasEmVolta, costa);
    if (vis === 1) pecaApagada(nome, x, y); else peca(nome, x, y);
    if (capital?.obra) peca("andaime", x, y);
    if (cel.dono >= 0 && cel.terreno !== "Agua") {
        const reino = mapa.reinos.find(r => r.id === cel.dono);
        caminhoHex(x, y, RAIO * 0.98); ctx.fillStyle = (reino?.cor ?? "#fff") + (vis === 1 ? "10" : "1c"); ctx.fill();
    }
}

/** Terra já vista, mas fora do alcance da vista agora: sem cor viva e mais escura, como nos mapas de estratégia (lembrança do que se viu). */
let tmpApagada = null;
function pecaApagada(nome, x, y) {
    const pos = pecas?.[nome];
    if (!pos) return;
    tmpApagada ??= document.createElement("canvas");
    const w = medidas.largura, h = medidas.altura;
    if (tmpApagada.width !== w) { tmpApagada.width = w; tmpApagada.height = h; }
    const g = tmpApagada.getContext("2d");
    g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, w, h);
    g.drawImage(folha, pos[0], pos[1], w, h, 0, 0, w, h);
    g.globalCompositeOperation = "saturation"; g.fillStyle = "rgba(128,128,128,0.8)"; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = "multiply"; g.fillStyle = "rgba(212,200,180,0.6)"; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = "destination-in"; g.drawImage(folha, pos[0], pos[1], w, h, 0, 0, w, h);
    const k = 1 / medidas.k;
    ctx.drawImage(tmpApagada, x - w / 2 * k, y - medidas.ancoraY * k, w * k, h * k);
}

function pintarCelula(cel) {
    const { x, y } = mundo(cel.q, cel.r);
    const vis = cel.vis ?? 2;
    caminhoHex(x, y, RAIO * 0.985);
    if (vis === 0) return;                                  // o papel do mapa aparece por baixo
    ctx.fillStyle = CORES[cel.terreno] ?? "#777"; ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.18)"; ctx.lineWidth = 0.05; ctx.stroke();

    const capital = mapa.reinos.find(r => r.capitalQ === cel.q && r.capitalR === cel.r);
    if (capital) desenharCapital(x, y, capital);
    else switch (cel.terreno) {
        case "Floresta": desenharArvores(x, y, cel.q * 7 + cel.r); break;
        case "Colina": desenharColina(x, y); break;
        case "Montanha": desenharMontanha(x, y); break;
        case "Agua": desenharOndas(x, y); break;
    }

    if (cel.dono >= 0) {
        const reino = mapa.reinos.find(r => r.id === cel.dono);
        caminhoHex(x, y, RAIO * 0.985);
        ctx.fillStyle = (reino?.cor ?? "#fff") + "30"; ctx.fill();
    }
    if (vis === 1) { caminhoHex(x, y, RAIO); ctx.fillStyle = "rgba(10,12,18,0.45)"; ctx.fill(); }
}

function desenharArvores(x, y, semente) {
    const pos = [[-0.42, 0.2], [0.38, 0.25], [0, -0.25], [-0.1, 0.5], [0.45, -0.3]];
    for (let i = 0; i < 4; i++) {
        const [dx, dy] = pos[(((i + semente) % pos.length) + pos.length) % pos.length]; // semente pode ser negativa
        ctx.fillStyle = i % 2 ? "#2f6b2a" : "#3a7d31";
        ctx.beginPath();
        ctx.moveTo(x + dx, y + dy - 0.38); ctx.lineTo(x + dx + 0.22, y + dy + 0.1); ctx.lineTo(x + dx - 0.22, y + dy + 0.1);
        ctx.closePath(); ctx.fill();
    }
}

function desenharColina(x, y) {
    ctx.strokeStyle = "#8b7443"; ctx.lineWidth = 0.09; ctx.lineCap = "round";
    for (const [dx, dy, r] of [[-0.3, 0.15, 0.32], [0.3, -0.05, 0.38]]) {
        ctx.beginPath(); ctx.arc(x + dx, y + dy + r, r, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    }
}

function desenharMontanha(x, y) {
    ctx.fillStyle = "#6c6e73";
    ctx.beginPath(); ctx.moveTo(x - 0.7, y + 0.45); ctx.lineTo(x - 0.1, y - 0.55); ctx.lineTo(x + 0.55, y + 0.45); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#eef1f4";
    ctx.beginPath(); ctx.moveTo(x - 0.27, y - 0.27); ctx.lineTo(x - 0.1, y - 0.55); ctx.lineTo(x + 0.08, y - 0.27); ctx.closePath(); ctx.fill();
}

function desenharOndas(x, y) {
    ctx.strokeStyle = "rgba(255,255,255,0.18)"; ctx.lineWidth = 0.05;
    ctx.beginPath(); ctx.moveTo(x - 0.35, y); ctx.quadraticCurveTo(x - 0.17, y - 0.12, x, y); ctx.quadraticCurveTo(x + 0.17, y + 0.12, x + 0.35, y); ctx.stroke();
}

/** A capital muda de desenho a cada nível; em obra, ganha um andaime. */
function desenharCapital(x, y, reino) {
    const cor = reino.cor, nivel = reino.nivel ?? 4;
    ctx.save(); ctx.translate(x, y); ctx.scale(1.3, 1.3); ctx.translate(-x, -y); // ícones um pouco maiores que o terreno
    if (nivel === 1) {          // aldeia: tendas em volta da fogueira
        for (const [dx, dy] of [[-0.42, 0.12], [0.42, 0.18], [0, -0.4]]) desenharTenda(x + dx, y + dy, cor);
        ctx.fillStyle = "#e8822e"; ctx.beginPath(); ctx.arc(x, y + 0.12, 0.09, 0, Math.PI * 2); ctx.fill();
    } else if (nivel === 2) {   // vila: casas e poço
        desenharCasa(x - 0.4, y + 0.2, cor); desenharCasa(x + 0.42, y + 0.24, cor);
        ctx.fillStyle = "#7d7f86"; ctx.beginPath(); ctx.arc(x, y - 0.38, 0.17, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#2c6aa3"; ctx.beginPath(); ctx.arc(x, y - 0.38, 0.09, 0, Math.PI * 2); ctx.fill();
    } else if (nivel === 3) {   // cidade: igreja, torre e casas
        desenharCasa(x - 0.42, y + 0.38, cor); desenharCasa(x + 0.05, y + 0.42, cor);
        ctx.fillStyle = "#e9e1cf"; ctx.fillRect(x - 0.55, y - 0.35, 0.42, 0.42);       // igreja
        ctx.fillStyle = cor; ctx.beginPath(); ctx.moveTo(x - 0.6, y - 0.35); ctx.lineTo(x - 0.34, y - 0.75); ctx.lineTo(x - 0.08, y - 0.35); ctx.fill();
        ctx.fillStyle = "#6f7178"; ctx.fillRect(x + 0.25, y - 0.6, 0.3, 0.75);       // torre
        ctx.fillStyle = cor; ctx.fillRect(x + 0.22, y - 0.68, 0.36, 0.12);
    } else desenharCastelo(x, y, cor);
    if (reino.obra) {           // andaime: obra em andamento
        ctx.strokeStyle = "#c49a5a"; ctx.lineWidth = 0.05; ctx.lineCap = "round";
        ctx.strokeRect(x - 0.22, y - 0.2, 0.44, 0.44);
        ctx.beginPath(); ctx.moveTo(x - 0.22, y - 0.2); ctx.lineTo(x + 0.22, y + 0.24); ctx.moveTo(x + 0.22, y - 0.2); ctx.lineTo(x - 0.22, y + 0.24); ctx.stroke();
    }
    ctx.restore();
}

function desenharTenda(x, y, cor) {
    ctx.fillStyle = "#d9c9a3";
    ctx.beginPath(); ctx.moveTo(x - 0.24, y + 0.16); ctx.lineTo(x, y - 0.24); ctx.lineTo(x + 0.24, y + 0.16); ctx.closePath(); ctx.fill();
    ctx.fillStyle = cor; ctx.beginPath(); ctx.moveTo(x - 0.05, y + 0.16); ctx.lineTo(x, y - 0.02); ctx.lineTo(x + 0.05, y + 0.16); ctx.fill();
}

function desenharCasa(x, y, cor) {
    ctx.fillStyle = "#e3d6b8"; ctx.fillRect(x - 0.2, y - 0.08, 0.4, 0.28);
    ctx.fillStyle = cor; ctx.beginPath(); ctx.moveTo(x - 0.26, y - 0.06); ctx.lineTo(x, y - 0.3); ctx.lineTo(x + 0.26, y - 0.06); ctx.fill();
}

function desenharCastelo(x, y, cor) {
    ctx.fillStyle = "#5d5f66";
    ctx.fillRect(x - 0.5, y - 0.2, 1.0, 0.6);
    for (const dx of [-0.5, -0.1, 0.3]) ctx.fillRect(x + dx, y - 0.45, 0.2, 0.3);
    ctx.fillStyle = cor;
    ctx.beginPath(); ctx.moveTo(x - 0.05, y - 0.45); ctx.lineTo(x - 0.05, y - 0.85); ctx.lineTo(x + 0.3, y - 0.72); ctx.lineTo(x - 0.05, y - 0.6); ctx.fill();
    ctx.fillStyle = "#2b2c30"; ctx.fillRect(x - 0.12, y + 0.08, 0.24, 0.32);
}

function pintarFronteira(reino) {
    ctx.strokeStyle = reino.cor; ctx.lineWidth = 0.13; ctx.setLineDash([0.32, 0.18]); ctx.lineCap = "butt";
    for (const cel of mapa.celulas) {
        if (cel.dono !== reino.id || (cel.vis ?? 2) === 0) continue;
        const { x, y } = mundo(cel.q, cel.r);
        for (let i = 0; i < 6; i++) {
            const viz = porPos.get((cel.q + DIR[i][0]) + "," + (cel.r + DIR[i][1]));
            if (viz && viz.dono === reino.id && (viz.vis ?? 2) !== 0) continue;
            // lado do hexágono virado para esse vizinho
            const a1 = Math.PI / 180 * (60 * LADO[i] - 90), a2 = a1 + Math.PI / 3, k = RAIO * 0.88;
            ctx.beginPath(); ctx.moveTo(x + k * Math.cos(a1), y + k * Math.sin(a1) * ACHATA); ctx.lineTo(x + k * Math.cos(a2), y + k * Math.sin(a2) * ACHATA); ctx.stroke();
        }
    }
    ctx.setLineDash([]);
}

// direções axiais e o lado (canto inicial) correspondente na tela
const DIR = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
const LADO = [1, 0, 5, 4, 3, 2];

function pintar() {
    const w = canvas.width, h = canvas.height, dpr = canvas.width / canvas.clientWidth;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // fora do mapa: mar no menu, escuridão na partida (que começa toda no escuro)
    ctx.fillStyle = modo === "jogo" ? NEVOA : MAR; ctx.fillRect(0, 0, w, h);
    if (!mapa) return;
    if (!terrenoPronto) prepararTerreno();

    // câmera: centro da tela = cam.x, cam.y
    ctx.setTransform(cam.zoom * dpr, 0, 0, cam.zoom * dpr, w / 2 - cam.x * cam.zoom * dpr, h / 2 - cam.y * cam.zoom * dpr);
    if (modo === "jogo") {
        const a = telaParaMundo(0, 0), b = telaParaMundo(canvas.clientWidth, canvas.clientHeight);
        pintarPapel(a.x - 1, a.y - 1, b.x + 1, b.y + 1);
    }
    const t = terrenoPronto;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(t.img, t.minX, t.minY, t.img.width / t.escala, t.img.height / t.escala);

    // lugares de aventura ainda não explorados ganham um selo dourado; a zona de pesquisa, um selo azul
    if (modo === "jogo") for (const c of mapa.celulas) {
        if ((c.vis ?? 2) <= 0) continue;
        const p = c.local ? mundo(c.q, c.r) : null;
        if (c.local === "caverna" || c.local === "ruina") selo(p.x, p.y - 0.95, "#d9b46a", "?");
        else if (c.local === "pesquisa") selo(p.x, p.y - 0.95, "#7fb2e5", "P");
    }

    // alcance da tropa escolhida
    for (const [q, r] of alcance) {
        const p = mundo(q, r);
        caminhoHex(p.x, p.y, RAIO * 0.82);
        ctx.fillStyle = "rgba(255, 214, 110, 0.16)"; ctx.fill();
        ctx.strokeStyle = "rgba(255, 214, 110, 0.95)"; ctx.lineWidth = 0.06; ctx.stroke();
    }

    // tropas: a foto do pelotão (ou do construtor) em cima de um anel com a cor do reino (dourado quando escolhida)
    if (folha) {
        const ordem = [...tropas].sort((a, b) => a[1].y - b[1].y);
        for (const [id, tr] of ordem) {
            const cor = id === selecionada ? "#ffd66e" : mapa.reinos.find(r => r.id === tr.dono)?.cor ?? "#c0392b";
            ctx.strokeStyle = cor; ctx.lineWidth = id === selecionada ? 0.09 : 0.07;
            ctx.beginPath(); ctx.ellipse(tr.x, tr.y, 0.5, 0.5 * ACHATA, 0, 0, Math.PI * 2); ctx.stroke();
            peca((tr.tipo ?? "Batedor").toLowerCase() + "_" + (tr.dono === 0 ? 0 : 1), tr.x, tr.y);
            if (tr.ocupada) selo(tr.x + 0.42, tr.y - 0.85, "#d9b46a", "…");
        }
        return;
    }
    // sem a folha de peças: ficha redonda com a cor do reino e uma espada
    for (const [id, tr] of tropas) {
        const cor = mapa.reinos.find(r => r.id === tr.dono)?.cor ?? "#c0392b";
        ctx.fillStyle = "rgba(0,0,0,0.35)";
        ctx.beginPath(); ctx.ellipse(tr.x, tr.y + 0.42, 0.42, 0.15, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = cor;
        ctx.beginPath(); ctx.arc(tr.x, tr.y, 0.45, 0, Math.PI * 2); ctx.fill();
        ctx.lineWidth = 0.07; ctx.strokeStyle = id === selecionada ? "#ffd66e" : "#f3ead8"; ctx.stroke();
        // espada
        ctx.strokeStyle = "#f3ead8"; ctx.lineWidth = 0.08; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(tr.x - 0.2, tr.y + 0.2); ctx.lineTo(tr.x + 0.2, tr.y - 0.2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(tr.x - 0.2, tr.y + 0.02); ctx.lineTo(tr.x - 0.02, tr.y + 0.2); ctx.stroke();
        if (id === selecionada) {
            ctx.strokeStyle = "#ffd66e"; ctx.lineWidth = 0.06;
            ctx.beginPath(); ctx.arc(tr.x, tr.y, 0.6, 0, Math.PI * 2); ctx.stroke();
        }
    }
}

/** Selo redondo com um sinal (?, …) para chamar a atenção sem tapar o desenho. */
function selo(x, y, cor, texto) {
    ctx.fillStyle = "rgba(14,12,10,0.85)";
    ctx.beginPath(); ctx.arc(x, y, 0.22, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 0.05; ctx.strokeStyle = cor; ctx.stroke();
    ctx.fillStyle = cor; ctx.font = "bold 0.3px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(texto, x, y + 0.01);
}

// ---------------- Tropas ----------------

export function animarMovimento(id, caminho) {
    const t = tropas.get(id);
    if (!t || !caminho.length) return Promise.resolve();
    alcance = [];
    return new Promise(ok => {
        t.caminho = caminho.map(([q, r]) => mundo(q, r));
        t.de = { x: t.x, y: t.y }; t.passo = 0; t.inicio = performance.now(); t.fim = ok;
        pedirDesenho();
    });
}

function avancarTropa(t, agora) {
    const para = t.caminho[t.passo];
    const k = Math.min(1, (agora - t.inicio) / 320); // 0,32 s por hexágono
    t.x = t.de.x + (para.x - t.de.x) * k;
    t.y = t.de.y + (para.y - t.de.y) * k;
    if (k < 1) return;
    t.passo++; t.de = { ...para }; t.inicio = agora;
    if (t.passo >= t.caminho.length) { t.caminho = null; t.fim(); }
}

export function mostrarAlcance(id, lista) { selecionada = id; alcance = lista; pedirDesenho(); }
export function limparAlcance() { selecionada = null; alcance = []; pedirDesenho(); }

// ---------------- Arrastar, zoom e toque ----------------

let pontos = new Map(), arrastou = false, distanciaPinca = 0, limpezaEntrada = null;

function configurarEntrada() {
    const baixo = e => { pontos.set(e.pointerId, { x: e.clientX, y: e.clientY }); arrastou = false; canvas.setPointerCapture(e.pointerId); };
    const move = e => {
        if (modo !== "jogo" || !pontos.has(e.pointerId)) return;
        const antes = pontos.get(e.pointerId);
        pontos.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pontos.size === 2) {
            const [a, b] = [...pontos.values()];
            const d = Math.hypot(a.x - b.x, a.y - b.y);
            if (distanciaPinca) zoomEm((a.x + b.x) / 2, (a.y + b.y) / 2, d / distanciaPinca);
            distanciaPinca = d; arrastou = true;
            return;
        }
        const dx = e.clientX - antes.x, dy = e.clientY - antes.y;
        if (Math.abs(dx) + Math.abs(dy) > 1) arrastou = true;
        cam.x -= dx / cam.zoom; cam.y -= dy / cam.zoom;
        limitarCamera();
        pedirDesenho();
    };
    const cima = e => {
        const ponto = pontos.get(e.pointerId);
        pontos.delete(e.pointerId);
        if (pontos.size < 2) distanciaPinca = 0;
        if (modo !== "jogo" || arrastou || !ponto) return;
        const r = canvas.getBoundingClientRect();
        const m = telaParaMundo(e.clientX - r.left, e.clientY - r.top);
        const { q, r: rr } = hexDoPonto(m.x, m.y);
        if (porPos.has(q + "," + rr)) avisar("celula", `${q},${rr}`);
    };
    const roda = e => {
        if (modo !== "jogo") return;
        e.preventDefault();
        const r = canvas.getBoundingClientRect();
        zoomEm(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * 0.0015));
    };
    canvas.addEventListener("pointerdown", baixo);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", cima);
    canvas.addEventListener("pointercancel", cima);
    canvas.addEventListener("wheel", roda, { passive: false });
    limpezaEntrada = () => {
        canvas.removeEventListener("pointerdown", baixo); canvas.removeEventListener("pointermove", move);
        canvas.removeEventListener("pointerup", cima); canvas.removeEventListener("pointercancel", cima);
        canvas.removeEventListener("wheel", roda);
    };
}

function zoomEm(px, py, fator) {
    const antes = telaParaMundo(px, py);
    cam.zoom = Math.min(90, Math.max(10, cam.zoom * fator));
    const depois = telaParaMundo(px, py);
    cam.x += antes.x - depois.x; cam.y += antes.y - depois.y;
    limitarCamera();
    pedirDesenho();
}

function limitarCamera() {
    if (!mapa) return;
    const xs = mapa.celulas.map(c => mundo(c.q, c.r).x), ys = mapa.celulas.map(c => mundo(c.q, c.r).y);
    cam.x = Math.min(Math.max(cam.x, Math.min(...xs)), Math.max(...xs));
    cam.y = Math.min(Math.max(cam.y, Math.min(...ys)), Math.max(...ys));
}

// ---------------- Outros ----------------

export function mostrarMedidor(sim) {
    if (sim && !medidor) {
        medidor = document.createElement("div"); medidor.className = "medidor-fps"; medidor.textContent = "medindo…";
        document.body.appendChild(medidor);
        rodarMedidor();
    }
    else if (!sim && medidor) { medidor.remove(); medidor = null; cancelAnimationFrame(lacoMedidor); }
}

/** Ctrl alterna entre 2D e 3D (no celular há um botão na tela). */
let teclaCtrl = null;
export function ouvirCtrl(ref) {
    if (teclaCtrl) removeEventListener("keydown", teclaCtrl);
    teclaCtrl = e => {
        if (e.key !== "Control" || e.repeat || e.target?.closest?.("input, textarea, select")) return;
        ref.invokeMethodAsync("AlternarVisao");
    };
    addEventListener("keydown", teclaCtrl);
}

/** Ponto do mapa no centro da tela, para o 3D abrir olhando para o mesmo lugar. */
export function centroDaVisao() { return [cam.x, cam.y]; }
export function olharPara(x, y) { cam.x = x; cam.y = y; limitarCamera(); pedirDesenho(); }

/** Escondido atrás do 3D, o 2D para de desenhar de vez (nem o deslizar do menu). */
export function pausar(sim) {
    pausado = sim;
    if (sim) { cancelAnimationFrame(pedido); pedido = 0; }
    else { redimensionar(); pedirDesenho(); }
}

export function parar() {
    vivo = false;
    limpezaEntrada?.();
    removeEventListener("resize", redimensionar);
    if (teclaCtrl) removeEventListener("keydown", teclaCtrl);
    teclaCtrl = null;
    mostrarMedidor(false);
    cancelAnimationFrame(pedido); pedido = 0;
    mapa = null; tropas.clear(); terrenoPronto = null;
}
