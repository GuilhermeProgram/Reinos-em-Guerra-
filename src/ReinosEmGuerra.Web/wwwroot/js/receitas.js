import { criarConstrucoes } from "./construcoes.js";
// Receitas do mapa: de que peças (KayKit, CC0) cada hexágono é montado.
// Usadas pelos três lugares que desenham o mapa, para os três ficarem iguais:
//  - mapa3d.js monta as peças 3D;
//  - tools/sprites/fotografar.html tira a "foto" de cada receita;
//  - mapa2d.js desenha a foto certa em cada hexágono.
//
// Uma receita: { base, giroBase, grama, pecas: [[peça, dx, dz, tamanho, giro]] }
//  base  = peça do chão (hex_grass, hex_water, hex_coast_A...)
//  solo  = textura de chão por cima da peça ("viva", "flores", "seca", "floresta", "colina", "rocha", "agua"), ou null
//  grama = true se o chão leva textura opaca (tudo menos a água, que só ganha ondas por cima)
//  giro  = em passos de 60°

/** Vizinhos na ordem usada pela máscara de costa (bit 0 = primeiro da lista). */
export const VIZINHOS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];

/** Sorteio estável por célula: o mapa não "pisca" quando é redesenhado. */
export function sorteio(q, r, n) { const h = Math.abs(Math.sin(q * 127.1 + r * 311.7) * 43758.5453); return Math.floor((h - Math.floor(h)) * n); }

