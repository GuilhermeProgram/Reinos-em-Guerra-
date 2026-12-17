// Terreno 3D contínuo (no lugar das peças hexagonais): uma malha só, com relevo, biomas que se misturam,
// luz e sombra calculadas de antemão, água com profundidade e o "mapa em branco" do que ainda não foi descoberto.
// O C# continua mandando só hexágonos (terreno, dono, visibilidade); aqui eles viram altura e cor.
//
// Como funciona:
//  1. cada ponto da malha pega a média (com peso gaussiano) dos hexágonos em volta: é isso que mistura os biomas;
//  2. a altura vem do terreno (montanha alta, colina média, campo baixo, mar fundo) mais ruído para quebrar a regularidade;
//  3. luz do sol, sombra das montanhas e cavidades são calculadas uma vez e guardadas nos vértices (o terreno não se mexe);
//  4. os shaders só juntam as texturas de chão, a névoa de distância, a borda dos reinos e o papel do desconhecido.

import { clima } from "./receitas.js";

const RAIO = 1.1547, LARG = 2, PASSO_Z = 1.732;
const PASSO = 0.28;                 // distância entre pontos da malha
const SIGMA = 0.9;                  // quão suave é a mistura entre hexágonos vizinhos
const CLASSE = { Agua: 0, Campo: 1, Floresta: 2, Colina: 3, Montanha: 4 };
const BASE = [-0.62, 0.14, 0.17, 0.58, 1.2];       // altura base de cada terreno

/** Direção para o sol (vem da esquerda, um pouco de frente): sombras compridas para a direita e para trás. */
export const PARA_O_SOL = (() => { const v = [-0.55, 0.62, -0.42]; const l = Math.hypot(...v); return v.map(x => x / l); })();

function hash(i, j) { let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function ruido(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, o = 4) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * ruido(x * f, y * f); f *= 2; a *= 0.5; } return s; }
function cristas(x, y, o = 4) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { const n = 1 - Math.abs(ruido(x * f, y * f) * 2 - 1); s += a * n * n; f *= 2.1; a *= 0.5; } return s; }
const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mistura = (a, b, t) => a + (b - a) * t;

function hexDoPonto(x, z) {
    const r = -z / PASSO_Z, q = x / LARG - r / 2, s = -q - r;
    let rq = Math.round(q), rr = Math.round(r), rs = Math.round(s);
    const dq = Math.abs(rq - q), dr = Math.abs(rr - r), ds = Math.abs(rs - s);
    if (dq > dr && dq > ds) rq = -rr - rs; else if (dr > ds) rr = -rq - rs;
    return { q: rq, r: rr };
}
const centro = (q, r) => [LARG * (q + r / 2), -PASSO_Z * r];

/**
 * Monta o terreno. Devolve as malhas e a função altura(x, z) para pôr tropas, árvores e prédios no chão.
 * opcoes.modo: "jogo" (o desconhecido é papel) ou "fundo" (menu: tudo à vista).
 */
