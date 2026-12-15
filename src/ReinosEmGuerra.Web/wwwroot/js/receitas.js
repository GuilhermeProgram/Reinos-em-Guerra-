// Receitas do mapa: de que peças (KayKit, CC0) cada hexágono é montado.
// Usadas pelos três lugares que desenham o mapa, para os três ficarem iguais:
//  - mapa3d.js monta as peças 3D;
//  - tools/sprites/fotografar.html tira a "foto" de cada receita;
//  - mapa2d.js desenha a foto certa em cada hexágono.
//
// Uma receita: { base, giroBase, grama, pecas: [[peça, dx, dz, tamanho, giro]] }
//  base  = peça do chão (hex_grass, hex_water, hex_coast_A...)
//  grama = true se leva a textura de grama por cima do chão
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
const chao = (pecas = [], base = "hex_grass", giroBase = 0) => ({ base, giroBase, grama: base === "hex_grass", pecas });

/** Peças da capital por nível: tendas, vila com poço, cidade, castelo. */
function capital(cor, nivel) {
    return {
        1: [["tent", -0.5, 0.25, 1.35, 0], ["tent", 0.5, 0.3, 1.3, 2], ["tent", 0.02, -0.52, 1.4, 4], ["flag_" + cor, 0.05, 0.05, 0.9, 0]],
        2: [[`building_home_A_${cor}`, -0.45, 0.32, 0.85, 0], [`building_home_B_${cor}`, 0.48, 0.28, 0.85, 2], [`building_well_${cor}`, 0, -0.45, 0.9, 0],
            ["resource_lumber", 0.15, 0.62, 0.7, 1]],
        3: [[`building_church_${cor}`, -0.45, -0.32, 0.72, 3], [cor === "red" ? "building_market_red" : `building_home_B_${cor}`, 0.48, -0.28, 0.72, 3],
            [`building_home_A_${cor}`, -0.42, 0.45, 0.7, 0], [`building_tower_A_${cor}`, 0.45, 0.45, 0.68, 0]],
        4: [[`building_castle_${cor}`, 0, 0, 1, 3]],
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
    return { boca_caverna: boca };
}

export function todasAsReceitas() {
    const r = {};
    // campo: quase sempre limpo; às vezes pedras, uma árvore solta ou um morrinho
    // campo: limpo, pedras soltas de vários tamanhos, pedregal, árvores e morrinhos
    r.campo0 = chao(pedras(11, 1));
    r.campo1 = chao();
    r.campo2 = chao(pedras(21, 3));
    r.campo3 = chao(pedras(31, 5));
    r.campo4 = chao(pedras(41, 4));
    r.campo5 = chao(pedras(51, 6, { grande: true }));                                        // pedregal
    r.campo6 = chao(pedras(61, 5, { grande: true }));
    r.campo7 = chao([["tree_single_A", 0.3, -0.2, 1, 1.3], ...pedras(71, 3, { longe: 0 })]);
    r.campo8 = chao([["hill_single_A", -0.15, -0.1, 1, 0.4], ...pedras(81, 4, { longe: 0.5 })]);
    r.campo9 = chao([["tree_single_B", -0.35, -0.15, 1, 2.2], ["tree_single_A", 0.4, 0.3, 0.9, 4.1], ...pedras(91, 2, { longe: 0.3 })]);
    // água: às vezes vitórias-régias ou plantas
    r.agua0 = chao([], "hex_water");
    r.agua1 = chao([["waterlily_A", 0.3, 0.2, 1, 0], ["waterlily_B", -0.35, -0.2, 1, 2]], "hex_water");
    r.agua2 = chao([["waterplant_A", -0.2, 0.25, 1, 1], ["waterplant_C", 0.35, -0.3, 1, 0]], "hex_water");
    // floresta, colinas e montanhas em cima da grama
    // (com pedras na borda, como se tivessem rolado)
    ["trees_A_large", "trees_B_large", "trees_A_medium", "trees_B_medium", "trees_A_small"].forEach((n, i) =>
        r["floresta" + i] = chao([[n, 0, 0, 1, i], ...pedras(100 + i, i % 2 ? 2 : 1, { longe: 0.62, maxDist: 0.85 })]));
    ["hills_A", "hills_B_trees", "hills_C", "hills_A_trees"].forEach((n, i) =>
        r["colina" + i] = chao([[n, 0, 0, 1, i * 2], ...pedras(200 + i, 3, { longe: 0.6, maxDist: 0.85 })]));
    ["mountain_A", "mountain_C", "mountain_B_grass_trees"].forEach((n, i) =>
        r["montanha" + i] = chao([[n, 0, 0, 1, i], ...pedras(300 + i, 4, { grande: i !== 2, longe: 0.66, maxDist: 0.88 })]));
    // praias: cada tipo de costa em cada um dos 6 giros
    for (const tipo of ["A", "B", "C", "D"])
        for (let g = 0; g < 6; g++) r[`costa_${tipo}_${g}`] = chao([], `hex_coast_${tipo}`, g);
    // capitais e casas em volta
    for (const id of [0, 1]) {
        const cor = corDe(id);
        for (const nivel of [1, 2, 3, 4]) r[`capital${nivel}_${cor}`] = chao(capital(cor, nivel));
        for (const casa of [`home_A_${cor}`, `home_B_${cor}`, `windmill_${cor}`, `tower_A_${cor}`])
            r["casa_" + casa] = chao([["building_" + casa, 0, 0, 1, 1]]);
    }
    r.casa_market_red = chao([["building_market_red", 0, 0, 1, 1]]);
    // casa em obra (o construtor está trabalhando)
    r.casa_obra = chao([["building_scaffolding", 0, 0, 0.95, 1], ["resource_lumber", 0.5, 0.4, 0.8, 2], ...pedras(401, 2, { longe: 0.55 })]);
    // aventuras: caverna (monte de pedras com uma boca escura) e ruínas
    const monte = [["rock_single_E", 0, 0.3, 3.6, 0.3], ["rock_single_D", -0.48, 0.12, 2.4, 1.2], ["rock_single_C", 0.5, 0.15, 2.2, 4.4]];
    r.caverna = chao([...monte, ["boca_caverna", 0, -0.16, 1, 0], ...pedras(501, 3, { longe: 0.62, maxDist: 0.85 })]);
    // explorada: a entrada fica tapada por pedras
    r.caverna_vazia = chao([...monte, ["boca_caverna", 0, -0.16, 1, 0], ["rock_single_B", -0.1, -0.2, 1.8, 2], ["rock_single_A", 0.14, -0.24, 1.5, 4], ...pedras(502, 3, { longe: 0.62, maxDist: 0.85 })]);
    r.ruina = chao([["building_destroyed", 0, 0, 1, 2], ...pedras(601, 3, { longe: 0.5 })]);
    r.ruina_vazia = chao([["building_destroyed", 0, 0, 1, 2], ["resource_stone", 0.45, 0.35, 0.8, 1], ...pedras(602, 2, { longe: 0.5 })]);
    // zona de pesquisa: acampamento de escavação (ruína antiga sendo estudada, tenda, andaime e pedras)
    r.pesquisa = chao([["building_destroyed", -0.12, -0.1, 0.95, 2], ["tent", 0.55, 0.4, 0.95, 3.4], ["building_scaffolding", -0.5, 0.42, 0.55, 1], ["resource_stone", 0.1, 0.6, 0.7, 1], ...pedras(701, 2, { longe: 0.55 })]);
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
    return casas;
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
    if (cel.casa === 1) return "casa_obra";
    if (cel.casa === 2) { const cor = corDe(cel.dono >= 0 ? cel.dono : 0); return sorteio(q, r, 2) ? `casa_home_A_${cor}` : `casa_home_B_${cor}`; }
    if (casas.has(chave)) return casas.get(chave);
    switch (cel.terreno) {
        case "Agua": { const s = sorteio(q, r, 7); return s === 5 ? "agua1" : s === 6 ? "agua2" : "agua0"; }
        case "Floresta": return "floresta" + sorteio(q, r, 5);
        case "Colina": return "colina" + sorteio(r, q, 4);
        case "Montanha": return "montanha" + sorteio(q, r, 3);
    }
    // campo encostado no mar vira praia
    if (costa) {
        let mascara = 0;
        VIZINHOS.forEach(([dq, dr], i) => { if (porPos.get((q + dq) + "," + (r + dr))?.terreno === "Agua") mascara |= 1 << i; });
        if (mascara && costa[mascara]) { const [tipo, giro] = costa[mascara]; return `costa_${tipo}_${giro}`; }
    }
    const s = sorteio(q, r, 16);
    return s < 6 ? "campo" + (s % 2) : "campo" + (2 + (s - 6) % 8);
}
