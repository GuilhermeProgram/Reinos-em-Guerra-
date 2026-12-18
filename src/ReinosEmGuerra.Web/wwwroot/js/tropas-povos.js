// Peças que fazem cada povo e cada papel parecerem diferentes (além da cor): cabelo, chapéu, barba,
// carga (o que cada um carrega nas costas e no ombro) e ferramentas. Tudo feito por código, em cima da
// cabeça e do corpo que já existem. Baseado na pesquisa histórica do guia "Como cada povo carregava,
// construía e se vestia": sarcina na furca (Roma), tranças e chapéu de feltro (Mongólia),
// coque cônico, capuz e vara de dois cestos (China).

const V = (x, y, z) => new BABYLON.Vector3(x, y, z);
const PI = Math.PI;

function pbr(scene, nome, cor, { metal = 0, rug = 0.9, dupla = false } = {}) {
    const m = new BABYLON.PBRMaterial("proc:" + nome, scene);
    m.albedoColor = BABYLON.Color3.FromHexString(cor).toLinearSpace(); m.metallic = metal; m.roughness = rug;
    if (dupla) { m.backFaceCulling = false; m.twoSidedLighting = true; }
    return m;
}

function novo(scene, nome) {
    const suporte = new BABYLON.TransformNode(nome, scene);
    const partes = [], mats = [];
    const parte = (m, mat, pai = suporte) => { m.material = mat; m.parent = pai; m.isPickable = false; partes.push(m); if (!mats.includes(mat)) mats.push(mat); return m; };
    return { suporte, partes, mats, parte };
}

// ------------------------------------------------------------------ cabeça ------------------------------------------------
// Referencial: origem no centro do aro (logo acima das sobrancelhas), y para cima, x de lado, z para a frente do rosto.
// g = medidas da cabeça (largura, fundura, altura do aro ao topo, e = 3% da altura da cabeça, raio(n) = cabelo, nasal).

/** Ponto na superfície do crânio: az = ângulo (0 = frente), y = altura em relação ao aro, k = folga. */
function cranio(g, az, y, k = 1.05) {
    const H = g.e / 0.03, yy = Math.min(y, g.altura * 0.985);
    const s = yy > 0 ? Math.sqrt(Math.max(0.02, 1 - (yy / g.altura) ** 2)) : 1 - Math.min(0.12, -yy / (H * 3));
    const n = [Math.sin(az) * s, Math.max(0, yy) / g.altura, Math.cos(az) * s];
    const nn = Math.hypot(...n) || 1;
    const r = Math.min(1.12, g.raio(n.map(v => v / nn))) * k;
    return V(Math.sin(az) * s * r * g.largura / 2, yy, Math.cos(az) * s * r * g.fundura / 2);
}

/** Faixa de cabelo ou pano colada ao crânio entre duas alturas e dois ângulos. */
function faixa(scene, nome, g, { az0, az1, y0, y1, k = 1.06, linhas = 5, colunas = 14 }) {
    const caminhos = [];
    for (let j = 0; j <= linhas; j++) {
        const y = y0 + (y1 - y0) * j / linhas, c = [];
        for (let i = 0; i <= colunas; i++) c.push(cranio(g, az0 + (az1 - az0) * i / colunas, y, k));
        caminhos.push(c);
    }
    return BABYLON.MeshBuilder.CreateRibbon(nome, { pathArray: caminhos, sideOrientation: BABYLON.Mesh.DOUBLESIDE }, g.scene);
}

/** Cúpula de cabelo, boné ou capuz: a borda de baixo muda com o ângulo (alta na testa, baixa na nuca). */
function cupula(scene, nome, g, { k = 1.06, borda = () => 0, passos = 7, lado = 28, ruido = 0 }) {
    const pos = [], idx = [];
    for (let j = 0; j <= passos; j++) for (let i = 0; i < lado; i++) {
        const az = i / lado * PI * 2, f = j / passos;
        const b = borda(az), y = b + (g.altura * 0.985 - b) * Math.sin(f * PI / 2);
        const jit = ruido ? 1 + ruido * Math.sin(az * 5.3 + j * 1.7) * (1 - f) : 1;
        const p = cranio(g, az, y, k * jit);
        pos.push(p.x, p.y, p.z);
    }
    for (let j = 0; j < passos; j++) for (let i = 0; i < lado; i++) {
        const A = j * lado + i, B = j * lado + (i + 1) % lado, C = (j + 1) * lado + i, D = (j + 1) * lado + (i + 1) % lado;
        idx.push(A, C, B, B, C, D);
    }
    const m = new BABYLON.Mesh(nome, scene);
    const vd = new BABYLON.VertexData(); vd.positions = pos; vd.indices = idx;
    const nor = []; BABYLON.VertexData.ComputeNormals(pos, idx, nor); vd.normals = nor; vd.applyToMesh(m);
    return m;
}