export function construirTerreno(BABYLON, scene, mapa, texturas, opcoes) {
    const celulas = new Map();
    const especiais = new Set();
    for (const c of mapa.celulas) {
        const capital = mapa.reinos.some(r => r.capitalQ === c.q && r.capitalR === c.r);
        const especial = capital || c.casa > 0 || c.cidade > 0 || !!c.local || opcoes.especiais?.has(c.q + "," + c.r);
        const k = c.q + "," + c.r;
        celulas.set(k, {
            q: c.q, r: c.r, cx: centro(c.q, c.r)[0], cz: centro(c.q, c.r)[1],
            h: CLASSE[c.terreno] ?? 1,
            cor: especial && c.terreno !== "Agua" ? 3 : (CLASSE[c.terreno] ?? 1),   // chão de terra batida onde há construções
            vis: opcoes.modo === "jogo" ? (c.vis ?? 2) : 2,
            dono: c.terreno === "Agua" ? -1 : c.dono,
            clima: clima(c.q, c.r), esp: especial && c.terreno !== "Agua",
        });
        if (especial && c.terreno !== "Agua") especiais.add(k);
    }

    // limites da malha: o mapa mais uma margem (nela o desconhecido é papel liso)
    let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
    for (const c of celulas.values()) { minX = Math.min(minX, c.cx); maxX = Math.max(maxX, c.cx); minZ = Math.min(minZ, c.cz); maxZ = Math.max(maxZ, c.cz); }
    const margem = 5;
    minX -= margem; maxX += margem; minZ -= margem; maxZ += margem;
    const nx = Math.ceil((maxX - minX) / PASSO), nz = Math.ceil((maxZ - minZ) / PASSO);
    const W = nx + 1, N = W * (nz + 1);

    // ---- 1. campos suaves em cada ponto: pesos por terreno, clima, descoberta, dono ----
    const H = new Float32Array(N), P = new Float32Array(N * 5);
    const campos = new Float32Array(N * 8); // clima, conhecido, dim(vis 1), dono0, dono1, especial, areia(base), -
    const vizinhos = [];
    for (let dq = -2; dq <= 2; dq++) for (let dr = -2; dr <= 2; dr++) if (Math.abs(dq + dr) <= 2) vizinhos.push([dq, dr]);

    function amostrar(x, z, saida) {
        const h0 = hexDoPonto(x, z);
        let soma = 0, ca = 0, kn = 0, dim = 0, d0 = 0, d1 = 0, esp = 0;
        const w = saida.w; w.fill(0);
        for (const [dq, dr] of vizinhos) {
            const c = celulas.get((h0.q + dq) + "," + (h0.r + dr));
            const cx = LARG * (h0.q + dq + (h0.r + dr) / 2), cz = -PASSO_Z * (h0.r + dr);
            const d2 = (x - cx) * (x - cx) + (z - cz) * (z - cz);
            const g = Math.exp(-d2 / (2 * SIGMA * SIGMA));
            soma += g;
            if (!c) { w[0] += g; if (opcoes.modo !== "jogo") kn += g; continue; }   // fora do mapa: mar (no jogo, desconhecido; no menu, mar à vista)
            w[c.cor === 3 && c.h !== 0 ? 3 : c.h] += g;
            ca += g * c.clima;
            if (c.vis > 0) kn += g;
            if (c.vis === 1) dim += g;
            if (c.dono === 0) d0 += g; else if (c.dono === 1) d1 += g;
            if (c.esp) esp += g;
        }
        for (let i = 0; i < 5; i++) w[i] /= soma;
        saida.clima = ca / soma; saida.kn = kn / soma; saida.dim = dim / soma; saida.d0 = d0 / soma; saida.d1 = d1 / soma; saida.esp = esp / soma;
        return saida;
    }
    // altura base de cada ponto precisa do peso "de altura" (um especial em campo continua baixo); o peso de cor é separado
    const tmp = { w: new Float32Array(5) };
    for (let j = 0; j <= nz; j++) {
        for (let i = 0; i <= nx; i++) {
            const x = minX + i * PASSO, z = minZ + j * PASSO, k = j * W + i;
            const a = amostrar(x, z, tmp);
            // altura: terreno + ruído; peso de "cor" 3 (terra batida) conta como campo para a altura
            const w = tmp.w;
            const wMar = w[0], wCampo = w[1], wFloresta = w[2], wColina = w[3], wMont = w[4];
            let h = wMar * BASE[0] + wCampo * BASE[1] + wFloresta * BASE[2] + wColina * BASE[3] + wMont * BASE[4];
            h += wMont * (1.25 * cristas(x * 0.42, z * 0.42) + 0.35 * fbm(x * 1.3, z * 1.3)) * suave(0.1, 0.6, wMont);
            h += wMont * wMont * 0.9;
            h += wColina * 0.32 * fbm(x * 0.75 + 11, z * 0.75 - 7);
            h += (wCampo + wFloresta) * 0.09 * (fbm(x * 1.5, z * 1.5) - 0.4);
            h += wMar * 0.1 * fbm(x * 0.9, z * 0.9);
            // construções ficam num chão plano
            const plano = Math.min(1, a.esp * 1.35);
            h = mistura(h, 0.16, plano);
            // desconhecido: o relevo "afunda" até o papel liso
            const kn = suave(0.12, 0.8, a.kn);
            h *= kn;
            H[k] = h;
            for (let c = 0; c < 5; c++) P[k * 5 + c] = w[c];
            campos[k * 8] = a.clima; campos[k * 8 + 1] = kn; campos[k * 8 + 2] = a.dim; campos[k * 8 + 3] = a.d0; campos[k * 8 + 4] = a.d1; campos[k * 8 + 5] = plano;
        }
    }
    const alturaGrade = (i, j) => H[Math.min(nz, Math.max(0, j)) * W + Math.min(nx, Math.max(0, i))];
    function altura(x, z) {
        const fx = (x - minX) / PASSO, fz = (z - minZ) / PASSO;
        const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
        return mistura(mistura(alturaGrade(i, j), alturaGrade(i + 1, j), u), mistura(alturaGrade(i, j + 1), alturaGrade(i + 1, j + 1), u), v);
    }

    // ---- 2. luz guardada nos vértices: sol, sombra das montanhas, cavidades ----
    const posicoes = new Float32Array(N * 3), normais = new Float32Array(N * 3), cores = new Float32Array(N * 4);
    const uv = new Float32Array(N * 2), uv2 = new Float32Array(N * 2), extra = new Float32Array(N * 4);
    const SOMBRA = new Float32Array(N), DIFUSA = new Float32Array(N);
    const [sx, sy, sz] = PARA_O_SOL;
    const horiz = Math.hypot(sx, sz);
    for (let j = 0; j <= nz; j++) {
        for (let i = 0; i <= nx; i++) {
            const k = j * W + i, x = minX + i * PASSO, z = minZ + j * PASSO, h = H[k];
            const gx = (alturaGrade(i - 1, j) - alturaGrade(i + 1, j)) / (2 * PASSO);
            const gz = (alturaGrade(i, j - 1) - alturaGrade(i, j + 1)) / (2 * PASSO);
            const l = Math.hypot(gx, 1, gz);
            const nxn = gx / l, nyn = 1 / l, nzn = gz / l;
            // sombra: caminha em direção ao sol e vê se o terreno passa por cima do raio
            let sombra = 1;
            for (let s = 0.2; s < 14; s += 0.25 + s * 0.12) {
                const rx = x + sx / horiz * s, rz = z + sz / horiz * s, ry = h + 0.04 + sy / horiz * s;
                const t = altura(rx, rz);
                sombra = Math.min(sombra, Math.max(0, Math.min(1, (ry - t) * 3.2 / (0.4 + s * 0.18))));
                if (sombra <= 0) break;
            }
            const difusa = Math.max(0, nxn * sx + nyn * sy + nzn * sz);
            // cavidades: vales mais escuros, topos limpos
            let media = 0;
            for (let a = 0; a < 8; a++) media += altura(x + Math.cos(a * Math.PI / 4) * 0.8, z + Math.sin(a * Math.PI / 4) * 0.8);
            media /= 8;
            let ao = Math.min(1, Math.max(0.62, 1 - Math.max(0, media - h) * 1.0 + Math.max(0, h - media) * 0.3));
            // Sombra e cavidade só valem onde há chão de verdade à vista: o fundo do mar (coberto pela água) e o
            // papel do desconhecido ficam sem sombra nenhuma. Antes a sombra das margens caía no fundo do mar e
            // aparecia como uma mancha escura (de borda serrilhada) onde a água some na névoa.
            const real = suave(-0.1, 0.1, h) * campos[k * 8 + 1];
            sombra = 1 - (1 - sombra) * real;
            ao = 1 - (1 - ao) * real;
            SOMBRA[k] = sombra;

            posicoes[k * 3] = x; posicoes[k * 3 + 1] = h; posicoes[k * 3 + 2] = z;
            normais[k * 3] = nxn; normais[k * 3 + 1] = nyn; normais[k * 3 + 2] = nzn;

            // pesos das texturas de chão
            const p0 = P[k * 5], p1 = P[k * 5 + 1], p2 = P[k * 5 + 2], p3 = P[k * 5 + 3], p4 = P[k * 5 + 4];
            const seco = suave(0.52, 0.72, campos[k * 8]);
            let viva = p1 * (1 - seco), seca = p1 * seco, flor = p2, col = p3, roch = p4, areia = p0;
            // praia: perto do nível do mar vira areia
            const praia = suave(0.3, 0.02, h) * suave(-0.45, 0.0, h) * 0.95 + suave(0.0, -0.4, h);
            const keep = 1 - Math.min(1, praia);
            viva *= keep; seca *= keep; flor *= keep; col *= keep; roch *= keep; areia = areia * keep + Math.min(1, praia) * (1 - areia * keep) * 1;
            const soma = viva + seca + flor + col + roch + areia || 1;
            cores[k * 4] = viva / soma; cores[k * 4 + 1] = seca / soma; cores[k * 4 + 2] = flor / soma; cores[k * 4 + 3] = col / soma;
            uv[k * 2] = roch / soma; uv[k * 2 + 1] = areia / soma;
            DIFUSA[k] = difusa; uv2[k * 2 + 1] = ao;
            extra[k * 4] = 1 - campos[k * 8 + 1];                       // desconhecido (1) ou descoberto (0)
            extra[k * 4 + 1] = campos[k * 8 + 2];                       // visto antes, fora da vista agora
            extra[k * 4 + 2] = campos[k * 8 + 3]; extra[k * 4 + 3] = campos[k * 8 + 4];   // território dos reinos
        }
    }

    // a sombra é calculada em passos de 0,28: um leve borrão tira o serrilhado da borda sem apagar a forma
    for (let j = 0; j <= nz; j++) {
        for (let i = 0; i <= nx; i++) {
            let acc = 0, pesos = 0;
            for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
                const ii = Math.min(nx, Math.max(0, i + di)), jj = Math.min(nz, Math.max(0, j + dj));
                const peso = (di === 0 ? 2 : 1) * (dj === 0 ? 2 : 1);
                acc += SOMBRA[jj * W + ii] * peso; pesos += peso;
            }
            const k = j * W + i;
            uv2[k * 2] = DIFUSA[k] * (acc / pesos);
        }
    }

    const indices = [];
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
        const a = j * W + i, b = a + 1, c = a + W, d = c + 1;
        indices.push(a, c, b, b, c, d);
    }

    // ---- 3. malha do terreno ----
    const malha = new BABYLON.Mesh("terreno", scene);
    const vd = new BABYLON.VertexData();
    vd.positions = posicoes; vd.normals = normais; vd.colors = cores; vd.uvs = uv; vd.uvs2 = uv2; vd.indices = indices;
    vd.applyToMesh(malha, false);
    malha.setVerticesData("extra", extra, false, 4);
    malha.isPickable = true; malha.alwaysSelectAsActiveMesh = true;
    malha.material = materialDoTerreno(BABYLON, scene, texturas, mapa, opcoes.observadores);

    // ---- 4. água: a mesma grade no nível do mar; a cor e a opacidade vêm da profundidade ----
    const aguaPos = new Float32Array(N * 3), aguaUv = new Float32Array(N * 2);
    for (let k = 0; k < N; k++) {
        aguaPos[k * 3] = posicoes[k * 3]; aguaPos[k * 3 + 1] = 0; aguaPos[k * 3 + 2] = posicoes[k * 3 + 2];
        aguaUv[k * 2] = Math.min(1, Math.max(0, -H[k] / 0.62));       // profundidade (0 = raso)
        aguaUv[k * 2 + 1] = extra[k * 4];                             // desconhecido: sem água
    }
    const agua = new BABYLON.Mesh("agua", scene);
    const vdA = new BABYLON.VertexData();
    vdA.positions = aguaPos; vdA.uvs = aguaUv; vdA.indices = indices;
    const nA = new Float32Array(N * 3); for (let k = 0; k < N; k++) nA[k * 3 + 1] = 1;
    vdA.normals = nA; vdA.applyToMesh(agua, false);
    agua.isPickable = false; agua.alwaysSelectAsActiveMesh = true;
    agua.material = materialDaAgua(BABYLON, scene, opcoes.observadores);

    return { malha, agua, altura, limites: { minX, maxX, minZ, maxZ }, amostrar: (x, z) => amostrar(x, z, { w: new Float32Array(5) }) };
}