/** Números "aleatórios" sempre iguais para a mesma semente (mulberry32): 2D, 3D e fotos batem. */
function aleatorio(semente) {
    let a = semente >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/**
 * Pedras espalhadas como na natureza: tamanhos bem diferentes (poucas grandes, muitas pequenas),
 * cada uma num ângulo, sem ficar uma em cima da outra.
 * longe = distância mínima do centro (para não cobrir uma árvore ou um morro no meio).
 */
function pedras(semente, quantas, { grande = false, longe = 0, maxDist = 0.78 } = {}) {
    const rnd = aleatorio(semente), lista = [], ocupado = [];
    for (let i = 0; i < quantas * 6 && lista.length < quantas; i++) {
        const ang = rnd() * Math.PI * 2, dist = longe + Math.sqrt(rnd()) * (maxDist - longe);
        const x = Math.cos(ang) * dist, z = Math.sin(ang) * dist * 0.92;
        // tamanho: a maioria pequena; a primeira pode ser um pedregulho
        const k = grande && lista.length === 0 ? 2.1 + rnd() * 0.6 : 0.45 + Math.pow(rnd(), 2.2) * 1.3;
        const raio = 0.12 * k;
        if (ocupado.some(o => Math.hypot(o.x - x, o.z - z) < o.raio + raio)) continue;
        ocupado.push({ x, z, raio });
        lista.push([`rock_single_${"ABCDE"[Math.floor(rnd() * 5)]}`, +x.toFixed(3), +z.toFixed(3), +k.toFixed(2), +(rnd() * 6).toFixed(2)]);
    }
    return lista;
}

const corDe = id => id === 0 ? "red" : "blue";
const chao = (pecas = [], base = "hex_grass", giroBase = 0, solo = base === "hex_grass" ? "viva" : base === "hex_water" ? "agua" : null) =>
    ({ base, giroBase, solo, grama: solo !== null && solo !== "agua", pecas });

/** Clima visual do lugar (0 = úmido, 1 = seco): varia devagar de um hexágono para o vizinho, sempre igual para o mesmo lugar. */
export function clima(q, r) {
    const x = q + r / 2, y = r * 0.87;
    return 0.5 + 0.24 * Math.sin(x * 0.62 + 0.7) + 0.2 * Math.sin(y * 0.7 - 1.3 + x * 0.25) + 0.12 * Math.sin((x - y) * 1.05 + 2.1);
}

/**
 * Árvores espalhadas em volta, sem encostar umas nas outras: cada floresta fica diferente.
 * densidade = quantas; tamanho varia para a copa não parecer carimbada.
 */
function arvores(semente, quantas, { raio = 0.86, minimo = 0.74, k0 = 0.7, k1 = 1.15 } = {}) {
    const rnd = aleatorio(semente), lista = [];
    for (let i = 0; i < quantas * 12 && lista.length < quantas; i++) {
        const ang = rnd() * Math.PI * 2, dist = Math.sqrt(rnd()) * raio;
        const x = Math.cos(ang) * dist, z = Math.sin(ang) * dist * 0.94;
        if (lista.some(a => Math.hypot(a[1] - x, a[2] - z) < minimo * 0.5 * (a[3] + 0.4))) continue;
        lista.push([rnd() < 0.55 ? "tree_single_A" : "tree_single_B", +x.toFixed(3), +z.toFixed(3), +(k0 + rnd() * (k1 - k0)).toFixed(2), +(rnd() * 6).toFixed(2)]);
    }
    return lista.sort((a, b) => a[2] - b[2]);
}

/** Giro (em passos de 60°) para a porta da peça, que olha para -z, ficar virada para o ponto (tx, tz). */
const cara = (x, z, tx = 0, tz = 0) => +(Math.atan2(-(tx - x), -(tz - z)) / (Math.PI / 3)).toFixed(3);

/**
 * Peças da capital por nível. Todas ficam sobre uma praça de terra batida ("praca"), com as portas viradas para o centro.
 * Aldeia: cabanas de palha e tendas de couro em volta da fogueira. Vila: casas de palha e madeira, poço e salão do chefe.
 * Cidade: casas de pedra, feira, torre de vigia e paliçada. Castelo: fortaleza de pedra com muralha, torres e menagem.
 */
function capital(cor, nivel) {
    return {
        1: [["praca", 0, 0.05, 1.05, 0],
            ["fogueira", 0.02, 0.06, 1.15, 0],
            ["cabana_palha", -0.66, 0.16, 1.0, cara(-0.66, 0.16)], ["cabana_palha_b", 0.64, 0.24, 1.0, cara(0.64, 0.24)],
            ["cabana_palha", 0.12, 0.72, 0.95, cara(0.12, 0.72)], ["tenda_couro", -0.3, -0.64, 1.0, cara(-0.3, -0.64)], ["tenda_couro", 0.5, -0.54, 0.9, cara(0.5, -0.54)],
            ["palheiro", -0.7, -0.42, 0.9, 1], ["caixotes", 0.8, -0.05, 0.8, 2],
            ["resource_lumber", 0.2, -0.9, 0.5, 1], ["rock_single_B", -0.5, 0.78, 0.8, 2],
            ["flag_" + cor, 0.3, -0.12, 0.6, 0]],
        2: [["praca", 0, 0.02, 1.1, 1],
            ["poco", 0.0, 0.0, 1.0, 0],
            ["salao", 0.0, 0.72, 0.9, cara(0, 0.72)],
            ["casa_palha", -0.66, 0.0, 1.0, cara(-0.66, 0)], ["casa_palha", 0.68, 0.05, 1.0, cara(0.68, 0.05)],
            ["casa_madeira", -0.36, -0.62, 0.95, cara(-0.36, -0.62)], ["cabana_palha", 0.46, -0.62, 0.85, cara(0.46, -0.62)],
            ["palheiro", 0.8, 0.52, 0.8, 2], ["caixotes", -0.82, -0.36, 0.8, 1],
            ["palicada", -0.84, 0.62, 0.9, 1.4], ["palicada", 0.14, -0.96, 0.8, 0],
            ["resource_lumber", 0.72, -0.5, 0.45, 3],
            ["flag_" + cor, -0.2, -0.12, 0.65, 0]],
        3: [["praca", 0, 0, 1.12, 2],
            ["poco", 0.0, 0.02, 0.9, 0],
            ["casa_pedra", -0.62, 0.38, 0.95, cara(-0.62, 0.38)], ["casa_pedra", 0.62, 0.36, 0.95, cara(0.62, 0.36)], ["casa_pedra", 0.0, 0.74, 0.9, cara(0, 0.74)],
            ["casa_madeira", -0.7, -0.2, 0.9, cara(-0.7, -0.2)], ["casa_palha", 0.72, -0.2, 0.9, cara(0.72, -0.2)],
            ["torre_vigia", -0.42, -0.7, 0.85, cara(-0.42, -0.7)], ["salao", 0.34, -0.68, 0.7, cara(0.34, -0.68)],
            ["banca_" + cor, -0.2, -0.3, 0.8, 0.2], ["banca_" + cor, 0.22, -0.28, 0.8, -0.2], ["caixotes", 0.0, -0.4, 0.7, 1],
            ["palicada", -0.9, 0.72, 0.8, 1.5], ["palicada", 0.9, 0.7, 0.8, -1.5],
            ["flag_" + cor, 0.0, 0.28, 0.65, 0]],
        4: [["praca", 0, 0.1, 1.15, 3],
            ["castelo_" + cor, 0, 0.04, 0.95, 0],
            ["caixotes", 0.5, -0.96, 0.8, 1], ["resource_lumber", -0.5, -0.94, 0.5, 2]],
    }[nivel];
}

/** Todas as receitas, pelo nome da foto. */
/**
 * Peças feitas por código (não vêm do pacote KayKit). Recebe o BABYLON e a cena, para servir
 * tanto ao mapa 3D quanto às fotos do 2D.
 */
export function criarPecasExtras(BABYLON, scene) {
    // boca da caverna: meio disco escuro em pé, virado para o sul (para a câmera)
    const boca = BABYLON.MeshBuilder.CreateDisc("boca_caverna", { radius: 0.4, arc: 0.5, tessellation: 24, sideOrientation: BABYLON.Mesh.DOUBLESIDE }, scene);
    boca.scaling.y = 1.2;
    boca.rotation.x = 0.7;          // deitada para trás, acompanhando a encosta (e de frente para a câmera)
    boca.position.y = 0.06;
    boca.bakeCurrentTransformIntoVertices();
    const mat = new BABYLON.StandardMaterial("boca_caverna", scene);
    mat.diffuseColor = new BABYLON.Color3(0.05, 0.045, 0.04); mat.specularColor = BABYLON.Color3.Black();
    mat.emissiveColor = new BABYLON.Color3(0.02, 0.015, 0.01);
    boca.material = mat;
    boca.setEnabled(false);

    // fogueira: anel de pedras, achas de lenha cruzadas e chamas que brilham (não dependem da luz)
    const brasa = (nome, cor) => { const m = new BABYLON.StandardMaterial(nome, scene); m.disableLighting = true; m.emissiveColor = cor; m.specularColor = BABYLON.Color3.Black(); return m; };
    const mLenha = new BABYLON.StandardMaterial("lenha", scene); mLenha.diffuseColor = new BABYLON.Color3(0.22, 0.13, 0.07); mLenha.specularColor = BABYLON.Color3.Black();
    const mPedra = new BABYLON.StandardMaterial("pedra_fogo", scene); mPedra.diffuseColor = new BABYLON.Color3(0.5, 0.48, 0.44); mPedra.specularColor = BABYLON.Color3.Black();
    const partes = [];
    for (let i = 0; i < 8; i++) {
        const a = i / 8 * Math.PI * 2;
        const p = BABYLON.MeshBuilder.CreateSphere("p", { diameter: 0.15, segments: 6 }, scene);
        p.scaling.set(1, 0.7, 1); p.position.set(Math.cos(a) * 0.17, 0.05, Math.sin(a) * 0.17); p.material = mPedra; partes.push(p);
    }
    for (let i = 0; i < 3; i++) {
        const l = BABYLON.MeshBuilder.CreateCylinder("l", { diameter: 0.05, height: 0.3, tessellation: 6 }, scene);
        l.rotation.z = Math.PI / 2 - 0.25; l.rotation.y = i * 1.05; l.position.y = 0.1; l.material = mLenha; partes.push(l);
    }
    const chama = (nome, d, h, y, cor) => { const c = BABYLON.MeshBuilder.CreateCylinder(nome, { diameterTop: 0, diameterBottom: d, height: h, tessellation: 8 }, scene); c.position.y = y; c.material = brasa(nome, cor); partes.push(c); };
    chama("chama_a", 0.2, 0.36, 0.24, new BABYLON.Color3(1, 0.45, 0.08));
    chama("chama_b", 0.12, 0.26, 0.22, new BABYLON.Color3(1, 0.78, 0.2));
    const brilho = BABYLON.MeshBuilder.CreateDisc("brilho_fogo", { radius: 0.5, tessellation: 20 }, scene);
    brilho.rotation.x = Math.PI / 2; brilho.position.y = 0.025;
    const mb = brasa("brilho_fogo", new BABYLON.Color3(1, 0.5, 0.12)); mb.alpha = 0.22; brilho.material = mb; partes.push(brilho);
    const fogo = BABYLON.Mesh.MergeMeshes(partes, true, true, undefined, false, true);
    fogo.name = "fogueira"; fogo.setEnabled(false);
    return { boca_caverna: boca, fogueira: fogo, ...criarConstrucoes(BABYLON, scene) };
}

export function todasAsReceitas() {
    const r = {};
    // campo: limpo, pedras soltas de vários tamanhos, pedregal, árvores e morrinhos.
    // Cada um existe em três "climas" de chão: viva (sem sufixo), com flores ("f") e seca ("s").
    const campos = [
        [], pedras(11, 1), pedras(21, 3), pedras(31, 5), pedras(41, 4),
        pedras(51, 6, { grande: true }),                                                           // pedregal
        pedras(61, 5, { grande: true }),
        [["tree_single_A", 0.3, -0.2, 1, 1.3], ...pedras(71, 3, { longe: 0 })],
        [["hill_single_A", -0.15, -0.1, 1, 0.4], ...pedras(81, 4, { longe: 0.5 })],
        [["tree_single_B", -0.35, -0.15, 1, 2.2], ["tree_single_A", 0.4, 0.3, 0.9, 4.1], ...pedras(91, 2, { longe: 0.3 })],
        [["hill_single_B", 0.2, 0.05, 1, 2.2], ["tree_single_A", -0.45, 0.35, 0.8, 3], ...pedras(95, 3, { longe: 0.5 })],
        [...arvores(1101, 3, { raio: 0.8 }), ...pedras(1111, 2, { longe: 0.4 })],                    // bosquezinho
        [["resource_lumber", 0.2, 0.1, 0.9, 1.4], ["tree_single_B", -0.5, -0.3, 0.9, 5], ...pedras(1121, 3, { longe: 0.4 })], // lenha caída
        [["hill_single_C", -0.3, -0.2, 1, 5], ["hill_single_A", 0.4, 0.35, 0.7, 1], ...pedras(1131, 2, { longe: 0.6 })],
    ];
    campos.forEach((p, i) => {
        r["campo" + i] = chao(p);
        r["campo" + i + "f"] = chao(p, "hex_grass", 0, "flores");
        r["campo" + i + "s"] = chao(p, "hex_grass", 0, "seca");
    });
    // água: às vezes vitórias-régias ou plantas
    r.agua0 = chao([], "hex_water");
    r.agua1 = chao([["waterlily_A", 0.3, 0.2, 1, 0], ["waterlily_B", -0.35, -0.2, 1, 2]], "hex_water");
    r.agua2 = chao([["waterplant_A", -0.2, 0.25, 1, 1], ["waterplant_C", 0.35, -0.3, 1, 0]], "hex_water");
    r.agua3 = chao([["waterplant_B", 0.1, -0.1, 1, 3], ["waterlily_A", -0.4, 0.3, 0.9, 4], ["rock_single_C", 0.45, 0.35, 1.3, 2]], "hex_water");
    // floresta, colinas e montanhas, com chão próprio (folhas secas, terra, rocha)
    // (e pedras na borda, como se tivessem rolado)
    ["trees_A_large", "trees_B_large", "trees_A_medium", "trees_B_medium", "trees_A_small"].forEach((n, i) =>
        r["floresta" + i] = chao([[n, 0, 0, 1, i], ...pedras(100 + i, i % 2 ? 2 : 1, { longe: 0.62, maxDist: 0.85 })], "hex_grass", 0, "floresta"));
    // florestas espalhadas à mão: densa, rala com clareira, com lenha caída
    r.floresta5 = chao([...arvores(1201, 11, { minimo: 0.62, k0: 0.8, k1: 1.2 })], "hex_grass", 0, "floresta");
    r.floresta6 = chao([...arvores(1211, 8, { minimo: 0.8 }), ...pedras(1212, 3, { longe: 0.5 })], "hex_grass", 0, "floresta");
    r.floresta7 = chao([...arvores(1221, 5, { raio: 0.82, minimo: 0.9, k0: 0.9, k1: 1.25 }), ["resource_lumber", 0.1, 0.05, 0.9, 0.7], ...pedras(1222, 3, { longe: 0.45 })], "hex_grass", 0, "floresta");
    r.floresta8 = chao([["trees_B_medium", -0.25, -0.2, 0.85, 3], ...arvores(1231, 4, { raio: 0.85, minimo: 0.9, k0: 0.7, k1: 1 }), ...pedras(1232, 2, { longe: 0.55 })], "hex_grass", 0, "floresta");
    r.floresta9 = chao([...arvores(1241, 9, { minimo: 0.66 }), ["hill_single_C", 0.25, 0.1, 0.6, 2]], "hex_grass", 0, "floresta");
    ["hills_A", "hills_B_trees", "hills_C", "hills_A_trees", "hills_C_trees"].forEach((n, i) =>
        r["colina" + i] = chao([[n, 0, 0, 1, i * 2], ...pedras(200 + i, 3, { longe: 0.6, maxDist: 0.85 })], "hex_grass", 0, "colina"));
    r.colina5 = chao([["hill_single_A", -0.35, -0.1, 1.2, 1], ["hill_single_B", 0.4, 0.2, 1, 3], ...arvores(1301, 2, { raio: 0.8 }), ...pedras(1302, 3, { longe: 0.5 })], "hex_grass", 0, "colina");
    r.colina6 = chao([["hill_single_C", 0, -0.05, 1.5, 0], ["tree_single_A", 0.55, 0.45, 0.8, 2], ...pedras(1311, 4, { longe: 0.55 })], "hex_grass", 0, "colina");
    ["mountain_A", "mountain_C", "mountain_B_grass_trees"].forEach((n, i) =>
        r["montanha" + i] = chao([[n, 0, 0, 1, i], ...pedras(300 + i, 4, { grande: i !== 2, longe: 0.66, maxDist: 0.88 })], "hex_grass", 0, "rocha"));
    r.montanha3 = chao([["mountain_A", 0.05, -0.1, 1, 3], ["hill_single_B", -0.55, 0.5, 0.7, 2], ...pedras(1401, 5, { grande: true, longe: 0.65, maxDist: 0.9 })], "hex_grass", 0, "rocha");
    r.montanha4 = chao([["mountain_C", -0.05, -0.1, 1, 4], ...arvores(1411, 3, { raio: 0.85, minimo: 0.9, k0: 0.6, k1: 0.8 }).filter(a => Math.hypot(a[1], a[2]) > 0.6), ...pedras(1412, 5, { grande: true, longe: 0.65, maxDist: 0.9 })], "hex_grass", 0, "rocha");
    // praias: cada tipo de costa em cada um dos 6 giros
    for (const tipo of ["A", "B", "C", "D"])
        for (let g = 0; g < 6; g++) r[`costa_${tipo}_${g}`] = chao([], `hex_coast_${tipo}`, g);
    // capitais e casas em volta
    for (const id of [0, 1]) {
        const cor = corDe(id);
        for (const nivel of [1, 2, 3, 4]) r[`capital${nivel}_${cor}`] = chao(capital(cor, nivel));
        r[`casa_building_home_A_${cor}`] = chao([["casa_madeira", 0, -0.02, 1.0, 0], ["caixotes", 0.58, -0.45, 0.7, 2], ["resource_lumber", -0.6, -0.5, 0.45, 1]]);
        r[`casa_building_home_B_${cor}`] = chao([["casa_palha", -0.05, 0.0, 1.05, 0], ["palheiro", 0.58, 0.18, 0.85, 1], ["caixotes", -0.6, -0.5, 0.7, 3]]);
        r[`casa_building_windmill_${cor}`] = chao([["moinho", 0, 0.1, 1.1, 0], ["palheiro", 0.62, -0.42, 0.8, 2]]);
        r[`casa_building_tower_A_${cor}`] = chao([["torre_vigia", 0, 0.0, 1.1, 0], ["palicada", 0, -0.6, 0.8, 0], ["caixotes", 0.6, 0.4, 0.7, 1]]);
    }
    r.casa_market_red = chao([["banca_red", -0.28, 0, 1.0, 0.2], ["banca_red", 0.3, 0.12, 1.0, -0.2], ["caixotes", 0, -0.5, 0.8, 1]]);
    // cidade fundada por um colono: um povoado pequeno em volta de um poço (a cor do reino fica na bandeira)
    r.cidade_nova = chao([["praca", 0, 0.02, 0.95, 2], ["poco", 0, 0.02, 0.9, 0],
        ["casa_palha", -0.5, 0.2, 0.92, cara(-0.5, 0.2)], ["casa_madeira", 0.52, 0.18, 0.88, cara(0.52, 0.18)], ["cabana_palha", 0.0, 0.62, 0.85, cara(0, 0.62)],
        ["salao", 0.0, -0.66, 0.6, 3], ["palheiro", 0.72, -0.4, 0.8, 1], ["caixotes", -0.7, -0.4, 0.7, 2], ["palicada", -0.62, 0.78, 0.7, 1.5], ["flag_red", 0.2, -0.1, 0.55, 0]]);
    // arredores das cidades: vilarejos pequenos nos hexágonos vizinhos, que crescem com o nível (ver casasDasCapitais)
    const A = (x, z, tx = 0, tz = 0) => cara(x, z, tx, tz);
    const arr = (n, v, pecas) => { r[`arrabalde${n}${v}`] = chao([["praca", 0, 0.02, 0.62, n + (v === "A" ? 0 : 3)], ...pecas]); };
    arr(1, "A", [["cabana_palha", -0.32, 0.18, 0.82, A(-0.32, 0.18)], ["palheiro", 0.46, -0.1, 0.78, 1], ["caixotes", 0.08, -0.52, 0.7, 2], ["resource_lumber", 0.4, 0.5, 0.4, 1]]);
    arr(1, "B", [["tenda_couro", 0.0, 0.3, 0.85, A(0, 0.3)], ["cabana_palha_b", -0.46, -0.26, 0.78, A(-0.46, -0.26)], ["palheiro", 0.5, -0.3, 0.72, 2], ...pedras(1501, 2, { longe: 0.5 })]);
    arr(2, "A", [["casa_palha", -0.44, 0.12, 0.85, A(-0.44, 0.12)], ["casa_madeira", 0.46, 0.14, 0.82, A(0.46, 0.14)], ["palheiro", 0.02, -0.55, 0.75, 1], ["palicada", 0.0, 0.8, 0.75, 0], ["caixotes", -0.5, -0.5, 0.65, 1]]);
    arr(2, "B", [["casa_madeira", -0.42, -0.2, 0.84, A(-0.42, -0.2)], ["cabana_palha", 0.42, -0.3, 0.8, A(0.42, -0.3)], ["palheiro", 0.1, 0.52, 0.78, 3], ["caixotes", 0.56, 0.3, 0.65, 2], ["palicada", -0.66, 0.54, 0.7, 1.4]]);
    arr(3, "A", [["poco", 0, 0.0, 0.7, 0], ["casa_madeira", -0.52, 0.02, 0.82, A(-0.52, 0.02)], ["casa_pedra", 0.52, 0.06, 0.8, A(0.52, 0.06)], ["casa_palha", 0.0, 0.58, 0.8, A(0, 0.58)], ["banca_red", 0.0, -0.58, 0.7, 0.1], ["palicada", -0.7, -0.5, 0.65, 1.5]]);
    arr(3, "B", [["casa_pedra", -0.5, -0.12, 0.8, A(-0.5, -0.12)], ["casa_pedra", 0.5, -0.06, 0.78, A(0.5, -0.06)], ["moinho", 0.0, 0.5, 0.8, 0], ["palheiro", 0.0, -0.58, 0.7, 1], ["caixotes", -0.6, 0.5, 0.65, 2]]);
    arr(4, "A", [["poco", 0, 0.0, 0.65, 0], ["casa_pedra", -0.52, 0.18, 0.82, A(-0.52, 0.18)], ["casa_pedra", 0.52, 0.2, 0.82, A(0.52, 0.2)], ["casa_madeira", 0.0, -0.56, 0.8, A(0, -0.56)], ["caixotes", 0.0, 0.62, 0.65, 1], ["palicada", -0.74, -0.4, 0.65, 1.5]]);
    arr(4, "B", [["moinho", 0.0, 0.1, 0.9, 0], ["casa_pedra", -0.6, -0.42, 0.78, A(-0.6, -0.42)], ["torre_vigia", 0.58, -0.42, 0.7, A(0.58, -0.42)], ["casa_madeira", -0.5, 0.52, 0.75, A(-0.5, 0.52)], ["caixotes", 0.56, 0.5, 0.65, 2]]);
    // obras do construtor: fazenda (campo), serraria (floresta) e mina de ferro (colina)
    r.obra_fazenda = chao([["plantio", -0.42, -0.34, 1.0, 0], ["plantio", 0.16, -0.5, 0.95, 0.1], ["plantio", -0.5, 0.3, 0.95, -0.05],
        ["celeiro", 0.38, 0.28, 0.95, cara(0.38, 0.28)], ["palheiro", 0.72, -0.22, 0.75, 1], ["palicada", 0.0, 0.8, 0.7, 0], ["caixotes", 0.1, 0.4, 0.65, 2]]);
    r.obra_serraria = chao([["serraria", 0.0, 0.05, 1.3, cara(0, 0.05)], ["resource_lumber", -0.62, 0.48, 0.7, 1.2], ["caixotes", 0.62, -0.5, 0.7, 1],
        ...arvores(1601, 6, { raio: 0.88, minimo: 0.95, k0: 0.8, k1: 1.2 }).filter(a => Math.hypot(a[1], a[2]) > 0.62)], "hex_grass", 0, "floresta");
    r.obra_mina = chao([["mina_boca", 0, 0.12, 1.0, 0], ...pedras(1701, 4, { longe: 0.6, maxDist: 0.9, grande: true })], "hex_grass", 0, "colina");
    r.obra_floresta = chao([["building_scaffolding", 0, 0, 0.95, 1], ["resource_lumber", 0.5, 0.4, 0.8, 2], ...arvores(1801, 5, { raio: 0.85, minimo: 0.9 }).filter(a => Math.hypot(a[1], a[2]) > 0.55)], "hex_grass", 0, "floresta");
    r.obra_colina = chao([["building_scaffolding", 0, 0, 0.95, 1], ["resource_lumber", 0.5, 0.4, 0.8, 2], ...pedras(1811, 3, { longe: 0.55 })], "hex_grass", 0, "colina");
    // casa em obra (o construtor está trabalhando)
    r.casa_obra = chao([["building_scaffolding", 0, 0, 0.95, 1], ["resource_lumber", 0.5, 0.4, 0.8, 2], ...pedras(401, 2, { longe: 0.55 })]);
    // aventuras: caverna (monte de pedras com uma boca escura) e ruínas
    r.caverna = chao([["caverna_boca", 0, 0.05, 1.05, 0], ...pedras(501, 3, { longe: 0.8, maxDist: 0.95 })], "hex_grass", 0, "rocha");
    // explorada: a entrada fica tapada por pedras
    r.caverna_vazia = chao([["caverna_boca", 0, 0.05, 1.05, 0], ["rock_single_B", -0.12, -0.62, 1.9, 2], ["rock_single_A", 0.14, -0.68, 1.6, 4], ["rock_single_C", 0.0, -0.76, 1.2, 1], ...pedras(502, 3, { longe: 0.8, maxDist: 0.95 })], "hex_grass", 0, "rocha");
    r.ruina = chao([["building_destroyed", 0, 0, 1, 2], ...pedras(601, 3, { longe: 0.5 })]);
    r.ruina_vazia = chao([["building_destroyed", 0, 0, 1, 2], ["resource_stone", 0.45, 0.35, 0.8, 1], ...pedras(602, 2, { longe: 0.5 })]);
    // zona de pesquisa: acampamento de escavação (ruína antiga sendo estudada, tenda, andaime e pedras)
    r.pesquisa = chao([["building_destroyed", -0.12, -0.1, 0.95, 2], ["tenda_couro", 0.55, 0.4, 1.1, 3.4], ["building_scaffolding", -0.5, 0.42, 0.55, 1], ["resource_stone", 0.1, 0.6, 0.7, 1], ...pedras(701, 2, { longe: 0.55 })]);
    r.casa_grain = chao([["building_grain", 0, 0, 1, 1]]);
    // por cima de outra foto
    r.andaime = { base: null, grama: false, pecas: [["building_scaffolding", 0, 0.02, 0.6, 0]] };
    return r;
}

/**
 * Casas em volta de cada capital, conforme o nível: só plantação numa aldeia; cidade cheia.
 * Só para reinos de enfeite (menu, invasores): no nosso reino quem faz casa é o construtor.
 */
export function casasDasCapitais(mapa, porPos) {
    const casas = new Map();
    for (const reino of mapa.reinos) {
        if (reino.casasManuais) continue;
        const cor = corDe(reino.id), nivel = reino.nivel ?? 4;
        const opcoes = nivel === 1 ? ["casa_grain"]
            : nivel === 2 ? ["casa_grain", `casa_home_A_${cor}`]
            : [`casa_home_A_${cor}`, `casa_home_B_${cor}`, `casa_windmill_${cor}`, "casa_grain", `casa_home_A_${cor}`, cor === "red" ? "casa_market_red" : `casa_tower_A_${cor}`];
        const vagas = [1, 2, 4, 6][nivel - 1];
        let i = 0;
        for (const [dq, dr] of VIZINHOS) {
            if (i >= vagas) break;
            const c = porPos.get((reino.capitalQ + dq) + "," + (reino.capitalR + dr));
            if (c && c.dono === reino.id && c.terreno === "Campo") casas.set(c.q + "," + c.r, opcoes[i++ % opcoes.length]);
        }
    }
    arrabaldes(mapa, porPos, casas);
    return casas;
}

/** Quantos hexágonos de arredores cada nível de capital ganha (uma aldeia ainda não tem nenhum). */
const ARREDORES_POR_NIVEL = [0, 2, 3, 5];

/**
 * Vilarejos em volta da capital do jogador e das cidades fundadas: só enfeite, sobre campo livre do próprio reino.
 * Crescem com o nível da capital e com o território. As casas feitas pelo construtor contam como arredor.
 */
function arrabaldes(mapa, porPos, casas) {
    const centros = [];
    for (const reino of mapa.reinos) if (reino.casasManuais) centros.push({ q: reino.capitalQ, r: reino.capitalR, dono: reino.id, nivel: reino.nivel ?? 1, vagas: ARREDORES_POR_NIVEL[(reino.nivel ?? 1) - 1] });
    for (const c of mapa.celulas) if (c.cidade === 2) centros.push({ q: c.q, r: c.r, dono: c.dono, nivel: 1, vagas: 1 });
    for (const ce of centros) {
        let vagas = ce.vagas;
        const livres = [], inicio = sorteio(ce.q, ce.r, 6);
        for (let k = 0; k < 6; k++) {
            const [dq, dr] = VIZINHOS[(inicio + k) % 6];
            const c = porPos.get((ce.q + dq) + "," + (ce.r + dr));
            if (!c || c.dono !== ce.dono) continue;
            if (c.casa > 0) { vagas--; continue; }
            if (c.terreno !== "Campo" || c.local || c.cidade > 0 || casas.has(c.q + "," + c.r)) continue;
            if (mapa.reinos.some(re => re.capitalQ === c.q && re.capitalR === c.r)) continue;
            livres.push(c);
        }
        for (const c of livres.slice(0, Math.max(0, vagas)))
            casas.set(c.q + "," + c.r, `arrabalde${ce.nivel}${"AB"[sorteio(c.q, c.r, 2)]}`);
    }
}

/**
 * Nome da receita de uma célula.
 * costa = tabela "máscara de vizinhos com água" -> [tipo, giro], medida pelas fotos (mapa-pecas.json).
 */
export function receitaDaCelula(cel, mapa, porPos, casas, costa) {
    const capitalAqui = mapa.reinos.find(r => r.capitalQ === cel.q && r.capitalR === cel.r);
    if (capitalAqui) return `capital${capitalAqui.nivel ?? 4}_${corDe(capitalAqui.id)}`;
    const chave = cel.q + "," + cel.r;
    const { q, r } = cel;
    if (cel.local) return cel.local;                       // caverna, ruína...
    if (cel.cidade === 1) return "casa_obra";
    if (cel.cidade === 2) return "cidade_nova";
    if (cel.casa === 1) return cel.terreno === "Floresta" ? "obra_floresta" : cel.terreno === "Colina" ? "obra_colina" : "casa_obra";
    if (cel.casa === 2 && cel.obra && cel.obra !== "casa") return "obra_" + cel.obra;
    if (cel.casa === 2) { const cor = corDe(cel.dono >= 0 ? cel.dono : 0); return sorteio(q, r, 2) ? `casa_home_A_${cor}` : `casa_home_B_${cor}`; }
    if (casas.has(chave)) return casas.get(chave);
    switch (cel.terreno) {
        case "Agua": { const s = sorteio(q, r, 9); return s === 5 ? "agua1" : s === 6 ? "agua2" : s === 7 ? "agua3" : "agua0"; }
        case "Floresta": return "floresta" + sorteio(q, r, 10);
        case "Colina": return "colina" + sorteio(r, q, 7);
        case "Montanha": return "montanha" + sorteio(q, r, 5);
    }
    // campo encostado no mar vira praia
    if (costa) {
        let mascara = 0;
        VIZINHOS.forEach(([dq, dr], i) => { if (porPos.get((q + dq) + "," + (r + dr))?.terreno === "Agua") mascara |= 1 << i; });
        if (mascara && costa[mascara]) { const [tipo, giro] = costa[mascara]; return `costa_${tipo}_${giro}`; }
    }
    const s = sorteio(q, r, 20);
    const i = s < 6 ? s % 2 : 2 + (s - 6) % 12;                      // campo0 e campo1 (limpos) são os mais comuns
    const c = clima(q, r), sorte = sorteio(r + 3, q + 5, 8);
    return "campo" + i + (c > 0.66 ? "s" : c < 0.34 || sorte === 0 ? "f" : "");
}