const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const dist = az => Math.abs(Math.atan2(Math.sin(az), Math.cos(az)));   // distância de 0 a PI

/** Mecha trançada: contas alternadas ao longo de um caminho, com um laço de pano no fim. */
function trança(scene, g, parte, mat, laco, caminho, raio) {
    const n = caminho.length;
    caminho.forEach((p, i) => {
        const d = BABYLON.MeshBuilder.CreateSphere("trança" + i, { diameterX: raio * 2 * (1 - 0.05 * i), diameterY: raio * 2.1, diameterZ: raio * 1.8 * (1 - 0.05 * i), segments: 5 }, scene);
        d.position = p.add(V((i % 2 ? 1 : -1) * raio * 0.25, 0, 0)); parte(d, mat);
    });
    const fim = caminho[n - 1];
    const t = BABYLON.MeshBuilder.CreateTorus("trança_laco", { diameter: raio * 2.0, thickness: raio * 0.7, tessellation: 8 }, scene);
    t.position = fim.add(V(0, raio * 0.4, 0)); parte(t, laco);
}

export const CABECA = {
    // Roma, cabelo curto e repicado na testa (rosto barbeado, como o soldado e o cidadão)
    cabelo_curto(scene, g, nome, o = {}) {
        const { suporte, partes, mats, parte } = novo(scene, nome);
        const H = g.e / 0.03, cabelo = pbr(scene, "cabelo", "#2a1b12", { rug: 1 });
        parte(cupula(scene, nome + "_cabelo", g, { k: 1.06, ruido: 0.025, borda: az => H * (0.05 - 0.36 * suave(0.5, 2.0, dist(az)) - 0.05 * suave(2.3, 3.14, dist(az))) }), cabelo);
        return { suporte, partes, mats };
    },
    // Mongólia: coroa raspada, franja até as sobrancelhas, cabelo comprido dos lados e de trás preso em duas tranças
    trancas(scene, g, nome, o = {}) {
        const { suporte, partes, mats, parte } = novo(scene, nome);
        const H = g.e / 0.03, cabelo = pbr(scene, "cabelo", "#120e0c", { rug: 1, dupla: true }), laco = pbr(scene, "laco", "#808080", { rug: 0.8 });
        g.scene = scene;
        parte(faixa(scene, nome + "_franja", g, { az0: -0.95, az1: 0.95, y0: H * 0.07, y1: -H * 0.01, k: 1.07, linhas: 3, colunas: 8 }), cabelo);
        parte(faixa(scene, nome + "_lados", g, { az0: 0.95, az1: PI * 2 - 0.95, y0: H * 0.16, y1: -H * 0.3, k: 1.06, linhas: 4, colunas: 16 }), cabelo);
        for (const lado of [-1, 1]) {
            const x = lado * g.largura * 0.5 * 1.06, c = [];
            for (let i = 0; i < 8; i++) c.push(V(x * (1 + 0.02 * i), -H * 0.35 - i * H * 0.14, -g.fundura * 0.12 + i * H * 0.01));
            trança(scene, g, parte, cabelo, laco, c, H * 0.07);
        }
        return { suporte, partes, mats };
    },
    // China, infantaria: coque cônico do lado direito preso por uma faixa e uma corda de cabelo
    coque_conico(scene, g, nome, o = {}) {
        const { suporte, partes, mats, parte } = novo(scene, nome);
        const H = g.e / 0.03, cabelo = pbr(scene, "cabelo", "#0e0c0b", { rug: 1 }), faixaM = pbr(scene, "faixa", "#a8352a", { rug: 0.8 });
        g.scene = scene;
        parte(cupula(scene, nome + "_cabelo", g, { k: 1.05, borda: az => H * (0.05 - 0.2 * suave(0.6, 2.0, dist(az))) }), cabelo);
        const bun = BABYLON.MeshBuilder.CreateCylinder(nome + "_coque", { diameterBottom: H * 0.24, diameterTop: H * 0.07, height: H * 0.34, tessellation: 7 }, scene);
        bun.position = V(g.largura * 0.22, g.altura * 0.98 + H * 0.1, g.fundura * 0.05); bun.rotation.z = -0.5; parte(bun, cabelo);
        const t = BABYLON.MeshBuilder.CreateTorus(nome + "_faixa", { diameter: g.largura * 1.07, thickness: H * 0.05, tessellation: 20 }, scene);
        t.position.y = H * 0.1; t.scaling.z = g.fundura / g.largura * 1.02; parte(t, faixaM);
        return { suporte, partes, mats };
    },
    // China, oficiais e cavalaria: coque chato e retangular na nuca
    coque_chato(scene, g, nome, o = {}) {
        const { suporte, partes, mats, parte } = novo(scene, nome);
        const H = g.e / 0.03, cabelo = pbr(scene, "cabelo", "#0e0c0b", { rug: 1 });
        parte(cupula(scene, nome + "_cabelo", g, { k: 1.05, borda: az => H * (0.05 - 0.22 * suave(0.6, 2.0, dist(az))) }), cabelo);
        const b = BABYLON.MeshBuilder.CreateBox(nome + "_coque", { width: g.largura * 0.5, height: H * 0.2, depth: g.fundura * 0.3 }, scene);
        b.position = V(0, g.altura * 0.45, -g.fundura * 0.62); parte(b, cabelo);
        return { suporte, partes, mats };
    },
    // China: bigode em "8" (pontas caídas) e um tufo no queixo
    bigode8(scene, g, nome, o = {}) {
        const { suporte, partes, mats, parte } = novo(scene, nome);
        const H = g.e / 0.03, pelo = pbr(scene, "cabelo", "#0e0c0b", { rug: 1 });
        const n = g.nasal[1], z = n.z - H * 0.02, y = n.y - H * 0.1;
        for (const lado of [-1, 1]) {
            const t = BABYLON.MeshBuilder.CreateTube(nome + "_bigode" + lado, { path: [V(lado * H * 0.02, y, z), V(lado * H * 0.14, y - H * 0.03, z - H * 0.04), V(lado * H * 0.23, y - H * 0.12, z - H * 0.1)], radius: H * 0.028, tessellation: 5 }, scene);
            parte(t, pelo);
        }
        const tufo = BABYLON.MeshBuilder.CreateCylinder(nome + "_tufo", { diameterTop: H * 0.12, diameterBottom: H * 0.03, height: H * 0.16, tessellation: 5 }, scene);
        tufo.position = V(0, n.y - H * 0.4, z - H * 0.12); parte(tufo, pelo);
        return { suporte, partes, mats };
    },
    // Mongólia: bigode ralo e cavanhaque fino
    bigode_fino(scene, g, nome, o = {}) {
        const { suporte, partes, mats, parte } = novo(scene, nome);
        const H = g.e / 0.03, pelo = pbr(scene, "cabelo", "#120e0c", { rug: 1 });
        const n = g.nasal[1], z = n.z - H * 0.02, y = n.y - H * 0.1;
        for (const lado of [-1, 1]) parte(BABYLON.MeshBuilder.CreateTube(nome + "_bigode" + lado, { path: [V(lado * H * 0.02, y, z), V(lado * H * 0.15, y - H * 0.05, z - H * 0.05)], radius: H * 0.02, tessellation: 4 }, scene), pelo);
        const tufo = BABYLON.MeshBuilder.CreateCylinder(nome + "_tufo", { diameterTop: H * 0.08, diameterBottom: H * 0.02, height: H * 0.22, tessellation: 4 }, scene);
        tufo.position = V(0, n.y - H * 0.42, z - H * 0.13); parte(tufo, pelo);
        return { suporte, partes, mats };
    },
    // Roma, trabalhador: gorro de feltro (pileus)
    pileus(scene, g, nome, o = {}) {
        const { suporte, partes, mats, parte } = novo(scene, nome);
        const H = g.e / 0.03, feltro = pbr(scene, "feltro", "#8a7a5a", { rug: 1 });
        parte(cupula(scene, nome + "_gorro", g, { k: 1.1, borda: az => H * 0.02 - H * 0.03 * suave(1.2, 3, dist(az)), passos: 7 }), feltro);
        const ponta = BABYLON.MeshBuilder.CreateSphere(nome + "_ponta", { diameter: H * 0.14, segments: 5 }, scene);
        ponta.position = V(0, g.altura * 1.04, -g.fundura * 0.08); parte(ponta, feltro);
        return { suporte, partes, mats };
    },
    // China, lavrador e construtor: chapéu cônico de palha
    chapeu_palha(scene, g, nome, o = {}) {
        const { suporte, partes, mats, parte } = novo(scene, nome);
        const H = g.e / 0.03, palha = pbr(scene, "palha", "#b99b57", { rug: 1, dupla: true });
        const cone = BABYLON.MeshBuilder.CreateCylinder(nome + "_cone", { diameterTop: H * 0.04, diameterBottom: g.largura * 2.0, height: H * 0.5, tessellation: 18 }, scene);
        cone.position.y = g.altura * 0.8; parte(cone, palha);
        const aro = BABYLON.MeshBuilder.CreateTorus(nome + "_aro", { diameter: g.largura * 1.95, thickness: H * 0.025, tessellation: 24 }, scene);
        aro.position.y = g.altura * 0.8 - H * 0.25; parte(aro, pbr(scene, "palha_aro", "#8f7740", { rug: 1 }));
        return { suporte, partes, mats };
    },
    // Mongólia: chapéu cônico de feltro com borda de pele, abas para as orelhas e a frente virada para cima
    chapeu_feltro(scene, g, nome, o = {}) {
        const { suporte, partes, mats, parte } = novo(scene, nome);
        const H = g.e / 0.03, feltro = pbr(scene, "feltro", "#b09a6a", { rug: 1 }), pele = pbr(scene, "peles", "#5a4630", { rug: 1 });
        const cone = BABYLON.MeshBuilder.CreateCylinder(nome + "_cone", { diameterTop: H * 0.1, diameterBottom: g.largura * 1.14, height: H * 0.6, tessellation: 14 }, scene);
        cone.position.y = g.altura * 0.55; parte(cone, feltro);
        const borda = BABYLON.MeshBuilder.CreateTorus(nome + "_borda", { diameter: g.largura * 1.12, thickness: H * 0.11, tessellation: 18 }, scene);
        borda.position.y = g.altura * 0.55 - H * 0.28; borda.scaling.z = g.fundura / g.largura * 1.04; parte(borda, pele);
        for (const lado of [-1, 1]) {
            const aba = BABYLON.MeshBuilder.CreateBox(nome + "_aba" + lado, { width: H * 0.07, height: H * 0.34, depth: H * 0.28 }, scene);
            aba.position = V(lado * (g.largura * 0.56), -H * 0.02, -g.fundura * 0.02); aba.rotation.z = lado * 0.12; parte(aba, pele);
        }
        const frente = BABYLON.MeshBuilder.CreateBox(nome + "_frente", { width: g.largura * 0.6, height: H * 0.09, depth: H * 0.12 }, scene);
        frente.position = V(0, g.altura * 0.55 - H * 0.2, g.fundura * 0.54); frente.rotation.x = -0.5; parte(frente, pele);
        return { suporte, partes, mats };
    },
    // China, infantaria: capuz de pano sobre o coque (vermelho no exército Qin)
    capuz(scene, g, nome, o = {}) {
        const { suporte, partes, mats, parte } = novo(scene, nome);
        const H = g.e / 0.03, pano = pbr(scene, "capuz", "#b3392a", { rug: 0.9, dupla: true });
        parte(cupula(scene, nome + "_capuz", g, { k: 1.1, borda: az => H * (0.04 - 0.15 * suave(0.6, 2.2, dist(az))) }), pano);
        const bun = BABYLON.MeshBuilder.CreateCylinder(nome + "_coque", { diameterBottom: H * 0.28, diameterTop: H * 0.1, height: H * 0.32, tessellation: 7 }, scene);
        bun.position = V(g.largura * 0.22, g.altura * 0.98 + H * 0.1, g.fundura * 0.05); bun.rotation.z = -0.5; parte(bun, pano);
        return { suporte, partes, mats };
    },
    // China, funcionário letrado: gorro baixo preto com a placa comprida (guan) e as fitas
    guan(scene, g, nome, o = {}) {
        const { suporte, partes, mats, parte } = novo(scene, nome);
        const H = g.e / 0.03, preto = pbr(scene, "guan", "#1c1a19", { rug: 0.8, dupla: true });
        parte(cupula(scene, nome + "_gorro", g, { k: 1.08, borda: az => H * (0.04 - 0.1 * suave(0.6, 2.2, dist(az))) }), preto);
        const placa = BABYLON.MeshBuilder.CreateBox(nome + "_placa", { width: g.largura * 0.5, height: H * 0.035, depth: g.fundura * 1.15 }, scene);
        placa.position = V(0, g.altura * 1.02 + H * 0.03, -g.fundura * 0.06); parte(placa, preto);
        for (const lado of [-1, 1]) {
            const fita = BABYLON.MeshBuilder.CreateTube(nome + "_fita" + lado, { path: [V(lado * g.largura * 0.52, H * 0.05, g.fundura * 0.15), V(lado * g.largura * 0.5, -H * 0.3, g.fundura * 0.2), V(lado * g.largura * 0.12, -H * 0.62, g.fundura * 0.3)], radius: H * 0.014, tessellation: 4 }, scene);
            parte(fita, preto);
        }
        return { suporte, partes, mats };
    },
    // Roma, cidadão e cientista: cabelo curto penteado para a frente, mais cheio
    cabelo_cheio(scene, g, nome, o = {}) {
        const { suporte, partes, mats, parte } = novo(scene, nome);
        const H = g.e / 0.03, cabelo = pbr(scene, "cabelo", "#2a1b12", { rug: 1 });
        parte(cupula(scene, nome + "_cabelo", g, { k: 1.09, ruido: 0.04, borda: az => H * (0.08 - 0.46 * suave(0.5, 2.0, dist(az)) - 0.08 * suave(2.3, 3.14, dist(az))) }), cabelo);
        return { suporte, partes, mats };
    },
};