// ---------------- Shaders ----------------

const HEX_GLSL = `
// distância até a borda do hexágono mais próximo (0 = na borda, 1 = no centro)
float distBordaHex(vec2 p) {
    float r = -p.y / 1.732, q = p.x / 2.0 - r / 2.0, s = -q - r;
    float rq = floor(q + 0.5), rr = floor(r + 0.5), rs = floor(s + 0.5);
    float dq = abs(rq - q), dr = abs(rr - r), ds = abs(rs - s);
    if (dq > dr && dq > ds) rq = -rr - rs; else if (dr > ds) rr = -rq - rs;
    vec2 c = vec2(2.0 * (rq + rr / 2.0), -1.732 * rr);
    vec2 d = p - c; d.y = -d.y;
    float a = abs(d.x), b = abs(dot(d, vec2(0.5, 0.866))), e = abs(dot(d, vec2(-0.5, 0.866)));
    return 1.0 - max(a, max(b, e)) / 1.0;
}`;

let registrado = false;
function registrar(BABYLON) {
    if (registrado) return;
    registrado = true;
    BABYLON.Effect.ShadersStore["terraVertexShader"] = `
precision highp float;
attribute vec3 position; attribute vec3 normal; attribute vec4 color; attribute vec2 uv; attribute vec2 uv2; attribute vec4 extra;
uniform mat4 worldViewProjection;
varying vec3 vP; varying vec3 vN; varying vec4 vC; varying vec2 vU; varying vec2 vL; varying vec4 vE;
void main() {
    vP = position; vN = normal; vC = color; vU = uv; vL = uv2; vE = extra;
    gl_Position = worldViewProjection * vec4(position, 1.0);
}`;
    BABYLON.Effect.ShadersStore["terraFragmentShader"] = `
precision highp float;
varying vec3 vP; varying vec3 vN; varying vec4 vC; varying vec2 vU; varying vec2 vL; varying vec4 vE;
uniform sampler2D tViva, tSeca, tFloresta, tColina, tRocha, tPapel;
uniform vec3 camPos; uniform vec3 haze; uniform float fogD;
uniform vec3 cor0; uniform vec3 cor1; uniform float grade;
${HEX_GLSL}
void main() {
    vec2 w = vP.xz;
    float macro = texture2D(tViva, w * 0.045).g;
    vec3 viva = texture2D(tViva, w * 0.34).rgb * vec3(0.86, 1.0, 0.8), seca = texture2D(tSeca, w * 0.34).rgb;
    vec3 flor = texture2D(tFloresta, w * 0.4).rgb * vec3(0.9, 1.0, 0.9), col = texture2D(tColina, w * 0.34).rgb;
    vec3 roc = texture2D(tRocha, w * 0.3).rgb;
    float areiaRuido = texture2D(tRocha, w * 0.9).r;
    vec3 areia = vec3(0.84, 0.74, 0.54) * (0.82 + 0.3 * areiaRuido);
    vec3 base = viva * vC.x + seca * vC.y + flor * vC.z + col * vC.w + roc * vU.x + areia * vU.y;
    base *= 0.82 + 0.4 * macro;

    // encostas íngremes viram rocha; o alto das montanhas, neve em manchas
    float ingreme = smoothstep(0.5, 0.78, 1.0 - vN.y);
    vec3 rocha2 = roc * vec3(1.0, 0.84, 0.78);
    base = mix(base, rocha2, ingreme * smoothstep(0.35, 0.9, vP.y + 0.2));
    float neve = smoothstep(2.55, 3.15, vP.y + (texture2D(tRocha, w * 0.16).r - 0.5) * 0.9) * smoothstep(0.3, 0.75, vN.y);
    base = mix(base, vec3(0.93, 0.94, 0.98), neve);

    // território dos reinos: tinta leve e uma linha na divisa
    float t0 = vE.z, t1 = vE.w;
    base = mix(base, cor0, 0.13 * smoothstep(0.35, 0.7, t0));
    base = mix(base, cor1, 0.13 * smoothstep(0.35, 0.7, t1));

    // luz guardada nos vértices: sol (quente) + céu (frio) com sombra de montanha e cavidades
    vec3 luz = vec3(0.50, 0.56, 0.72) * vL.y + vec3(1.05, 0.93, 0.74) * vL.x * (0.55 + 0.45 * vL.y);
    vec3 c = base * luz;

    // visto antes, fora da vista agora: sem cor viva e mais escuro
    float g = dot(c, vec3(0.3, 0.59, 0.11));
    c = mix(c, vec3(g) * 0.78, 0.82 * smoothstep(0.2, 0.8, vE.y));

    // linha de fronteira (contorno 0,5 do campo de território)
    float f0 = abs(t0 - 0.5) / max(fwidth(t0), 0.0001), f1 = abs(t1 - 0.5) / max(fwidth(t1), 0.0001);
    c = mix(c, cor0, (1.0 - smoothstep(0.9, 2.4, f0)) * 0.95);
    c = mix(c, cor1, (1.0 - smoothstep(0.9, 2.4, f1)) * 0.95);

    // grade de hexágonos, bem discreta, e o papel do desconhecido
    float e = distBordaHex(w);
    float linha = 1.0 - smoothstep(0.0, fwidth(e) * 1.6 + 0.004, e);
    c = mix(c, c * 0.8, linha * grade * (1.0 - vE.x));
    vec3 papel = texture2D(tPapel, w / 14.0).rgb * vec3(1.0, 0.97, 0.9);
    papel = mix(papel, vec3(0.5, 0.41, 0.28), linha * 0.2);
    // as bordas do que se descobriu ficam esmaecidas (borda desfeita)
    c = mix(c, papel, smoothstep(0.02, 0.9, vE.x));

    // névoa de distância (cor de atmosfera), mais forte quanto mais longe e mais baixo
    float d = length(vP - camPos);
    float f = 1.0 - exp(-pow(d * fogD, 2.0));
    c = mix(c, haze, clamp(f, 0.0, 1.0));
    gl_FragColor = vec4(c, 1.0);
}`;
    BABYLON.Effect.ShadersStore["aguaVertexShader"] = `
precision highp float;
attribute vec3 position; attribute vec2 uv;
uniform mat4 worldViewProjection;
varying vec3 vP; varying vec2 vU;
void main() { vP = position; vU = uv; gl_Position = worldViewProjection * vec4(position, 1.0); }`;
    BABYLON.Effect.ShadersStore["aguaFragmentShader"] = `
precision highp float;
varying vec3 vP; varying vec2 vU;
uniform vec3 camPos; uniform vec3 haze; uniform float fogD; uniform float tempo; uniform vec3 paraSol;
float onda(vec2 p, float t) {
    return sin(p.x * 1.9 + t * 0.9) * 0.5 + sin(p.y * 2.3 - t * 0.7 + p.x * 0.6) * 0.5
         + sin((p.x + p.y) * 4.1 + t * 1.7) * 0.25 + sin((p.x - p.y) * 5.3 - t * 1.3) * 0.2;
}
void main() {
    float prof = vU.x;
    vec2 p = vP.xz;
    float t = tempo;
    // normal da superfície a partir das ondas (diferenças finitas)
    float e = 0.06;
    float h0 = onda(p, t), hx = onda(p + vec2(e, 0.0), t), hz = onda(p + vec2(0.0, e), t);
    vec3 n = normalize(vec3((h0 - hx) * 0.35, 1.0, (h0 - hz) * 0.35));
    vec3 v = normalize(camPos - vP);
    vec3 r = reflect(-v, n);
    float brilho = pow(max(dot(r, paraSol), 0.0), 90.0);
    float fres = pow(1.0 - max(dot(v, n), 0.0), 3.0);
    vec3 raso = vec3(0.24, 0.6, 0.62), fundo = vec3(0.05, 0.19, 0.38);
    vec3 c = mix(raso, fundo, smoothstep(0.0, 0.75, prof));
    c += (h0 * 0.03);
    c = mix(c, haze * 0.95, fres * 0.55);
    c += vec3(1.0, 0.95, 0.8) * brilho * 0.9;
    // espuma na beira
    float rua = sin((p.x + p.y) * 3.0 + t * 1.5) * 0.5 + 0.5;
    float espuma = smoothstep(0.1, 0.0, prof + (rua - 0.5) * 0.06) * (0.5 + 0.5 * rua);
    c = mix(c, vec3(0.95, 0.98, 1.0), espuma * 0.55);
    float alfa = mix(0.25, 0.97, smoothstep(0.0, 0.35, prof)) * (1.0 - smoothstep(0.1, 0.7, vU.y));
    alfa = max(alfa, espuma * 0.7 * (1.0 - smoothstep(0.1, 0.7, vU.y)));
    float d = length(vP - camPos);
    float f = 1.0 - exp(-pow(d * fogD, 2.0));
    c = mix(c, haze, clamp(f, 0.0, 1.0));
    gl_FragColor = vec4(c, alfa);
}`;
}

