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
export function todasAsReceitas() {
    const r = {};
    // campo: quase sempre limpo; às vezes pedras, uma árvore solta ou um morrinho
    r.campo0 = chao();
    r.campo1 = chao([["rock_single_A", -0.35, 0.2, 1, 0], ["rock_single_C", 0.4, -0.25, 1, 2]]);
    r.campo2 = chao([["tree_single_A", 0.3, -0.2, 1, 1], ["rock_single_B", -0.4, 0.35, 1, 0]]);
    r.campo3 = chao([["hill_single_A", -0.2, -0.1, 1, 0], ["rock_single_D", 0.45, 0.35, 1, 3]]);
    r.campo4 = chao([["tree_single_B", -0.35, -0.15, 1, 2], ["tree_single_A", 0.4, 0.3, 0.9, 4]]);
    // água: às vezes vitórias-régias ou plantas
    r.agua0 = chao([], "hex_water");
    r.agua1 = chao([["waterlily_A", 0.3, 0.2, 1, 0], ["waterlily_B", -0.35, -0.2, 1, 2]], "hex_water");
    r.agua2 = chao([["waterplant_A", -0.2, 0.25, 1, 1], ["waterplant_C", 0.35, -0.3, 1, 0]], "hex_water");
    // floresta, colinas e montanhas em cima da grama
    ["trees_A_large", "trees_B_large", "trees_A_medium", "trees_B_medium", "trees_A_small"].forEach((n, i) => r["floresta" + i] = chao([[n, 0, 0, 1, i]]));
    ["hills_A", "hills_B_trees", "hills_C", "hills_A_trees"].forEach((n, i) => r["colina" + i] = chao([[n, 0, 0, 1, i * 2]]));
    ["mountain_A", "mountain_C", "mountain_B_grass_trees"].forEach((n, i) => r["montanha" + i] = chao([[n, 0, 0, 1, i]]));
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
    r.casa_grain = chao([["building_grain", 0, 0, 1, 1]]);
    // por cima de outra foto
    r.andaime = { base: null, grama: false, pecas: [["building_scaffolding", 0, 0.02, 0.6, 0]] };
    return r;
}

/** Casas em volta de cada capital, conforme o nível: só plantação numa aldeia; cidade cheia. */
export function casasDasCapitais(mapa, porPos) {
    const casas = new Map();
    for (const reino of mapa.reinos) {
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
    if (casas.has(chave)) return casas.get(chave);
    const { q, r } = cel;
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
    const s = sorteio(q, r, 10);
    return s < 6 ? "campo0" : "campo" + (s - 5);
}
