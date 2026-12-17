// Construções e árvores feitas por código, com texturas pintadas (tools/texturas/gerar_construcoes.py).
//
// Por quê: as peças do pacote KayKit são lisas, de cor chapada, e destoavam do relevo pintado do mapa.
// Aqui cada peça é montada de paredes, telhados e tornos de verdade (palha, tábuas, pedra, telha), com as
// bordas levemente tortas e a base mais escura, como se fossem feitas à mão. As peças evoluem com as eras:
// cabana de palha -> casa de madeira -> casa de pedra -> castelo com muralha.
//
// Convenções: cada peça fica com o centro da base em (0,0,0), a porta virada para -z (para a câmera) e o
// tamanho já em unidades do mapa (um hexágono tem 2 de largura). Os nomes das árvores são os mesmos das
// peças antigas, para o resto do jogo não precisar saber que mudaram.

const PASSO_UV = 1.6;       // quantas vezes a textura repete por unidade do mapa

function aleatorio(semente) {
    let a = semente >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const hash3 = (x, y, z, k) => {
    let h = (Math.imul(Math.round(x * 1000), 374761393) + Math.imul(Math.round(y * 1000), 668265263) + Math.imul(Math.round(z * 1000), 1442695041) + k) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296 - 0.5;
};

/** Monta uma peça: cada polígono vai para o grupo do seu material. */
class Peca {
    constructor(semente = 1) {
        this.grupos = new Map();
        this.semente = semente;
        this.pilha = [];        // transformações (translada e gira) aplicadas aos pontos
        this.tremor = 0.008;    // quanto cada vértice sai do lugar: nada fica perfeitamente reto
        this.aoAlt = 0.2;       // até que altura a base escurece
    }
    em(tx, tz, giro, fn) { this.pilha.push([tx, tz, giro]); fn(); this.pilha.pop(); }
    /** ponto no espaço da peça, com as transformações e o tremor */
    pt(x, y, z, tremor = this.tremor) {
        for (let i = this.pilha.length - 1; i >= 0; i--) {
            const [tx, tz, g] = this.pilha[i];
            const c = Math.cos(g), s = Math.sin(g);
            const nx = x * c + z * s, nz = -x * s + z * c;
            x = nx + tx; z = nz + tz;
        }
        if (tremor > 0) { x += hash3(x, y, z, this.semente) * tremor * 2; y += hash3(x, y, z, this.semente + 7) * tremor; z += hash3(x, y, z, this.semente + 13) * tremor * 2; }
        return [x, y, z];
    }
    grupo(mat) {
        let g = this.grupos.get(mat);
        if (!g) this.grupos.set(mat, g = { pos: [], nor: [], uv: [], col: [], ind: [] });
        return g;
    }
    /** polígono plano (pontos já finais). `dentro` é um ponto dentro do volume, para a face olhar para fora. */
    poli(mat, P, dentro, { s = PASSO_UV, tinta = [1, 1, 1], ao = true } = {}) {
        const g = this.grupo(mat);
        let n = norm(cross(sub(P[1], P[0]), sub(P[2], P[0])));
        const c = P.reduce((a, p) => [a[0] + p[0] / P.length, a[1] + p[1] / P.length, a[2] + p[2] / P.length], [0, 0, 0]);
        if (dentro && dot(n, sub(c, dentro)) < 0) { P = P.slice().reverse(); n = [-n[0], -n[1], -n[2]]; }
        const ex = norm(sub(P[1], P[0]));
        let ey = norm(cross(n, ex));
        if (Math.abs(ey[1]) > 0.2 ? ey[1] < 0 : dot(ey, sub(c, P[0])) < 0) ey = [-ey[0], -ey[1], -ey[2]];
        const variacao = 0.94 + 0.12 * (hash3(c[0], c[1], c[2], this.semente + 3) + 0.5);
        const base = g.pos.length / 3;
        for (const p of P) {
            const d = sub(p, P[0]);
            g.pos.push(p[0], p[1], p[2]); g.nor.push(n[0], n[1], n[2]);
            g.uv.push(dot(d, ex) * s, dot(d, ey) * s);
            const f = ao ? 0.7 + 0.3 * Math.min(1, Math.max(0, p[1] / this.aoAlt)) : 1;
            g.col.push(tinta[0] * f * variacao, tinta[1] * f * variacao, tinta[2] * f * variacao, 1);
        }
        for (let i = 1; i < P.length - 1; i++) g.ind.push(base, base + i + 1, base + i);   // o Babylon (mão esquerda) quer o sentido inverso
    }
    /** caixa com 4 paredes (e topo opcional), girada em torno do seu centro */
    caixa(mat, cx, cz, w, d, y0, y1, { giro = 0, topo = null, s, tinta } = {}) {
        this.em(cx, cz, giro, () => {
            const x = w / 2, z = d / 2, dentro = this.pt(0, (y0 + y1) / 2, 0, 0);
            const A = this.pt(-x, y0, -z), B = this.pt(x, y0, -z), C = this.pt(x, y0, z), D = this.pt(-x, y0, z);
            const a = this.pt(-x, y1, -z), b = this.pt(x, y1, -z), c = this.pt(x, y1, z), dd = this.pt(-x, y1, z);
            const o = { s, tinta };
            this.poli(mat, [A, B, b, a], dentro, o); this.poli(mat, [B, C, c, b], dentro, o);
            this.poli(mat, [C, D, dd, c], dentro, o); this.poli(mat, [D, A, a, dd], dentro, o);
            if (topo) this.poli(topo, [a, b, c, dd], dentro, { s, tinta });
        });
    }
    /** parede reta de (x0,z0) a (x1,z1) */
    parede(mat, x0, z0, x1, z1, y0, y1, dentro, o) {
        this.poli(mat, [this.pt(x0, y0, z0), this.pt(x1, y0, z1), this.pt(x1, y1, z1), this.pt(x0, y1, z0)], dentro, o);
    }
    /** viga/poste de seção quadrada entre dois pontos */
    viga(mat, a, b, esp = 0.03, o = {}) {
        const A = [a[0], a[1], a[2]], B = [b[0], b[1], b[2]];
        const eixo = norm(sub(B, A));
        let u = norm(cross(eixo, Math.abs(eixo[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
        const v = norm(cross(eixo, u));
        const h = esp / 2;
        const cantos = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [u[0] * i * h + v[0] * j * h, u[1] * i * h + v[1] * j * h, u[2] * i * h + v[2] * j * h]);
        const meio = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2];
        const pa = cantos.map(c => this.pt(A[0] + c[0], A[1] + c[1], A[2] + c[2], 0.003));
        const pb = cantos.map(c => this.pt(B[0] + c[0], B[1] + c[1], B[2] + c[2], 0.003));
        const dentro = this.pt(...meio, 0);
        for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.poli(mat, [pa[i], pa[j], pb[j], pb[i]], dentro, { s: o.s ?? 2.4, tinta: o.tinta, ao: o.ao }); }
        this.poli(mat, pb, dentro, { s: 2.4, tinta: o.tinta, ao: o.ao });
    }
    /** telhado de duas águas, cumeeira ao longo de x. Os oitões (triângulos das pontas) usam `paredeMat`. */
    telhado(mat, cx, cz, w, d, y0, y1, { beiral = 0.06, giro = 0, paredeMat = null, s = 1.3, tinta, sobra = 0.04 } = {}) {
        this.em(cx, cz, giro, () => {
            const x = w / 2 + sobra, z = d / 2 + beiral, dentro = this.pt(0, y0 - 0.05, 0, 0);
            const yb = y0 - beiral * (y1 - y0) / (d / 2);                      // o beiral desce seguindo a inclinação
            const f = [this.pt(-x, yb, -z), this.pt(x, yb, -z), this.pt(x, y1, 0), this.pt(-x, y1, 0)];
            const t = [this.pt(x, yb, z), this.pt(-x, yb, z), this.pt(-x, y1, 0), this.pt(x, y1, 0)];
            this.poli(mat, f, dentro, { s, tinta, ao: false }); this.poli(mat, t, dentro, { s, tinta, ao: false });
            if (paredeMat) {
                const zz = d / 2, xx = w / 2;
                this.poli(paredeMat, [this.pt(-xx, y0, -zz), this.pt(-xx, y0, zz), this.pt(-xx, y1 - 0.01, 0)], dentro, { tinta });
                this.poli(paredeMat, [this.pt(xx, y0, zz), this.pt(xx, y0, -zz), this.pt(xx, y1 - 0.01, 0)], dentro, { tinta });
            }
        });
    }
    /** sólido de revolução: perfil = [[raio, altura], ...] de baixo para cima. `fa` = fatores de raio por faceta (bordas irregulares). */
    torno(mat, cx, cz, perfil, seg = 10, { s = PASSO_UV, tinta = [1, 1, 1], irreg = 0, esc = [1, 1], y = 0, ao = true, cilindrico = false } = {}) {
        const anel = (r, h, i) => {
            const a = i / seg * Math.PI * 2;
            const k = 1 + irreg * (i % 2 ? -1 : 1) * (0.6 + 0.4 * Math.abs(hash3(r, h, i, this.semente) * 2));
            return this.pt(cx + Math.cos(a) * r * k * esc[0], y + h * esc[1], cz + Math.sin(a) * r * k * esc[0]);
        };
        const eixo = (h) => this.pt(cx, y + h * esc[1], cz, 0);
        let vAcum = 0;
        for (let p = 0; p < perfil.length - 1; p++) {
            const [r0, h0] = perfil[p], [r1, h1] = perfil[p + 1];
            const dv = Math.hypot(r1 - r0, h1 - h0) * esc[1];
            for (let i = 0; i < seg; i++) {
                const j = i + 1;
                const A = anel(r0, h0, i), B = anel(r0, h0, j), C = anel(r1, h1, j), D = anel(r1, h1, i);
                const dentro = eixo((h0 + h1) / 2);
                const ua = i / seg * Math.PI * 2 * Math.max(r0, 0.05) * s, ub = j / seg * Math.PI * 2 * Math.max(r0, 0.05) * s;
                const g = this.grupo(mat);
                const base = g.pos.length / 3;
                const quad = r1 < 1e-4 ? [A, B, D] : r0 < 1e-4 ? [A, C, D] : [A, B, C, D];
                let n = norm(cross(sub(quad[1], quad[0]), sub(quad[2], quad[0])));
                const c = quad.reduce((a, q) => [a[0] + q[0] / quad.length, a[1] + q[1] / quad.length, a[2] + q[2] / quad.length], [0, 0, 0]);
                let Q = quad;
                if (dot(n, sub(c, dentro)) < 0) { Q = quad.slice().reverse(); n = [-n[0], -n[1], -n[2]]; }
                const variacao = 0.94 + 0.12 * (hash3(c[0], c[1], c[2], this.semente + 3) + 0.5);
                for (const q of Q) {
                    const iu = quad.indexOf(q);
                    const u = (iu === 0 || iu === 3 ? ua : ub), v = (iu >= 2 ? vAcum + dv : vAcum) * s;
                    g.pos.push(q[0], q[1], q[2]); g.nor.push(n[0], n[1], n[2]); g.uv.push(u, v);
                    const f = ao ? 0.7 + 0.3 * Math.min(1, Math.max(0, q[1] / this.aoAlt)) : 1;
                    g.col.push(tinta[0] * f * variacao, tinta[1] * f * variacao, tinta[2] * f * variacao, 1);
                }
                for (let k = 1; k < Q.length - 1; k++) g.ind.push(base, base + k + 1, base + k);
            }
            vAcum += dv;
        }
    }
    /** elipsoide irregular (copa de árvore, monte de feno) */
    esfera(mat, cx, cy, cz, rx, ry, rz, seg = 9, aneis = 5, opts = {}) {
        const perfil = [];
        const a0 = opts.meia ? 0 : -Math.PI / 2, passo = (opts.meia ? Math.PI / 2 : Math.PI) / aneis;
        for (let i = 0; i <= aneis; i++) { const a = a0 + i * passo; perfil.push([Math.max(0.0001, Math.cos(a)) * rx, Math.sin(a) * ry]); }
        this.torno(mat, cx, cz, perfil, seg, { ...opts, y: cy, esc: [1, 1] });
    }
    /** vira malhas do Babylon (uma por material) e junta numa só */
    malha(BABYLON, scene, nome, materiais) {
        const lista = [];
        for (const [mat, g] of this.grupos) {
            if (!g.ind.length) continue;
            const m = new BABYLON.Mesh(nome + "_" + mat, scene);
            const vd = new BABYLON.VertexData();
            vd.positions = g.pos; vd.normals = g.nor; vd.uvs = g.uv; vd.colors = g.col; vd.indices = g.ind;
            vd.applyToMesh(m);
            m.material = materiais[mat];
            lista.push(m);
        }
        const unica = lista.length === 1 ? lista[0] : BABYLON.Mesh.MergeMeshes(lista, true, true, undefined, false, true);
        unica.name = nome; unica.setEnabled(false);
        return unica;
    }
}

export function criarConstrucoes(BABYLON, scene) {
    // ---- materiais ----
    const tex = nome => {
        const t = new BABYLON.Texture("img/peca-" + nome + ".webp", scene);
        t.wrapU = t.wrapV = BABYLON.Texture.WRAP_ADDRESSMODE;
        return t;
    };
    const mat = (nome, textura, cor = [1, 1, 1]) => {
        const m = new BABYLON.StandardMaterial("c_" + nome, scene);
        if (textura) m.diffuseTexture = tex(textura);
        m.diffuseColor = new BABYLON.Color3(...cor); m.specularColor = BABYLON.Color3.Black();
        m.backFaceCulling = true;
        return m;
    };
    const M = {
        palha: mat("palha", "palha"), madeira: mat("madeira", "madeira"), pedra: mat("pedra", "pedra"),
        telha: mat("telha", "telha"), reboco: mat("reboco", "reboco"), folhagem: mat("folhagem", "folhagem"),
        escuro: mat("escuro", null, [0.07, 0.055, 0.045]),
        tecido_red: mat("tecido_red", null, [0.66, 0.13, 0.1]), tecido_blue: mat("tecido_blue", null, [0.15, 0.3, 0.64]),
        terra: mat("terra", null, [0.36, 0.28, 0.2]),
    };
    M.escuro.emissiveColor = new BABYLON.Color3(0.015, 0.012, 0.01);
    for (const k of ["tecido_red", "tecido_blue"]) M[k].emissiveColor = M[k].diffuseColor.scale(0.18);
    const pecas = {};
    const fazer = (nome, semente, fn) => { const p = new Peca(semente); fn(p); pecas[nome] = p.malha(BABYLON, scene, nome, M); };

    // ---- elementos reutilizáveis ----
    const porta = (p, x, z, w, h, larg = 0.0) => {   // porta escura na parede da frente (-z)
        const d = p.pt(x, h / 2, z - 0.004 - larg, 0);
        p.poli("escuro", [p.pt(x - w / 2, 0.0, z - 0.004, 0), p.pt(x + w / 2, 0.0, z - 0.004, 0), p.pt(x + w / 2, h, z - 0.004, 0), p.pt(x - w / 2, h, z - 0.004, 0)], p.pt(x, h / 2, z + 0.2, 0), { ao: false });
        void d;
    };
    const chamine = (p, x, z, y0, y1) => p.caixa("pedra", x, z, 0.07, 0.07, y0, y1, { s: 3 });
    const bandeira = (p, cor, x, y, z, comp = 0.2, alt = 0.11) => {
        const t = "tecido_" + cor;
        p.viga("madeira", [x, y - 0.02, z], [x, y + alt + 0.05, z], 0.018);
        const A = p.pt(x, y + alt + 0.04, z, 0), B = p.pt(x + comp, y + alt * 0.6, z, 0), C = p.pt(x, y + alt * 0.1, z, 0);
        p.poli(t, [A, B, C], null, { ao: false }); p.poli(t, [C, B, A], null, { ao: false });
    };
    const ameias = (p, cx, cz, w, d, y, n, esp = 0.075, alt = 0.075, emZ = false) => {   // merlões ao longo de x (ou de z)
        const comp = emZ ? d : w;
        for (let i = 0; i < n; i += 2) {
            const t = -comp / 2 + (i + 0.5) * comp / n, f = comp / n * 0.8;
            if (emZ) p.caixa("pedra", cx, cz + t, w, f, y, y + alt, { s: 3 }); else p.caixa("pedra", cx + t, cz, f, d, y, y + alt, { s: 3 });
        }
    };

    // ---- cabana de palha redonda: Idade da Pedra / aldeia ----
    const cabana = (nome, semente, r) => fazer(nome, semente, p => {
        p.tremor = 0.012;
        p.torno("reboco", 0, 0, [[r, 0], [r * 1.02, 0.1], [r, 0.2]], 9, { s: 2 });
        p.torno("palha", 0, 0, [[r * 1.55, 0.15], [r * 1.46, 0.22], [r * 1.05, 0.4], [r * 0.5, 0.58], [0.02, 0.76]], 11, { irreg: 0.06, s: 1.2, ao: false });
        porta(p, 0, -r, 0.1, 0.14);
        p.viga("madeira", [0, 0.7, 0], [0.01, 0.9, 0], 0.025);
    });
    cabana("cabana_palha", 11, 0.25);
    cabana("cabana_palha_b", 12, 0.21);

    // ---- tenda de couro: três varas e peles ----
    fazer("tenda_couro", 21, p => {
        p.tremor = 0.012;
        p.torno("reboco", 0, 0, [[0.3, 0], [0.22, 0.2], [0.1, 0.42], [0.02, 0.58]], 7, { tinta: [1.15, 0.95, 0.72], irreg: 0.05, s: 1.6, ao: false });
        for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; p.viga("madeira", [Math.cos(a) * 0.06, 0.56, Math.sin(a) * 0.06], [Math.cos(a) * 0.01, 0.78, Math.sin(a) * 0.01], 0.014); }
        p.poli("escuro", [p.pt(-0.05, 0, -0.285, 0), p.pt(0.05, 0, -0.285, 0), p.pt(0, 0.2, -0.235, 0)], p.pt(0, 0.1, 0, 0), { ao: false });
    });

    // ---- palheiro: monte de feno ----
    fazer("palheiro", 31, p => {
        p.tremor = 0.012;
        p.torno("palha", 0, 0, [[0.19, 0], [0.22, 0.1], [0.17, 0.24], [0.08, 0.33], [0.01, 0.37]], 9, { irreg: 0.05, s: 1.3, ao: false });
        p.viga("madeira", [0, 0.3, 0], [0, 0.5, 0], 0.02);
    });

    // ---- casa de palha: barro e madeira, telhado de palha ----
    fazer("casa_palha", 41, p => {
        p.caixa("reboco", 0, 0, 0.5, 0.36, 0, 0.21, { s: 2 });
        for (const x of [-0.25, 0.25]) for (const z of [-0.18, 0.18]) p.viga("madeira", [x, 0, z], [x, 0.23, z], 0.04);
        p.viga("madeira", [-0.26, 0.2, -0.185], [0.26, 0.2, -0.185], 0.035);
        p.telhado("palha", 0, 0, 0.5, 0.36, 0.2, 0.62, { beiral: 0.08, paredeMat: "reboco", s: 1.2 });
        porta(p, -0.08, -0.18, 0.1, 0.15);
        p.caixa("madeira", 0.14, -0.186, 0.1, 0.01, 0.09, 0.17, { s: 4 });     // postigo
        chamine(p, 0.16, 0.08, 0.4, 0.6);
    });

    // ---- casa de madeira: tábuas, telhado de tábuas e varanda ----
    fazer("casa_madeira", 51, p => {
        p.caixa("madeira", 0, 0, 0.54, 0.4, 0, 0.27, { s: 1.4 });
        p.telhado("madeira", 0, 0, 0.54, 0.4, 0.26, 0.7, { beiral: 0.07, paredeMat: "madeira", tinta: [0.72, 0.62, 0.55], s: 1.5 });
        porta(p, 0.1, -0.2, 0.1, 0.17);
        p.viga("madeira", [-0.12, 0, -0.3], [-0.12, 0.24, -0.3], 0.03); p.viga("madeira", [0.32 - 0.1, 0, -0.3], [0.2, 0.24, -0.3], 0.03);
        p.caixa("madeira", 0.04, -0.27, 0.38, 0.12, 0.23, 0.26, { s: 2, tinta: [0.8, 0.7, 0.6] });
        chamine(p, -0.16, 0.1, 0.45, 0.66);
    });

    // ---- casa de pedra: térreo de pedra, andar de reboco com vigas, telha de barro ----
    fazer("casa_pedra", 61, p => {
        p.caixa("pedra", 0, 0, 0.58, 0.44, 0, 0.22, { s: 1.5 });
        p.caixa("reboco", 0, 0, 0.56, 0.42, 0.22, 0.42, { s: 2 });
        for (const x of [-0.28, 0, 0.28]) { p.viga("madeira", [x, 0.22, -0.215], [x, 0.42, -0.215], 0.03); p.viga("madeira", [x, 0.22, 0.215], [x, 0.42, 0.215], 0.03); }
        p.viga("madeira", [-0.29, 0.31, -0.215], [0.29, 0.31, -0.215], 0.025);
        p.telhado("telha", 0, 0, 0.58, 0.42, 0.41, 0.84, { beiral: 0.07, paredeMat: "reboco", s: 1.2 });
        porta(p, -0.1, -0.22, 0.1, 0.16);
        p.caixa("madeira", 0.14, -0.222, 0.09, 0.012, 0.26, 0.36, { s: 4 }); p.caixa("madeira", -0.14, -0.222, 0.09, 0.012, 0.28, 0.37, { s: 4 });
        chamine(p, 0.2, 0.1, 0.55, 0.9);
        p.caixa("pedra", 0.38, 0.02, 0.2, 0.24, 0, 0.2, { s: 1.5 });                      // puxadinho
        p.telhado("telha", 0.38, 0.02, 0.2, 0.24, 0.19, 0.34, { beiral: 0.04, paredeMat: "pedra", s: 1.2 });
    });

    // ---- salão comprido (casa do chefe) ----
    fazer("salao", 71, p => {
        p.caixa("pedra", 0, 0, 0.98, 0.5, 0, 0.1, { s: 1.5 });
        p.caixa("madeira", 0, 0, 0.94, 0.46, 0.1, 0.34, { s: 1.4 });
        p.telhado("palha", 0, 0, 0.94, 0.46, 0.33, 0.86, { beiral: 0.09, paredeMat: "madeira", s: 1.1, sobra: 0.06 });
        for (const lado of [-1, 1]) {                       // vigas cruzadas no alto de cada ponta
            p.viga("madeira", [lado * 0.5, 0.78, 0], [lado * 0.5 + lado * 0.03, 0.98, 0.08], 0.022);
            p.viga("madeira", [lado * 0.5, 0.78, 0], [lado * 0.5 + lado * 0.03, 0.98, -0.08], 0.022);
        }
        porta(p, 0, -0.25, 0.14, 0.2); p.caixa("madeira", 0, -0.285, 0.26, 0.07, 0.16, 0.2, { s: 2 });
        for (const x of [-0.3, 0.3]) p.caixa("madeira", x, -0.235, 0.1, 0.012, 0.18, 0.28, { s: 4, tinta: [0.6, 0.55, 0.5] });
        for (const x of [-0.3, -0.1, 0.1, 0.3]) p.viga("madeira", [x, 0.1, -0.236], [x, 0.34, -0.236], 0.03);
        chamine(p, 0.28, 0.08, 0.5, 0.9);
    });

    // ---- torre de vigia de madeira ----
    fazer("torre_vigia", 81, p => {
        p.tremor = 0.006;
        for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
            p.viga("madeira", [x * 0.17, 0, z * 0.17], [x * 0.12, 0.74, z * 0.12], 0.05);
        }
        p.viga("madeira", [-0.15, 0.3, -0.15], [0.15, 0.3, 0.15], 0.025); p.viga("madeira", [0.15, 0.3, -0.15], [-0.15, 0.3, 0.15], 0.025);
        p.caixa("madeira", 0, 0, 0.34, 0.34, 0.72, 0.77, { s: 2 });
        for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) p.viga("madeira", [x * 0.14, 0.77, z * 0.14], [x * 0.14, 0.98, z * 0.14], 0.03);
        p.torno("palha", 0, 0, [[0.28, 0.96], [0.2, 1.0], [0.1, 1.12], [0.01, 1.26]], 4, { s: 1.2, ao: false });
        p.viga("madeira", [-0.07, 0, -0.18], [-0.07, 0.72, -0.15], 0.02); p.viga("madeira", [0.07, 0, -0.18], [0.07, 0.72, -0.15], 0.02);
        for (let i = 1; i < 7; i++) p.viga("madeira", [-0.07, i * 0.1, -0.17 + i * 0.004], [0.07, i * 0.1, -0.17 + i * 0.004], 0.014);
    });

    // ---- torre de pedra redonda, com bandeira da cor do reino ----
    for (const cor of ["red", "blue"]) fazer("torre_pedra_" + cor, 91, p => {
        const r = 0.2;
        p.torno("pedra", 0, 0, [[r * 1.18, 0], [r * 1.08, 0.1], [r, 0.2], [r, 0.78], [r * 1.22, 0.8], [r * 1.22, 0.9]], 10, { s: 1.5 });
        p.torno("telha", 0, 0, [[r * 1.4, 0.88], [r * 0.95, 1.0], [r * 0.45, 1.22], [0.01, 1.42]], 10, { s: 1.2, ao: false });
        p.caixa("escuro", 0, -r * 0.97, 0.05, 0.02, 0.4, 0.52, {});
        bandeira(p, cor, 0, 1.38, 0);
    });

    // ---- trecho de muralha de pedra com ameias (comprimento em x) ----
    fazer("muralha", 101, p => {
        p.caixa("pedra", 0, 0, 0.8, 0.12, 0, 0.34, { s: 1.5 });
        ameias(p, 0, 0, 0.8, 0.12, 0.34, 7);
    });
    // muralha com portão (para a frente do castelo)
    fazer("muralha_portao", 102, p => {
        for (const x of [-0.31, 0.31]) p.caixa("pedra", x, 0, 0.28, 0.12, 0, 0.34, { s: 1.5 });
        p.caixa("pedra", 0, 0, 0.36, 0.12, 0.28, 0.34, { s: 1.5 });
        ameias(p, -0.31, 0, 0.28, 0.12, 0.34, 3); ameias(p, 0.31, 0, 0.28, 0.12, 0.34, 3);
        p.poli("escuro", [p.pt(-0.18, 0, -0.065, 0), p.pt(0.18, 0, -0.065, 0), p.pt(0.18, 0.2, -0.065, 0), p.pt(0.1, 0.27, -0.065, 0), p.pt(-0.1, 0.27, -0.065, 0), p.pt(-0.18, 0.2, -0.065, 0)], p.pt(0, 0.1, 0.5, 0), { ao: false });
        p.poli("escuro", [p.pt(-0.18, 0, 0.065, 0), p.pt(-0.18, 0.2, 0.065, 0), p.pt(-0.1, 0.27, 0.065, 0), p.pt(0.1, 0.27, 0.065, 0), p.pt(0.18, 0.2, 0.065, 0), p.pt(0.18, 0, 0.065, 0)], p.pt(0, 0.1, -0.5, 0), { ao: false });
    });

    // ---- paliçada: troncos pontudos ----
    fazer("palicada", 111, p => {
        p.tremor = 0.01;
        for (let i = 0; i < 8; i++) {
            const x = -0.36 + i * 0.103, alt = 0.3 + 0.07 * (hash3(i, 3, 1, 5) + 0.5);
            p.torno("madeira", x, 0, [[0.045, 0], [0.045, alt], [0.018, alt + 0.06], [0.002, alt + 0.1]], 5, { s: 2 });
        }
        p.viga("madeira", [-0.4, 0.14, 0.05], [0.4, 0.14, 0.05], 0.025); p.viga("madeira", [-0.4, 0.26, 0.05], [0.4, 0.26, 0.05], 0.025);
    });

    // ---- poço de pedra com telhadinho ----
    fazer("poco", 121, p => {
        p.torno("pedra", 0, 0, [[0.14, 0], [0.14, 0.14], [0.1, 0.14], [0.1, 0.02]], 8, { s: 2 });
        p.torno("escuro", 0, 0, [[0.1, 0.12], [0.001, 0.12]], 8, { ao: false });
        for (const x of [-0.12, 0.12]) p.viga("madeira", [x, 0.1, 0], [x, 0.4, 0], 0.025);
        p.telhado("palha", 0, 0, 0.2, 0.18, 0.38, 0.5, { beiral: 0.05, s: 1.3, giro: Math.PI / 2 });
    });

    // ---- caixotes e barris ----
    fazer("caixotes", 131, p => {
        p.caixa("madeira", -0.06, 0, 0.14, 0.14, 0, 0.14, { giro: 0.3, s: 3 });
        p.caixa("madeira", 0.1, 0.02, 0.12, 0.12, 0, 0.12, { giro: -0.2, s: 3 });
        p.caixa("madeira", 0, 0.01, 0.1, 0.1, 0.14, 0.23, { giro: 0.7, s: 3 });
        p.torno("madeira", 0.0, -0.14, [[0.05, 0], [0.065, 0.07], [0.05, 0.15]], 7, { s: 3 });
    });

    // ---- barraca de feira com toldo da cor do reino ----
    for (const cor of ["red", "blue"]) fazer("banca_" + cor, 141, p => {
        for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) p.viga("madeira", [x * 0.15, 0, z * 0.1], [x * 0.15, x > 0 ? 0.28 : 0.28, z * 0.1], 0.025);
        p.caixa("madeira", 0, -0.08, 0.34, 0.1, 0.1, 0.15, { s: 2 });
        const t = "tecido_" + cor, A = p.pt(-0.2, 0.3, -0.14, 0), B = p.pt(0.2, 0.3, -0.14, 0), C = p.pt(0.2, 0.34, 0.12, 0), D = p.pt(-0.2, 0.34, 0.12, 0);
        p.poli(t, [A, B, C, D], p.pt(0, 0.1, 0, 0), { ao: false }); p.poli(t, [D, C, B, A], null, { ao: false });
        p.torno("palha", 0, 0.04, [[0.05, 0.15], [0.06, 0.2], [0.03, 0.24]], 6, { s: 2, y: 0 });
    });

    // ---- moinho: torre de pedra e pás de pano ----
    fazer("moinho", 151, p => {
        p.torno("pedra", 0, 0, [[0.26, 0], [0.2, 0.34], [0.15, 0.62]], 8, { s: 1.5 });
        p.torno("palha", 0, 0, [[0.2, 0.6], [0.11, 0.72], [0.01, 0.84]], 8, { s: 1.2, ao: false });
        porta(p, 0, -0.255, 0.09, 0.15);
        for (let i = 0; i < 4; i++) {
            const a = i * Math.PI / 2 + 0.4, cx = Math.cos(a), cy = Math.sin(a);
            p.viga("madeira", [0, 0.56, -0.17], [cx * 0.5, 0.56 + cy * 0.5, -0.2], 0.02);
            const A = p.pt(cx * 0.12 - cy * 0.07, 0.56 + cy * 0.12 + cx * 0.07, -0.205, 0), B = p.pt(cx * 0.5 - cy * 0.07, 0.56 + cy * 0.5 + cx * 0.07, -0.21, 0);
            const C = p.pt(cx * 0.5, 0.56 + cy * 0.5, -0.21, 0), D = p.pt(cx * 0.12, 0.56 + cy * 0.12, -0.205, 0);
            p.poli("reboco", [A, B, C, D], null, { ao: false, tinta: [1, 0.95, 0.85] }); p.poli("reboco", [D, C, B, A], null, { ao: false, tinta: [1, 0.95, 0.85] });
        }
    });

    // ---- castelo: muralha, quatro torres, torre de menagem, portão e bandeiras ----
    for (const cor of ["red", "blue"]) fazer("castelo_" + cor, 161, p => {
        const L = 0.8, Z = 0.72;                              // meia largura / meia profundidade do pátio
        p.aoAlt = 0.3;
        p.caixa("pedra", 0, Z, 2 * L, 0.13, 0, 0.42, { s: 1.4 }); ameias(p, 0, Z, 2 * L, 0.13, 0.42, 13);                // muralha de trás
        for (const x of [-L, L]) { p.caixa("pedra", x, 0, 0.13, 2 * Z, 0, 0.42, { s: 1.4 }); for (let i = 0; i < 7; i += 2) p.caixa("pedra", x, -Z + 0.1 + i * (2 * Z - 0.2) / 6, 0.13, 0.1, 0.42, 0.5, { s: 3 }); }
        for (const x of [-1, 1]) { p.caixa("pedra", x * 0.5, -Z, 0.62, 0.13, 0, 0.42, { s: 1.4 }); ameias(p, x * 0.5, -Z, 0.62, 0.13, 0.42, 5); }   // frente, com vão no meio
        // portaria
        p.caixa("pedra", 0, -Z, 0.38, 0.22, 0, 0.66, { s: 1.5 });
        p.caixa("pedra", 0, -Z, 0.46, 0.28, 0.66, 0.72, { s: 2 });
        ameias(p, 0, -Z, 0.46, 0.28, 0.72, 5, 0.075, 0.08);
        p.poli("escuro", [p.pt(-0.11, 0, -Z - 0.115, 0), p.pt(0.11, 0, -Z - 0.115, 0), p.pt(0.11, 0.3, -Z - 0.115, 0), p.pt(0.06, 0.38, -Z - 0.115, 0), p.pt(-0.06, 0.38, -Z - 0.115, 0), p.pt(-0.11, 0.3, -Z - 0.115, 0)], p.pt(0, 0.2, 0, 0), { ao: false });
        // torres dos cantos
        for (const [x, z] of [[-L, -Z], [L, -Z], [-L, Z], [L, Z]]) {
            p.torno("pedra", x, z, [[0.24, 0], [0.22, 0.12], [0.2, 0.2], [0.2, 0.78], [0.25, 0.8], [0.25, 0.9]], 9, { s: 1.5 });
            p.torno("telha", x, z, [[0.3, 0.88], [0.22, 1.0], [0.11, 1.22], [0.01, 1.44]], 9, { s: 1.2, ao: false });
            p.caixa("escuro", x, z - 0.2, 0.04, 0.02, 0.5, 0.64, {});
            bandeira(p, cor, x, 1.4, z, 0.18, 0.1);
        }
        // torre de menagem (o castelo "de verdade"), com um andar superior mais largo
        p.caixa("pedra", 0, 0.14, 0.7, 0.58, 0, 1.0, { s: 1.4 });
        p.caixa("pedra", 0, 0.14, 0.78, 0.66, 1.0, 1.1, { s: 2 });
        ameias(p, 0, 0.14 - 0.33, 0.78, 0.08, 1.1, 6, 0.08, 0.09); ameias(p, 0, 0.14 + 0.33, 0.78, 0.08, 1.1, 6, 0.08, 0.09);
        for (const x of [-0.39, 0.39]) ameias(p, x, 0.14, 0.08, 0.66, 1.1, 5, 0.08, 0.09, true);
        p.caixa("pedra", 0, 0.14, 0.34, 0.3, 1.1, 1.34, { s: 2 });
        p.telhado("telha", 0, 0.14, 0.34, 0.3, 1.33, 1.66, { beiral: 0.05, paredeMat: "pedra", s: 1.2, sobra: 0.03 });
        bandeira(p, cor, 0, 1.62, 0.14, 0.24, 0.13);
        // portal e janelas da menagem
        p.poli("escuro", [p.pt(-0.07, 0, -0.158, 0), p.pt(0.07, 0, -0.158, 0), p.pt(0.07, 0.2, -0.158, 0), p.pt(0, 0.28, -0.158, 0), p.pt(-0.07, 0.2, -0.158, 0)], p.pt(0, 0.2, 0.2, 0), { ao: false });
        for (const [x, y] of [[-0.2, 0.55], [0.2, 0.55], [0, 0.72], [-0.2, 0.86], [0.2, 0.86]]) p.caixa("escuro", x, 0.14 - 0.292, 0.05, 0.02, y, y + 0.12, {});
        // tecido pendurado na frente da menagem
        const t = "tecido_" + cor;
        p.poli(t, [p.pt(-0.1, 0.5, -0.158, 0), p.pt(0.1, 0.5, -0.158, 0), p.pt(0.1, 0.9, -0.158, 0), p.pt(0, 0.82, -0.158, 0), p.pt(-0.1, 0.9, -0.158, 0)].slice(0, 5).reverse(), p.pt(0, 0.7, 0.5, 0), { ao: false });
    });

    // ---- plantio: canteiro de terra lavrada com fileiras de plantas ----
    fazer("plantio", 181, p => {
        p.tremor = 0.006; p.aoAlt = 0.05;
        p.caixa("terra", 0, 0, 0.62, 0.5, 0, 0.035, { s: 2, tinta: [1.1, 0.9, 0.75] });
        for (let i = 0; i < 5; i++) {
            const z = -0.19 + i * 0.095;
            for (let j = 0; j < 6; j++) {
                const x = -0.24 + j * 0.096 + 0.01 * hash3(i, j, 1, 9);
                p.torno("folhagem", x, z, [[0.032, 0.03], [0.04, 0.07], [0.025, 0.115], [0.003, 0.13]], 5, { s: 1.5, tinta: [0.9 + 0.3 * (i % 2), 1.05, 0.7], ao: false });
            }
        }
        for (const x of [-0.32, 0.32]) for (const z of [-0.27, 0.27]) p.viga("madeira", [x, 0, z], [x, 0.1, z], 0.02);
    });

    // ---- celeiro: casa comprida de madeira com telhado de palha e portão grande ----
    fazer("celeiro", 191, p => {
        p.caixa("madeira", 0, 0, 0.62, 0.42, 0, 0.26, { s: 1.6 });
        p.telhado("palha", 0, 0, 0.62, 0.42, 0.26, 0.5, { beiral: 0.07, s: 1.3, giro: 0 });
        p.caixa("escuro", 0, -0.215, 0.2, 0.02, 0, 0.2, { s: 2 });
        p.viga("madeira", [-0.1, 0, -0.23], [0.1, 0.2, -0.23], 0.016); p.viga("madeira", [0.1, 0, -0.23], [-0.1, 0.2, -0.23], 0.016);
        p.torno("palha", 0.42, 0.05, [[0.12, 0], [0.14, 0.08], [0.1, 0.18], [0.01, 0.24]], 8, { irreg: 0.05, s: 1.3, ao: false });
    });

    // ---- serraria: telheiro aberto com cavalete, serra e pilha de toras ----
    fazer("serraria", 201, p => {
        p.tremor = 0.01;
        for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) p.viga("madeira", [x * 0.3, 0, z * 0.2], [x * 0.3, 0.34, z * 0.2], 0.04);
        p.telhado("palha", 0, 0, 0.74, 0.54, 0.34, 0.56, { beiral: 0.06, s: 1.3, giro: 0 });
        p.caixa("madeira", 0, 0, 0.5, 0.12, 0.12, 0.17, { s: 2 });                        // cavalete com a tora sendo serrada
        for (const x of [-0.2, 0.2]) p.viga("madeira", [x, 0, -0.07], [x, 0.14, 0.07], 0.03);
        p.viga("madeira", [-0.26, 0.2, 0], [0.26, 0.2, 0], 0.09);
        p.caixa("pedra", 0.05, 0.0, 0.1, 0.02, 0.2, 0.3, { s: 3, tinta: [0.8, 0.82, 0.9] });  // lâmina da serra
        for (let i = 0; i < 3; i++) for (let j = 0; j <= 2 - i; j++)                      // pilha de toras
            p.viga("madeira", [0.34 + 0.0, 0.05 + i * 0.09, -0.26 - (j + i * 0.5) * 0.1 + 0.1], [0.34 + 0.0, 0.05 + i * 0.09, 0.3 - (j + i * 0.5) * 0.1], 0.085);
        for (let i = 0; i < 4; i++) p.viga("madeira", [-0.45 + i * 0.03, 0.04, -0.3 - i * 0.02], [-0.18, 0.04, -0.28 - i * 0.07], 0.07);
    });

    // ---- mina: boca escorada com vigas, carrinho com minério e monte de pedra escura ----
    fazer("mina_boca", 211, p => {
        p.tremor = 0.02; p.aoAlt = 0.3;
        p.esfera("pedra", 0, 0, 0.3, 0.7, 0.62, 0.66, 9, 4, { meia: true, s: 0.6, irreg: 0.2, tinta: [0.85, 0.85, 0.92] });
        p.esfera("pedra", -0.5, 0, 0.06, 0.28, 0.26, 0.28, 8, 3, { meia: true, s: 1.1, irreg: 0.14 });
        for (const x of [-1, 1]) p.viga("madeira", [x * 0.22, 0, -0.42], [x * 0.22, 0.36, -0.42], 0.07);
        p.viga("madeira", [-0.27, 0.36, -0.42], [0.27, 0.36, -0.42], 0.075);
        p.viga("madeira", [-0.22, 0.25, -0.42], [-0.1, 0.36, -0.42], 0.04); p.viga("madeira", [0.22, 0.25, -0.42], [0.1, 0.36, -0.42], 0.04);
        p.caixa("escuro", 0, -0.405, 0.38, 0.03, 0, 0.33, { s: 2 });
        // trilho de madeira saindo da boca
        for (const x of [-0.06, 0.06]) p.viga("madeira", [x, 0.015, -0.45], [x, 0.015, -0.95], 0.02);
        for (let i = 0; i < 5; i++) p.caixa("madeira", 0, -0.5 - i * 0.1, 0.2, 0.025, 0.0, 0.02, { s: 2 });
        // carrinho
        p.caixa("madeira", 0, -0.78, 0.15, 0.17, 0.05, 0.14, { s: 2 });
        p.esfera("pedra", 0, 0.1, -0.78, 0.07, 0.05, 0.07, 6, 3, { meia: true, tinta: [0.45, 0.42, 0.45], s: 1 });
        for (const x of [-0.085, 0.085]) for (const z of [-0.84, -0.72]) p.torno("pedra", x, z, [[0.035, 0.0], [0.035, 0.015]], 6, { s: 2, y: 0.03 });
    });

    // ---- entrada de caverna: monte de pedra com um portal escuro e o caminho de terra até ele ----
    fazer("caverna_boca", 171, p => {
        p.tremor = 0.02; p.aoAlt = 0.3;
        p.esfera("pedra", 0, 0, 0.32, 0.72, 0.66, 0.72, 9, 4, { meia: true, s: 0.6, irreg: 0.2 });
        p.esfera("pedra", -0.52, 0, 0.05, 0.3, 0.3, 0.3, 8, 3, { meia: true, s: 1.1, irreg: 0.14 });
        p.esfera("pedra", 0.54, 0, 0.12, 0.26, 0.24, 0.26, 8, 3, { meia: true, s: 1.1, irreg: 0.14 });
        p.esfera("pedra", 0.1, 0, 0.78, 0.4, 0.5, 0.4, 7, 3, { meia: true, s: 0.6, irreg: 0.22 });
        // portal: duas ombreiras, verga e o vão escuro, com camadas cada vez mais fundas
        for (const x of [-1, 1]) p.caixa("pedra", x * 0.27, -0.47, 0.13, 0.14, 0, 0.36, { giro: x * 0.12, s: 1.5 });
        p.caixa("pedra", 0, -0.47, 0.7, 0.15, 0.34, 0.44, { s: 1.5 });
        const camadas = [[0.4, 0.34, -0.405, [0.09, 0.07, 0.06]], [0.3, 0.28, -0.39, [0.05, 0.04, 0.035]], [0.2, 0.22, -0.375, [0.02, 0.016, 0.014]]];
        for (const [w, h, z, c] of camadas) {
            const tinta = c, pts = [];
            for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI; pts.push(p.pt(Math.cos(a) * w / 2, 0.005 + Math.sin(a) * h * 0.55 + (h * 0.45) * (i > 0 && i < 8 ? 1 : 0), z, 0)); }
            const g = p.grupo("escuro"), base = g.pos.length / 3;
            for (const q of pts) { g.pos.push(q[0], q[1], q[2]); g.nor.push(0, 0, -1); g.uv.push(0, 0); g.col.push(tinta[0] * 6, tinta[1] * 6, tinta[2] * 6, 1); }
            for (let i = 1; i < pts.length - 1; i++) g.ind.push(base, base + i, base + i + 1);
        }
        p.poli("terra", [p.pt(-0.18, 0.008, -0.42, 0), p.pt(0.18, 0.008, -0.42, 0), p.pt(0.3, 0.008, -0.86, 0), p.pt(-0.3, 0.008, -0.86, 0)], p.pt(0, -1, -0.6, 0), { ao: false });
    });

    // ---- árvores ----
    // pinheiro: tronco fino e andares de copa com bordas irregulares
    fazer("tree_single_A", 201, p => {
        p.tremor = 0.012; p.aoAlt = 0.5;
        p.torno("madeira", 0, 0, [[0.05, 0], [0.04, 0.25]], 5, { s: 2.5 });
        const verdes = [[0.7, 0.85, 0.7], [0.78, 0.92, 0.72], [0.86, 1.0, 0.78], [0.94, 1.08, 0.82], [1.0, 1.14, 0.84]];
        for (let i = 0; i < 5; i++) {
            const r = 0.3 * (1 - i * 0.16), y0 = 0.18 + i * 0.2;
            p.torno("folhagem", 0, 0, [[r, y0], [r * 0.55, y0 + 0.2], [0.004, y0 + 0.38]], 8, { s: 1.5, irreg: 0.18, tinta: verdes[i], ao: false });
        }
    });
    // folhosa: tronco com copa feita de bolas de folhas
    fazer("tree_single_B", 211, p => {
        p.tremor = 0.012;
        p.torno("madeira", 0, 0, [[0.06, 0], [0.045, 0.3], [0.035, 0.46]], 5, { s: 2.5 });
        p.viga("madeira", [0, 0.34, 0], [0.12, 0.56, 0.04], 0.035); p.viga("madeira", [0, 0.34, 0], [-0.1, 0.55, -0.05], 0.03);
        const bolas = [[0, 0.68, 0, 0.3, 0.26, 0.3, [1, 1.12, 0.84]], [0.2, 0.54, 0.04, 0.2, 0.17, 0.2, [0.86, 0.98, 0.75]], [-0.18, 0.55, -0.06, 0.2, 0.17, 0.2, [0.82, 0.95, 0.72]],
            [0.02, 0.5, 0.2, 0.18, 0.15, 0.17, [0.78, 0.9, 0.7]], [-0.02, 0.86, 0.04, 0.2, 0.17, 0.2, [1.08, 1.2, 0.86]], [0.1, 0.52, -0.2, 0.16, 0.14, 0.16, [0.8, 0.9, 0.7]]];
        for (const [x, y, z, rx, ry, rz, tinta] of bolas) p.esfera("folhagem", x, y, z, rx, ry, rz, 8, 4, { s: 1.4, tinta, irreg: 0.12, ao: false });
    });

    return pecas;
}