// ------------------------------------------------------------------ carga (corpo) -----------------------------------------
// Referencial: alt = distância do quadril à cabeça; x = direita, y = cima, z = frente, em frações de alt, a partir do osso.

function carga(ctx, nome, osso, { x = 0, y = 0, z = 0 }, montar) {
    const { scene, nos, pos, direita, cima, frente, corpo } = ctx;
    const alt = pos("Head").subtract(pos("Hips")).length();
    const suporte = new BABYLON.TransformNode(nome, scene);
    const partes = [], mats = [];
    const parte = (m, mat, pai = suporte) => { m.material = mat; m.parent = pai; m.isPickable = false; partes.push(m); if (!mats.includes(mat)) mats.push(mat); return m; };
    montar({ scene, alt, parte, suporte, V });
    suporte.rotationQuaternion = BABYLON.Quaternion.RotationQuaternionFromAxis(direita, cima, frente);
    suporte.scaling = V(ctx.escala ?? 1, ctx.escala ?? 1, ctx.escala ?? 1);
    suporte.position = pos(osso).add(direita.scale(x * alt)).add(cima.scale(y * alt)).add(frente.scale(z * alt));
    suporte.setParent(nos.get(osso));
    for (const m of partes) corpo.meshes.push(m);
    corpo.materials.push(...mats);
    corpo.transformNodes.push(suporte);
}