function materialDoTerreno(BABYLON, scene, tex, mapa, observadores) {
    registrar(BABYLON);
    const m = new BABYLON.ShaderMaterial("terra", scene, "terra", {
        attributes: ["position", "normal", "color", "uv", "uv2", "extra"],
        uniforms: ["worldViewProjection", "camPos", "haze", "fogD", "cor0", "cor1", "grade"],
        samplers: ["tViva", "tSeca", "tFloresta", "tColina", "tRocha", "tPapel"],
    });
    m.backFaceCulling = false;
    m.setTexture("tViva", tex.viva); m.setTexture("tSeca", tex.seca); m.setTexture("tFloresta", tex.floresta);
    m.setTexture("tColina", tex.colina); m.setTexture("tRocha", tex.rocha); m.setTexture("tPapel", tex.papel);
    const cor = id => { const r = mapa.reinos.find(x => x.id === id); return r ? BABYLON.Color3.FromHexString(r.cor) : new BABYLON.Color3(1, 1, 1); };
    m.setColor3("cor0", cor(0)); m.setColor3("cor1", cor(1));
    m.setColor3("haze", HAZE(BABYLON)); m.setFloat("fogD", FOG_D); m.setFloat("grade", 0.35);
    observadores.push(scene.onBeforeRenderObservable.add(() => m.setVector3("camPos", scene.activeCamera.position)));
    return m;
}

function materialDaAgua(BABYLON, scene, observadores) {
    registrar(BABYLON);
    const m = new BABYLON.ShaderMaterial("aguaMar", scene, "agua", {
        attributes: ["position", "uv"],
        uniforms: ["worldViewProjection", "camPos", "haze", "fogD", "tempo", "paraSol"],
        needAlphaBlending: true,
    });
    m.backFaceCulling = false; m.alphaMode = BABYLON.Engine.ALPHA_COMBINE;
    m.setColor3("haze", HAZE(BABYLON)); m.setFloat("fogD", FOG_D);
    m.setVector3("paraSol", new BABYLON.Vector3(...PARA_O_SOL));
    const t0 = performance.now();
    observadores.push(scene.onBeforeRenderObservable.add(() => { m.setVector3("camPos", scene.activeCamera.position); m.setFloat("tempo", (performance.now() - t0) / 1000); }));
    return m;
}

export const FOG_D = 0.0105;
export const HAZE = BABYLON => new BABYLON.Color3(0.58, 0.58, 0.70);