const cil = (scene, nome, d, h, dTopo = d, seg = 8) => BABYLON.MeshBuilder.CreateCylinder(nome, { diameterBottom: d, diameterTop: dTopo, height: h, tessellation: seg }, scene);
const tubo = (scene, nome, caminho, r, seg = 5) => BABYLON.MeshBuilder.CreateTube(nome, { path: caminho, radius: r, tessellation: seg }, scene);

/** Aponta um cilindro (eixo y) na direção d. */
function apontar(m, d) {
    const q = new BABYLON.Quaternion();
    BABYLON.Quaternion.FromUnitVectorsToRef(V(0, 1, 0), d.normalize(), q);
    m.rotationQuaternion = q;
}

export const CARGAS = {
    // Roma: a furca no ombro com a sarcina pendurada atrás (saco, rolo de capa, panela, pá e cesto), como na Coluna de Trajano
    furca_sarcina(ctx) {
        carga(ctx, "furca", "Chest", { x: 0.1, y: 0.34, z: -0.04 }, ({ scene, alt, parte, suporte }) => {
            const madeira = pbr(scene, "madeira", "#6b4423", { rug: 0.8 }), saco = pbr(scene, "saco", "#8a7048", { rug: 1 }), capa = pbr(scene, "capa", "#8a3b2c", { rug: 1 });
            const ferro = pbr(scene, "ferro", "#4a4d51", { metal: 0.4, rug: 0.5 }), couro = pbr(scene, "couro", "#4a3320", { rug: 0.9 });
            const d = V(0, -0.38, -1).normalize();
            const vara = parte(cil(scene, "furca_vara", alt * 0.028, alt * 1.15), madeira); vara.position = d.scale(alt * 0.12); apontar(vara, d);
            const fim = d.scale(alt * 0.62);
            const s = parte(BABYLON.MeshBuilder.CreateSphere("furca_saco", { diameterX: alt * 0.34, diameterY: alt * 0.3, diameterZ: alt * 0.32, segments: 6 }, scene), saco); s.position = fim.add(V(0, -alt * 0.06, 0));
            const r = parte(cil(scene, "furca_rolo", alt * 0.12, alt * 0.4), capa); r.rotation.z = PI / 2; r.position = fim.add(V(0, alt * 0.1, -alt * 0.05));
            const p = parte(BABYLON.MeshBuilder.CreateSphere("furca_panela", { diameter: alt * 0.14, segments: 5 }, scene), ferro); p.position = fim.add(V(alt * 0.17, -alt * 0.17, 0));
            const cabo = parte(cil(scene, "furca_pa", alt * 0.02, alt * 0.75), madeira); cabo.position = fim.add(V(-alt * 0.17, -alt * 0.05, alt * 0.02)); cabo.rotation.x = -0.3;
            const lamina = parte(BABYLON.MeshBuilder.CreateBox("furca_lamina", { width: alt * 0.1, height: alt * 0.13, depth: alt * 0.014 }, scene), ferro); lamina.position = fim.add(V(-alt * 0.17, -alt * 0.45, alt * 0.1)); lamina.rotation.x = -0.3;
            const cesto = parte(cil(scene, "furca_cesto", alt * 0.15, alt * 0.12, alt * 0.19, 8), pbr(scene, "vime", "#b08a4a", { rug: 1 })); cesto.position = fim.add(V(alt * 0.2, alt * 0.06, alt * 0.04));
            const tira = parte(tubo(scene, "furca_tira", [V(alt * 0.08, alt * 0.02, alt * 0.03), V(alt * 0.02, -alt * 0.1, alt * 0.0)], alt * 0.008), couro); tira.parent = suporte;
        });
    },
    // cesto de vime nas costas, preso por duas alças, com terra, tijolos ou sementes (construtor romano, colono)
    cesto_costas(ctx, o = {}) {
        carga(ctx, "cesto", "Chest", { x: 0, y: 0.04, z: -0.27 }, ({ scene, alt, parte, suporte }) => {
            const vime = pbr(scene, "vime", o.cor ?? "#b08a4a", { rug: 1 }), couro = pbr(scene, "couro", "#4a3320", { rug: 0.9 }), carga_ = pbr(scene, "carga", o.carga ?? "#6b5238", { rug: 1 });
            const cesto = parte(cil(scene, "cesto_corpo", alt * 0.26, alt * 0.36, alt * 0.36, 9), vime); cesto.position.y = alt * 0.02;
            for (const y of [-0.1, 0.02, 0.14]) { const aro = parte(BABYLON.MeshBuilder.CreateTorus("cesto_aro" + y, { diameter: alt * (0.31 + (y + 0.1) * 0.2), thickness: alt * 0.014, tessellation: 12 }, scene), couro); aro.position.y = alt * y; }
            const m = parte(BABYLON.MeshBuilder.CreateSphere("cesto_carga", { diameterX: alt * 0.34, diameterY: alt * 0.24, diameterZ: alt * 0.34, segments: 6 }, scene), carga_); m.position.y = alt * 0.2;
            for (const lado of [-1, 1]) parte(tubo(scene, "cesto_alca" + lado, [V(lado * alt * 0.1, alt * 0.12, alt * 0.1), V(lado * alt * 0.13, alt * 0.31, alt * 0.24), V(lado * alt * 0.14, alt * 0.2, alt * 0.38), V(lado * alt * 0.1, -alt * 0.12, alt * 0.38)], alt * 0.012), couro);
        });
    },
    // China: a vara de carregar no ombro com dois cestos pendurados por cordas
    vara_dois_cestos(ctx, o = {}) {
        carga(ctx, "vara", "Chest", { x: 0, y: 0.31, z: -0.01 }, ({ scene, alt, parte }) => {
            const bambu = pbr(scene, "bambu", "#a3893f", { rug: 0.7 }), corda = pbr(scene, "corda", "#6a5230", { rug: 1 }), vime = pbr(scene, "vime", "#b99b57", { rug: 1 });
            const verde = pbr(scene, "muda", "#5e8a3a", { rug: 1 }), terra = pbr(scene, "terra", "#6b5238", { rug: 1 });
            const vara = parte(cil(scene, "vara_pau", alt * 0.032, alt * 1.4), bambu); vara.rotation.z = PI / 2; vara.rotation.y = 0;
            for (const [lado, conteudo] of [[-1, o.a ?? "muda"], [1, o.b ?? "terra"]]) {
                const x = lado * alt * 0.62;
                parte(tubo(scene, "vara_corda" + lado, [V(x, 0, 0), V(x * 1.0, -alt * 0.4, 0)], alt * 0.008, 4), corda);
                const cesto = parte(cil(scene, "vara_cesto" + lado, alt * 0.22, alt * 0.17, alt * 0.3, 9), vime); cesto.position = V(x, -alt * 0.46, 0);
                const c = parte(BABYLON.MeshBuilder.CreateSphere("vara_carga" + lado, { diameterX: alt * 0.28, diameterY: alt * (conteudo === "muda" ? 0.2 : 0.14), diameterZ: alt * 0.28, segments: 5 }, scene), conteudo === "muda" ? verde : terra); c.position = V(x, -alt * 0.4, 0);
                if (conteudo === "muda") for (let i = 0; i < 4; i++) { const f = parte(cil(scene, "vara_muda" + lado + i, alt * 0.06, alt * 0.16, alt * 0.005, 5), verde); f.position = V(x + (i - 1.5) * alt * 0.06, -alt * 0.32, (i % 2 ? 1 : -1) * alt * 0.03); }
            }
        });
    },
    // Mongólia: o rolo de feltro da tenda (ger) com as varas, preso nas costas
    rolo_feltro(ctx) {
        carga(ctx, "feltro", "Chest", { x: 0, y: 0.3, z: -0.25 }, ({ scene, alt, parte }) => {
            const feltro = pbr(scene, "feltro", "#d8cdb0", { rug: 1 }), couro = pbr(scene, "couro", "#4a3320", { rug: 0.9 }), vara = pbr(scene, "vara", "#7d5a35", { rug: 0.8 });
            const rolo = parte(cil(scene, "feltro_rolo", alt * 0.2, alt * 0.62, alt * 0.2, 10), feltro); rolo.rotation.z = PI / 2;
            for (const x of [-0.18, 0.18]) { const t = parte(BABYLON.MeshBuilder.CreateTorus("feltro_laco" + x, { diameter: alt * 0.22, thickness: alt * 0.025, tessellation: 10 }, scene), couro); t.position.x = alt * x; t.rotation.y = PI / 2; }
            for (let i = 0; i < 5; i++) { const v = parte(cil(scene, "feltro_vara" + i, alt * 0.02, alt * 0.8), vara); const a = (i - 2) * 0.16; v.position = V((i - 2) * alt * 0.07, alt * 0.12, -alt * 0.02); v.rotation.x = -0.35; v.rotation.z = -a; }
        });
    },
    // Mongólia: odre de couro no quadril e a aljava com o arco curto nas costas
    odre(ctx) {
        carga(ctx, "odre", "Hips", { x: 0.22, y: 0.0, z: 0.0 }, ({ scene, alt, parte }) => {
            const pele = pbr(scene, "odre", "#8a6a44", { rug: 0.9 }), couro = pbr(scene, "couro", "#4a3320", { rug: 0.9 });
            const o = parte(BABYLON.MeshBuilder.CreateSphere("odre_corpo", { diameterX: alt * 0.16, diameterY: alt * 0.26, diameterZ: alt * 0.14, segments: 6 }, scene), pele); o.position.y = -alt * 0.12;
            const g = parte(cil(scene, "odre_gargalo", alt * 0.05, alt * 0.07, alt * 0.035, 6), couro); g.position.y = alt * 0.04;
            parte(tubo(scene, "odre_tira", [V(0, alt * 0.04, 0), V(-alt * 0.1, alt * 0.35, alt * 0.04), V(-alt * 0.2, alt * 0.45, alt * 0.04)], alt * 0.008), couro);
        });
    },
    aljava_arco(ctx) {
        carga(ctx, "aljava", "Chest", { x: 0, y: 0.1, z: -0.2 }, ({ scene, alt, parte }) => {
            const couro = pbr(scene, "couro", "#5a3d26", { rug: 0.9 }), pena = pbr(scene, "penas", "#e6e0cc", { rug: 1 }), madeira = pbr(scene, "madeira", "#6b4423", { rug: 0.8 }), corda = pbr(scene, "corda", "#d6cfb8", { rug: 1 });
            const aljava = parte(cil(scene, "aljava_corpo", alt * 0.1, alt * 0.38, alt * 0.12, 8), couro); aljava.position = V(alt * 0.1, alt * 0.05, 0); aljava.rotation.z = -0.35;
            for (let i = 0; i < 4; i++) { const f = parte(cil(scene, "aljava_flecha" + i, alt * 0.012, alt * 0.14, alt * 0.012, 4), madeira); f.position = V(alt * (0.16 + i * 0.02 - 0.03), alt * 0.27, (i - 1.5) * alt * 0.018); f.rotation.z = -0.35; const p = parte(BABYLON.MeshBuilder.CreateBox("aljava_pena" + i, { width: alt * 0.035, height: alt * 0.05, depth: alt * 0.012 }, scene), pena); p.position = f.position.add(V(alt * 0.02, alt * 0.06, 0)); }
            const arco = [], n = 12;
            for (let i = 0; i <= n; i++) { const t = i / n - 0.5; arco.push(V(-alt * 0.12 + Math.sin(t * PI) * 0.0, t * alt * 0.9, -alt * 0.04 - Math.cos(t * PI) * alt * 0.09 * (1 - Math.abs(t) * 0.3))); }
            parte(tubo(scene, "arco", arco, alt * 0.014), madeira);
            parte(tubo(scene, "arco_corda", [arco[0], arco[n]], alt * 0.004, 3), corda);
        });
    },
    // Roma, cientista: o estojo de rolos (capsa) a tiracolo
    capsa(ctx) {
        carga(ctx, "capsa", "Hips", { x: -0.2, y: 0.02, z: 0.02 }, ({ scene, alt, parte }) => {
            const couro = pbr(scene, "couro", "#6a4a2c", { rug: 0.85 }), papel = pbr(scene, "pergaminho", "#e6dcc0", { rug: 1 });
            const c = parte(cil(scene, "capsa_corpo", alt * 0.11, alt * 0.28, alt * 0.11, 8), couro); c.rotation.z = 0.2;
            for (const x of [-0.025, 0.02]) { const r = parte(cil(scene, "capsa_rolo" + x, alt * 0.04, alt * 0.12, alt * 0.04, 6), papel); r.position = V(alt * x - alt * 0.03, alt * 0.19, 0); r.rotation.z = 0.2; }
            parte(tubo(scene, "capsa_tira", [V(alt * 0.02, alt * 0.1, 0), V(alt * 0.12, alt * 0.35, alt * 0.05), V(alt * 0.34, alt * 0.5, alt * 0.02)], alt * 0.008), couro);
        });
    },
    // China, cientista: feixe de tabuinhas de bambu amarradas nas costas
    feixe_bambu(ctx) {
        carga(ctx, "bambus", "Chest", { x: 0, y: 0.05, z: -0.24 }, ({ scene, alt, parte }) => {
            const bambu = pbr(scene, "bambu", "#c4a85a", { rug: 0.7 }), corda = pbr(scene, "corda", "#6a5230", { rug: 1 });
            for (let i = 0; i < 6; i++) { const t = parte(BABYLON.MeshBuilder.CreateBox("bambu" + i, { width: alt * 0.035, height: alt * 0.46, depth: alt * 0.016 }, scene), bambu); t.position = V((i - 2.5) * alt * 0.04, 0, 0); }
            for (const y of [-0.12, 0.12]) { const c = parte(BABYLON.MeshBuilder.CreateBox("bambu_corda" + y, { width: alt * 0.26, height: alt * 0.02, depth: alt * 0.03 }, scene), corda); c.position.y = alt * y; }
        });
    },
    // bolsa de couro no quadril (colono e cientista de qualquer povo)
    bolsa(ctx, o = {}) {
        carga(ctx, "bolsa", "Hips", { x: o.lado ?? 0.2, y: 0.0, z: 0.03 }, ({ scene, alt, parte }) => {
            const couro = pbr(scene, "couro", o.cor ?? "#6a4a2c", { rug: 0.85 });
            const b = parte(BABYLON.MeshBuilder.CreateBox("bolsa_corpo", { width: alt * 0.1, height: alt * 0.15, depth: alt * 0.17 }, scene), couro); b.position.y = -alt * 0.06;
            const t = parte(BABYLON.MeshBuilder.CreateBox("bolsa_tampa", { width: alt * 0.105, height: alt * 0.06, depth: alt * 0.18 }, scene), pbr(scene, "couro_t", "#4a3320", { rug: 0.85 })); t.position.y = alt * 0.03;
            parte(tubo(scene, "bolsa_tira", [V(0, alt * 0.04, 0), V(-alt * 0.15, alt * 0.3, 0), V(-alt * 0.3, alt * 0.48, 0)], alt * 0.008), couro);
        });
    },
    // ferramentas penduradas no cinto do construtor: martelo e prumo
    ferramentas_cinto(ctx) {
        carga(ctx, "ferramentas", "Hips", { x: -0.2, y: 0.02, z: 0.02 }, ({ scene, alt, parte }) => {
            const madeira = pbr(scene, "madeira", "#6b4423", { rug: 0.8 }), ferro = pbr(scene, "ferro", "#4a4d51", { metal: 0.4, rug: 0.5 }), corda = pbr(scene, "corda", "#b79b6a", { rug: 1 });
            const cabo = parte(cil(scene, "fer_cabo", alt * 0.025, alt * 0.22), madeira); cabo.position.y = -alt * 0.1;
            const cab = parte(BABYLON.MeshBuilder.CreateBox("fer_cabeca", { width: alt * 0.1, height: alt * 0.05, depth: alt * 0.05 }, scene), ferro); cab.position.y = alt * 0.01;
            parte(tubo(scene, "fer_prumo_fio", [V(alt * 0.05, 0, alt * 0.05), V(alt * 0.05, -alt * 0.16, alt * 0.05)], alt * 0.005, 3), corda);
            const p = parte(cil(scene, "fer_prumo", alt * 0.05, alt * 0.07, alt * 0.01, 6), ferro); p.position = V(alt * 0.05, -alt * 0.2, alt * 0.05); p.rotation.z = PI;
        });
    },
};
