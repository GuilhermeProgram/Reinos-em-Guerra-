// Tropas do mapa: gente de proporção adulta, com roupa, equipamento e animação de verdade.
// Usado pelo mapa 3D e pela página que fotografa as peças do mapa 2D, para os dois ficarem iguais.
//
// De onde vem cada coisa (tudo Quaternius, CC0):
//  - corpos: "Ultimate Modular Men" (cabeça, tronco, pernas e pés separados, com o mesmo esqueleto,
//    então dá para misturar a armadura de um com a cabeça de outro);
//  - armas: "Modular Weapons" e "Animated Knight";
//  - animações: "Universal Animation Library". Ela foi feita para outro esqueleto; o Babylon
//    (AnimatorAvatar) traduz o movimento osso a osso para o nosso ("retarget").

import { CABECA, CARGAS } from "./tropas-povos.js";

/** Altura de cada pessoa no mapa (o hexágono tem 2 de largura). */
export const ALTURA = 0.85;

/**
 * Como cada tropa é montada.
 *  roupa: arquivo com o corpo (o esqueleto vem dele); cabecas: uma por pessoa, para não serem clones;
 *  tinta: material -> "reino" (cor do reino) ou uma cor fixa; maos: o que cada mão segura;
 *  poses: animação parada, andando e trabalhando.
 */
// guarda: para onde apontam o braço e o antebraço, em [cima, frente, fora] (fora = para o lado da mão)
//  arma: cotovelo junto do corpo, mão na frente da cintura, arma de pé
//  escudo: antebraço na frente do peito, escudo virado para o inimigo
const GUARDA_ARMA = { braco: [-0.85, 0.3, 0.3], antebraco: [0.35, 0.9, 0.05] };
const GUARDA_ESCUDO = { braco: [-0.75, 0.45, 0.3], antebraco: [0.2, 0.85, -0.35] };
const ELMO_PADRAO = { folga: 1.04, testa: 0.04, bochecha: 0.2, nuca: 0.18, semElmo: [] };

export const TIPOS = {
    Batedor: {
        roupa: "roupa-pedra.glb", cabecas: ["Beach_Head", "cabeca-barba.glb", "cabeca-curta.glb"], quantos: 3,
        tinta: { "roupa:LightBrown": "#5a3f26", "roupa:Red_Dark": "reino", "roupa:White": "#6b4a2b" },
        maos: { R: { arq: "taco.glb", tam: 0.75, pega: -0.4, frente: 0.35, cima: 0.95, guarda: GUARDA_ARMA } },
        poses: { parado: "Sword_Idle", andando: "Walk_Loop", trabalhando: "Idle_Loop" },
    },
    Guerreiro: {
        roupa: "roupa-armadura.glb", cabecas: ["cabeca-barba.glb", "cabeca-curta.glb"], quantos: 3,
        tinta: { "roupa:Blue": "reino", "escudo:LightWood": "reino", "escudo:DarkWood": "reino-escuro" },
        maos: { R: { arq: "espada.glb", tam: 0.95, pega: -0.4, frente: 0.45, cima: 0.9, guarda: GUARDA_ARMA },
                L: { arq: "escudo.glb", tam: 0.56, escudo: true, guarda: GUARDA_ESCUDO } },
        // elmo: um para cada cabeça, medido nela (feito por código em elmoAberto).
        //  folga: quanto é maior que o crânio; testa: quanto o aro fica acima das sobrancelhas (fração da altura da cabeça);
        //  bochecha: quanto as bochecheiras descem abaixo dos olhos; nuca: tamanho da aba de trás;
        //  semElmo: cabeças que vão sem elmo (ex.: ["Casual2_Head"])
        elmo: { folga: 1.03, testa: 0.04, bochecha: 0.22, nuca: 0.2, semElmo: [] },
        poses: { parado: "Sword_Idle", andando: "Walk_Loop", trabalhando: "Idle_Loop" },
    },
    // Idade Antiga: a mesma gente de roupa leve do batedor, mas agora de túnica, couraça e grevas de bronze, elmo com crista, lança e escudo redondo
    Lanceiro: {
        roupa: "roupa-pedra.glb", cabecas: ["Beach_Head", "cabeca-barba.glb", "cabeca-curta.glb"], quantos: 3,
        tinta: { "roupa:LightBrown": "#d6c9a3", "roupa:White": "#e6dcc0", "roupa:Red_Dark": "reino", "escudo-redondo:LightWood": "reino", "escudo-redondo:DarkWood": "reino-escuro",
                 "escudo-redondo:Steel": "#9a6f2e", "escudo-redondo:LightSteel": "#b58a3c", "escudo-redondo:White": "#e2d6b8", "proc:crista": "reino" },
        maos: { R: { arq: "lanca.glb", tam: 2.25, pega: 0.0, frente: 0.2, cima: 0.97, guarda: GUARDA_ARMA },
                L: { arq: "escudo-redondo.glb", tam: 0.66, escudo: true, guarda: GUARDA_ESCUDO } },
        elmo: { estilo: "bronze", folga: 1.04, testa: 0.04, bochecha: 0.2, nuca: 0.18, semElmo: [] },
        extras: [["couraca", { estilo: "musculo" }], "grevas"],
        poses: { parado: "Sword_Idle", andando: "Walk_Loop", trabalhando: "Idle_Loop" },
    },
    // ---- Roma (Júlio César): disciplina, elmo com crista, escudo grande e arma padronizada ----
    // Pedra: pastor-caçador latino, pele de animal no ombro, machado de pedra polida
    Roma_Pedra: {
        roupa: "roupa-pedra.glb", cabecas: ["Beach_Head", "cabeca-barba.glb", "cabeca-curta.glb"], quantos: 3,
        tinta: { "roupa:LightBrown": "#8a7351", "roupa:White": "#5a4430", "roupa:Red_Dark": "#4a3524" },
        maos: { R: { proc: "machado_pedra", tam: 0.85, pega: 0.3, frente: 0.3, cima: 0.95, guarda: GUARDA_ARMA } },
        extras: ["peles"],
        poses: { parado: "Sword_Idle", andando: "Walk_Loop", trabalhando: "Idle_Loop" },
    },
    // Antiga: legionário, túnica vermelha, lorica segmentata, elmo galea com crista, gládio e escudo retangular
    Roma_Ferro: {
        roupa: "roupa-pedra.glb", cabecas: ["cabeca-barba.glb", "cabeca-curta.glb"], quantos: 3,
        tinta: { "roupa:LightBrown": "reino", "roupa:White": "#e2d6b8", "roupa:Red_Dark": "reino", "proc:escudo": "reino", "proc:crista": "reino", "gladio:Red": "#5c4528", "gladio:Gold": "#b58d3e", "gladio:Grey": "#b9bdc2" },
        maos: { R: { arq: "gladio.glb", tam: 0.78, pega: -0.36, frente: 0.5, cima: 0.85, guarda: GUARDA_ARMA },
                L: { proc: "scutum", tam: 0.8, escudo: true, guarda: GUARDA_ESCUDO } },
        elmo: { estilo: "bronze", folga: 1.04, testa: 0.04, bochecha: 0.2, nuca: 0.18, semElmo: [] },
        extras: ["segmentata"],
        poses: { parado: "Sword_Idle", andando: "Walk_Loop", trabalhando: "Idle_Loop" },
    },
    // Medieval: soldado bizantino (romano do Oriente): cota de escamas, capa e túnica longa na cor do reino, espada e escudo
    Roma_Aco: {
        roupa: "roupa-armadura.glb", cabecas: ["cabeca-barba.glb", "cabeca-curta.glb"], quantos: 3,
        tinta: { "roupa:Blue": "reino", "escudo-heater:LightWood": "reino", "escudo-heater:DarkWood": "reino-escuro", "proc:capa": "reino", "proc:tunica": "reino" },
        maos: { R: { arq: "espada.glb", tam: 0.95, pega: -0.4, frente: 0.45, cima: 0.9, guarda: GUARDA_ARMA },
                L: { arq: "escudo-heater.glb", tam: 0.78, escudo: true, guarda: GUARDA_ESCUDO } },
        elmo: { folga: 1.03, testa: 0.04, bochecha: 0.22, nuca: 0.2, semElmo: [] },
        extras: ["tunica_longa", "capa"],
        poses: { parado: "Sword_Idle", andando: "Walk_Loop", trabalhando: "Idle_Loop" },
    },
    // Pólvora: arcabuzeiro italiano do século XVI: morrião, peitoral, gibão e calções bufantes na cor do reino
    Roma_Polvora: {
        roupa: "roupa-casaca.glb", cabecas: ["cabeca-barba.glb", "cabeca-curta.glb"], quantos: 3,
        tinta: { "roupa:LightBrown": "reino", "roupa:LightBlue": "#d6cdb8", "roupa:White": "#1d1a18", "roupa:Red_Dark": "#1d1a18", "proc:calcao": "reino", "proc:pluma": "reino" },
        maos: { R: { proc: "mosquete", tam: 1.4, pega: 0.3, frente: 0.15, cima: 0.98, guarda: GUARDA_ARMA } },
        elmo: { estilo: "morriao", folga: 1.05, testa: 0.03, bochecha: 0, nuca: 0, semElmo: [] },
        extras: ["calcoes", ["couraca", { estilo: "aco" }]],
        poses: { parado: "Sword_Idle", andando: "Walk_Loop", trabalhando: "Idle_Loop" },
    },
    // Cobre: o pastor latino já com ferramenta de metal: túnica de linho cru, pele no ombro e machado de cobre
    Roma_Cobre: {
        roupa: "roupa-pedra.glb", cabecas: ["Beach_Head", "cabeca-barba.glb", "cabeca-curta.glb"], quantos: 3,
        tinta: { "roupa:LightBrown": "#c9b88f", "roupa:White": "#6b4f35", "roupa:Red_Dark": "#c9b88f" },
        maos: { R: { proc: "machado_cobre", tam: 0.85, pega: 0.3, frente: 0.3, cima: 0.95, guarda: GUARDA_ARMA } },
        extras: ["peles"],
        poses: { parado: "Sword_Idle", andando: "Walk_Loop", trabalhando: "Idle_Loop" },
    },
    // Bronze: o guerreiro de elmo de crista, couraça e grevas de bronze, lança e escudo redondo (como o da gravura dos lusitanos)
    Roma_Bronze: null,
    // Ouro: guerreiro profissional pago em moedas: gládio, escudo redondo dourado, couraça de bronze e capa curta na cor do reino
    Roma_Ouro: {
        roupa: "roupa-pedra.glb", cabecas: ["cabeca-barba.glb", "cabeca-curta.glb"], quantos: 3,
        tinta: { "roupa:LightBrown": "reino", "roupa:White": "#e6dcc0", "roupa:Red_Dark": "reino", "proc:capa": "reino", "proc:crista": "reino",
                 "gladio:Red": "#5c4528", "gladio:Gold": "#d9b46a", "gladio:Grey": "#b9bdc2",
                 "escudo-redondo:LightWood": "reino", "escudo-redondo:DarkWood": "reino-escuro", "escudo-redondo:Steel": "#c9a227", "escudo-redondo:LightSteel": "#e0bd4a", "escudo-redondo:White": "#e2d6b8" },
        maos: { R: { arq: "gladio.glb", tam: 0.78, pega: -0.36, frente: 0.5, cima: 0.85, guarda: GUARDA_ARMA },
                L: { arq: "escudo-redondo.glb", tam: 0.66, escudo: true, guarda: GUARDA_ESCUDO } },
        elmo: { estilo: "bronze", folga: 1.04, testa: 0.04, bochecha: 0.2, nuca: 0.18, semElmo: [] },
        extras: [["couraca", { estilo: "musculo" }], ["capa", { comprimento: 0.45 }]],
        poses: { parado: "Sword_Idle", andando: "Walk_Loop", trabalhando: "Idle_Loop" },
    },
    // Industrial: soldado italiano de 1915: uniforme cinza-esverdeado, cinturões, capacete de aço e fuzil de ferrolho
    Roma_Industrial: null,
    // Atômica: soldado italiano de hoje: fardamento camuflado, colete, capacete de combate e fuzil de assalto
    Roma_Atomica: null,
    Construtor: {
        roupa: "campones.glb", cabecas: [], quantos: 1,
        tinta: { "roupa:LightBlue": "reino" },
        maos: { R: { arq: "martelo.glb", tam: 0.5, pega: -0.6, frente: 0.9, cima: -0.35 } },
        poses: { parado: "Idle_Loop", andando: "Walk_Loop", trabalhando: "Fixing_Kneeling" },
    },
    // Idade da Pólvora: casaca da cor do reino, calça clara, cinturões cruzados, tricórnio e mosquete
    Mosqueteiro: {
        roupa: "roupa-casaca.glb", cabecas: ["cabeca-barba.glb", "cabeca-curta.glb"], quantos: 3,
        tinta: { "roupa:LightBrown": "reino", "roupa:LightBlue": "#d6cdb8", "roupa:White": "#1d1a18", "roupa:Red_Dark": "#1d1a18", "proc:casaca": "reino", "proc:cockade": "reino", "proc:ombreira": "reino" },
        maos: { R: { proc: "mosquete", tam: 1.5, pega: 0.3, frente: 0.15, cima: 0.98, guarda: GUARDA_ARMA } },
        elmo: { estilo: "tricornio", folga: 1.05, testa: 0.03, bochecha: 0, nuca: 0, semElmo: [] },
        extras: ["casaca", "cinturoes"],
        poses: { parado: "Sword_Idle", andando: "Walk_Loop", trabalhando: "Idle_Loop" },
    },
    // Industrial: uniforme cinza-esverdeado com a cor do reino no lenço, cinturões de couro, capacete de aço e fuzil de ferrolho
    Fuzileiro: {
        roupa: "roupa-casaca.glb", cabecas: ["cabeca-barba.glb", "cabeca-curta.glb"], quantos: 3,
        tinta: { "roupa:LightBrown": "#6f7560", "roupa:LightBlue": "#6f7560", "roupa:White": "#2a2520", "roupa:Red_Dark": "#2a2520" },
        maos: { R: { proc: "fuzil_ferrolho", tam: 1.15, pega: 0.38, frente: 0.9, cima: 0.15, guarda: GUARDA_ARMA } },
        elmo: { estilo: "capacete_ferro", folga: 1.05, testa: 0.03, bochecha: 0, nuca: 0, semElmo: [] },
        extras: ["cinturoes"],
        poses: { parado: "Sword_Idle", andando: "Walk_Loop", trabalhando: "Idle_Loop" },
    },
    // Atômica: o soldado de hoje: fardamento camuflado, colete e capacete de combate, fuzil de assalto, as cores do reino só no ombro
    Soldado: {
        roupa: "roupa-swat.glb", cabecas: ["Swat_Head"], quantos: 3,
        tinta: { "roupa:Swat": "#5b6048", "proc:ombreira": "reino" },
        maos: { R: { proc: "fuzil_assalto", tam: 1.05, pega: 0.38, frente: 0.9, cima: 0.15, guarda: GUARDA_ARMA } },
        extras: ["ombreiras"],
        poses: { parado: "Sword_Idle", andando: "Walk_Loop", trabalhando: "Idle_Loop" },
    },
    // o cientista usa o corpo do camponês, de jaleco claro (a cor do reino fica só no lenço), e estuda em vez de martelar
    Cientista: {
        roupa: "campones.glb", cabecas: [], quantos: 1,
        tinta: { "roupa:LightBlue": "#cfc8b4", "roupa:Brown": "#2e2118", "roupa:Beige": "#9a8f78", "roupa:Red": "reino" },
        maos: {},
        poses: { parado: "Idle_Loop", andando: "Walk_Loop", trabalhando: "Interact" },
    },
    // o colono também usa o corpo do camponês, de roupa de viagem (túnica de lã, lenço da cor do reino) e com a trouxa nas costas
    Colono: {
        roupa: "campones.glb", cabecas: [], quantos: 1,
        tinta: { "roupa:LightBlue": "#8a6a3c", "roupa:Brown": "#3a281a", "roupa:Beige": "#b59d6b", "roupa:Red": "reino" },
        maos: {}, mochila: true,
        poses: { parado: "Idle_Loop", andando: "Walk_Loop", trabalhando: "Fixing_Kneeling" },
    },
};

// Roma reaproveita o que é do mundo todo e só troca o que é romano
TIPOS.Roma_Bronze = { ...TIPOS.Lanceiro, tinta: { ...TIPOS.Lanceiro.tinta, "roupa:LightBrown": "#d6c9a3" } };
TIPOS.Roma_Industrial = { ...TIPOS.Fuzileiro, tinta: { ...TIPOS.Fuzileiro.tinta, "roupa:LightBrown": "#6a7258", "roupa:LightBlue": "#6a7258" } };
TIPOS.Roma_Atomica = { ...TIPOS.Soldado, tinta: { ...TIPOS.Soldado.tinta, "roupa:Swat": "#6a6a50" } };

// ---- Povos: rosto, pele e cabelo de cada região; papéis: postura e corpo de cada função na sociedade ----
// O rosto de cada povo é preservado em todas as eras e em todos os papéis (guerreiro, construtor, cientista, colono).
export const POVOS = {
    // Mediterrâneo: pele azeitonada, cabelo castanho-escuro e encaracolado
    Roma: { pele: ["#d4a275", "#c48f63", "#b98259"], cabelo: ["#2a1b12", "#3a2618", "#1d130d"] },
    // Estepe: pele morena curtida pelo vento e pelo sol, cabelo preto e liso
    Mongolia: { pele: ["#c28b62", "#b57d56", "#a96f4b"], cabelo: ["#120e0c", "#1a1310", "#0e0b0a"] },
    // Leste da Ásia: pele clara e quente, cabelo preto e liso
    China: { pele: ["#e3bd92", "#d8b085", "#ecc9a0"], cabelo: ["#0e0c0b", "#14110f", "#0b0909"] },
};

const ERAS_DO_JOGO = ["Pedra", "Cobre", "Bronze", "Ferro", "Ouro", "Aco", "Polvora", "Industrial", "Atomica"];
const GENERICO_DA_ERA = ["Batedor", "Batedor", "Lanceiro", "Lanceiro", "Guerreiro", "Guerreiro", "Mosqueteiro", "Fuzileiro", "Soldado"];
// Cabelo, chapéu, carga e ferramenta de cada povo e papel (peças em tropas-povos.js), a partir da pesquisa histórica:
//  cabeca: peças de cabelo/chapéu/barba (o cabelo do modelo é escondido); cargas: o que leva nas costas, ombro e cinto;
//  maos: ferramenta na mão. Quem tem "cabeca" também perde o chapéu de palha do camponês.
const SEM_CABELO = { escondeCabelo: true };
const CORPO_DO_CAMPONES = { roupa: "campones.glb", cabecas: ["Farmer_Head"], quantos: 1, tirarChapeu: true, mochila: false };
const POR_POVO = {
    Roma: {
        // trabalhador: gorro de feltro (pileus), cesto de terra nas costas, martelo e prumo no cinto, picareta (dolabra) na mão
        Construtor: { cabeca: ["pileus"], cargas: [["cesto_costas", { carga: "#7a5a3a" }], "ferramentas_cinto"], maos: { R: { proc: "picareta", tam: 0.8, pega: 0.3, frente: 0.3, cima: 0.95 } }, ...SEM_CABELO },
        // colono: a furca com a sarcina no ombro (saco, capa enrolada, panela, pá e cesto) e a bolsa de couro
        Colono: { cabeca: ["cabelo_cheio"], cargas: ["furca_sarcina", ["bolsa", { lado: -0.2 }]], ...SEM_CABELO },
        // estudioso: cabelo cheio, estojo de rolos a tiracolo e um rolo de pergaminho na mão
        Cientista: { cabeca: ["cabelo_cheio"], cargas: ["capsa"], maos: { R: { proc: "rolo_pergaminho", tam: 0.5, pega: 0.5, frente: 0.85, cima: 0.35 } }, ...SEM_CABELO },
    },
    Mongolia: {
        // construtor da ger: maço de madeira, odre no quadril, chapéu de feltro e tranças
        Construtor: { cabeca: ["trancas", "chapeu_feltro", "bigode_fino"], cargas: ["odre"], maos: { R: { proc: "macete", tam: 0.7, pega: 0.3, frente: 0.3, cima: 0.95 } }, ...SEM_CABELO },
        // colono nômade: o rolo de feltro da tenda e as varas nas costas, odre e bolsa
        Colono: { cabeca: ["trancas", "chapeu_feltro"], cargas: ["rolo_feltro", "odre"], ...SEM_CABELO },
        // sábio da estepe: tranças e bigode ralo, bolsa e um rolo
        Cientista: { cabeca: ["trancas", "bigode_fino"], cargas: [["bolsa", { cor: "#5a3d26", lado: -0.2 }]], maos: { R: { proc: "rolo_pergaminho", tam: 0.5, pega: 0.5, frente: 0.85, cima: 0.35, cor: "#cbbd97" } }, ...SEM_CABELO },
    },
    China: {
        // construtor: chapéu cônico de palha, vara com dois cestos de terra e o soquete de terra batida
        Construtor: { cabeca: ["chapeu_palha"], cargas: [["vara_dois_cestos", { a: "terra", b: "terra" }]], maos: { R: { proc: "soquete", tam: 1.0, pega: 0.4, frente: 0.2, cima: 0.97 } }, ...SEM_CABELO },
        // colono: coque cônico e vara com mudas e sementes
        Colono: { cabeca: ["coque_conico"], cargas: [["vara_dois_cestos", { a: "muda", b: "muda" }], ["bolsa", { lado: -0.2, cor: "#7a5a34" }]], ...SEM_CABELO },
        // letrado: gorro guan e feixe de tabuinhas de bambu
        Cientista: { cabeca: ["guan"], cargas: ["feixe_bambu"], maos: { R: { proc: "rolo_pergaminho", tam: 0.5, pega: 0.5, frente: 0.85, cima: 0.35, cor: "#c4a85a", bambu: true } }, ...SEM_CABELO },
    },
};
// guerreiros de cada povo nas eras em que ainda usam o equipamento do povo (a Idade da Pedra à do Aço)
const GUERREIRO_DO_POVO = {
    // Mongólia: sem elmo; chapéu de feltro com pele, tranças, del (túnica longa), aljava com arco curto
    Mongolia: {
        Pedra: { cabeca: ["trancas", "chapeu_feltro", "bigode_fino"], cargas: ["aljava_arco"], extras: ["tunica_longa"] },
        Cobre: { cabeca: ["trancas", "chapeu_feltro", "bigode_fino"], cargas: ["aljava_arco"], extras: ["tunica_longa"] },
        Bronze: { cabeca: ["trancas", "chapeu_feltro", "bigode_fino"], cargas: ["aljava_arco", "odre"], extras: ["tunica_longa"], sem: ["elmo", "grevas"] },
        Ferro: { cabeca: ["trancas", "chapeu_feltro", "bigode_fino"], cargas: ["aljava_arco", "odre"], extras: ["tunica_longa"], sem: ["elmo", "grevas"] },
        Ouro: { cabeca: ["trancas", "chapeu_feltro", "bigode_fino"], cargas: ["aljava_arco", "odre"], extras: ["tunica_longa"], sem: ["elmo"] },
        Aco: { cabeca: ["trancas", "chapeu_feltro", "bigode_fino"], cargas: ["aljava_arco", "odre"], extras: ["tunica_longa", "capa"], sem: ["elmo"] },
    },
    // China: sem elmo (o exército Qin ia de cabeça descoberta); coque cônico e capuz vermelho na infantaria, coque chato nos oficiais
    China: {
        Pedra: { cabeca: ["coque_conico"] },
        Cobre: { cabeca: ["coque_conico", "bigode8"] },
        Bronze: { cabeca: ["capuz", "bigode8"], sem: ["elmo", "grevas"] },
        Ferro: { cabeca: ["capuz", "bigode8"], sem: ["elmo", "grevas"], extras: ["tunica_longa"] },
        Ouro: { cabeca: ["coque_chato", "bigode8"], sem: ["elmo"], extras: ["tunica_longa"] },
        Aco: { cabeca: ["coque_chato", "bigode8"], sem: ["elmo"], extras: ["tunica_longa", "capa"] },
    },
};
for (const povo of Object.keys(POVOS)) {
    if (povo !== "Roma") ERAS_DO_JOGO.forEach((e, k) => {
        const base = { ...TIPOS[GENERICO_DA_ERA[k]] }, d = GUERREIRO_DO_POVO[povo]?.[e];
        if (d) {
            base.cabeca = d.cabeca; base.cargas = d.cargas; base.escondeCabelo = true;
            base.tinta = { ...base.tinta, "proc:tunica": "reino", "proc:capa": "reino" };
            if (d.extras) base.extras = d.extras;
            else if (base.extras) base.extras = base.extras.filter(x => (Array.isArray(x) ? x[0] : x) !== "couraca");
            if (d.sem?.includes("elmo")) delete base.elmo;
            if (d.sem?.includes("grevas") && base.extras) base.extras = base.extras.filter(x => x !== "grevas");
            if (!base.extras?.length) delete base.extras;
        } else base.cabeca = [povo === "Mongolia" ? "bigode_fino" : "bigode8"];
        TIPOS[`${povo}_${e}`] = base;
    });
    for (const papel of ["Construtor", "Cientista", "Colono"]) {
        const extra = POR_POVO[povo]?.[papel] ?? {};
        TIPOS[`${povo}_${papel}`] = { ...TIPOS[papel], ...CORPO_DO_CAMPONES, ...extra, maos: extra.maos ?? {}, tinta: { ...TIPOS[papel].tinta } };
    }
    for (const k of Object.keys(TIPOS)) if (k.startsWith(povo + "_")) TIPOS[k].povo = povo;
}

/**
 * Corpo e postura de cada papel. curva = quanto o tronco se inclina para a frente (radianos; negativo = peito aberto),
 * cabeca = quanto a cabeça se inclina a mais (negativo compensa a curva do tronco: as costas curvam, mas o olhar continua à frente); largura/altura/prof = proporção do corpo.
 *  guerreiro: ereto, ombros largos, peito aberto
 *  batedor (Pedra e Cobre): magro, meio agachado, alerta
 *  construtor: ombros e costas largos, curvado de tanto carregar peso
 *  cientista: alto e magro, cabeça baixa de tanto ler e observar
 *  colono: robusto, curvado sob a carga da viagem
 */
export const PAPEIS = {
    guerreiro: { curva: -0.07, cabeca: 0.05, largura: 1.07, altura: 1.04, prof: 1.05 },
    batedor: { curva: 0.16, cabeca: -0.15, largura: 0.96, altura: 0.99, prof: 0.96 },
    construtor: { curva: 0.40, cabeca: -0.37, largura: 1.1, altura: 0.96, prof: 1.12 },
    cientista: { curva: 0.22, cabeca: -0.17, largura: 0.92, altura: 1.05, prof: 0.9 },
    colono: { curva: 0.32, cabeca: -0.29, largura: 1.03, altura: 0.97, prof: 1.06 },
};

function papelDe(tipo) {
    if (/Construtor$/.test(tipo)) return "construtor";
    if (/Cientista$/.test(tipo)) return "cientista";
    if (/Colono$/.test(tipo)) return "colono";
    if (tipo === "Batedor" || /_(Pedra|Cobre)$/.test(tipo)) return "batedor";
    return "guerreiro";
}

// ossos da biblioteca de animações -> ossos dos nossos corpos
const OSSOS = new Map(Object.entries({
    "DEF-hips": "Hips", "DEF-spine.001": "Abdomen", "DEF-spine.002": "Torso", "DEF-spine.003": "Chest",
    "DEF-neck": "Neck", "DEF-head": "Head",
}));
for (const l of ["L", "R"]) {
    const par = (a, b) => OSSOS.set(`DEF-${a}.${l}`, `${b}.${l}`);
    par("shoulder", "Shoulder"); par("upper_arm", "UpperArm"); par("forearm", "LowerArm"); par("hand", "Hand");
    par("thigh", "UpperLeg"); par("shin", "LowerLeg"); par("foot", "Foot");
    for (const [d, n] of [["f_index", "Index"], ["f_middle", "Middle"], ["f_ring", "Ring"], ["f_pinky", "Pinky"]])
        for (let k = 1; k <= 3; k++) par(`${d}.0${k}`, `${n}${k + 1}`);
    par("thumb.02", "Thumb2"); par("thumb.03", "Thumb3");
}
const DEDOS = /^(Index|Middle|Ring|Pinky|Thumb)\d\.(L|R)$/;

const V = (x, y, z) => new BABYLON.Vector3(x, y, z);
let animacoes = null; // AssetContainer com o esqueleto da biblioteca e as animações

async function carregarAnimacoes(scene, pasta) {
    if (animacoes && animacoes.scene === scene) return animacoes;
    animacoes = await BABYLON.SceneLoader.LoadAssetContainerAsync(pasta, "animacoes.glb", scene);
    return animacoes;
}

/** Junta ao corpo as malhas de outro arquivo do mesmo pacote (mesmo esqueleto). */
function vestir(corpo, extra, prefixo) {
    const esqueleto = corpo.skeletons[0];
    const pai = corpo.meshes.find(m => m.skeleton)?.parent ?? corpo.meshes[0];
    const levadas = [];
    for (const m of extra.meshes) {
        if (!m.skeleton) continue;
        m.skeleton = esqueleto;
        m.parent = pai;
        m.name = prefixo + m.name;
        levadas.push(m);
        corpo.meshes.push(m);
        for (const mat of [m.material].filter(Boolean)) if (!corpo.materials.includes(mat)) corpo.materials.push(mat);
    }
    return levadas;
}

function renomearMateriais(container, prefixo, malhas) {
    for (const m of malhas) if (m.material && !m.material.name.includes(":")) m.material.name = prefixo + ":" + m.material.name;
}

/** Monta uma base (x, y, z) a partir do eixo principal y. */
function baseDe(y, dica) {
    y = y.normalize();
    let x = BABYLON.Vector3.Cross(y, dica);
    if (x.lengthSquared() < 1e-4) x = BABYLON.Vector3.Cross(y, V(0, 0, 1));
    x.normalize();
    const z = BABYLON.Vector3.Cross(x, y).normalize();
    return BABYLON.Quaternion.RotationQuaternionFromAxis(x, y, z);
}

async function carregarItem(scene, pasta, arq, nome, corpo) {
    const c = await BABYLON.SceneLoader.LoadAssetContainerAsync(pasta, arq, scene);
    c.addAllToScene(); // o corpo já está na cena durante a montagem
    const raiz = c.meshes[0];
    raiz.name = nome + "_raiz";
    const suporte = new BABYLON.TransformNode(nome, scene);
    raiz.parent = suporte;
    renomearMateriais(c, nome.replace(/\..*/, ""), c.meshes);
    corpo.transformNodes.push(suporte, ...c.transformNodes);
    corpo.meshes.push(...c.meshes);
    for (const mat of c.materials) if (!corpo.materials.includes(mat)) corpo.materials.push(mat);
    corpo.textures.push(...c.textures);
    return { suporte, raiz };
}

/** Gira um osso (pequenos giros em volta dos 3 eixos) até ele apontar o mais perto possível de "alvo". */
function apontar(osso, ponta, alvo) {
    const q0 = osso.rotationQuaternion.clone();
    let melhor = { custo: Infinity, q: q0 };
    let passo = 0.4, atual = q0;
    for (let volta = 0; volta < 6; volta++) {
        let base = melhor.q;
        for (let ix = -3; ix <= 3; ix++) for (let iy = -3; iy <= 3; iy++) for (let iz = -3; iz <= 3; iz++) {
            const q = base.multiply(BABYLON.Quaternion.FromEulerAngles(ix * passo, iy * passo, iz * passo));
            osso.rotationQuaternion = q;
            osso.computeWorldMatrix(true); ponta.computeWorldMatrix(true);
            const d = ponta.getAbsolutePosition().subtract(osso.getAbsolutePosition()).normalize();
            const custo = BABYLON.Vector3.Distance(d, alvo) + 0.002 * (Math.abs(ix) + Math.abs(iy) + Math.abs(iz));
            if (custo < melhor.custo) melhor = { custo, q };
        }
        passo /= 2.5;
    }
    osso.rotationQuaternion = melhor.q;
    osso.computeWorldMatrix(true);
}

/**
 * Elmo de metal sob medida para UMA cabeça. Tudo vem de medidas tiradas do rosto (veja montarMolde):
 * o aro fica logo acima das sobrancelhas, a cúpula abraça o cabelo, o nasal desce pelo nariz,
 * as bochecheiras ficam ao lado das orelhas (atrás dos olhos) e a aba protege a nuca.
 * Medidas em unidades do osso da cabeça. O "suporte" tem a origem no centro do aro:
 * x = de orelha a orelha, y = para cima, z = para a frente do rosto.
 */
function elmoAberto(scene, corpo, nome, g) {
    const suporte = new BABYLON.TransformNode(nome, scene);
    const ferro = new BABYLON.PBRMaterial(nome + ":ferro", scene);
    const antigo = g.estilo === "bronze";   // Idade Antiga: elmo todo de bronze, com crista de crina da cor do reino
    ferro.albedoColor = antigo ? new BABYLON.Color3(0.5, 0.33, 0.13) : new BABYLON.Color3(0.34, 0.35, 0.36); ferro.metallic = antigo ? 0.85 : 0.75; ferro.roughness = antigo ? 0.45 : 0.58;
    ferro.backFaceCulling = false; ferro.twoSidedLighting = true;
    const bronze = new BABYLON.PBRMaterial(nome + ":bronze", scene);
    bronze.albedoColor = antigo ? new BABYLON.Color3(0.62, 0.45, 0.2) : new BABYLON.Color3(0.42, 0.31, 0.17); bronze.metallic = 0.8; bronze.roughness = 0.5;
    const dupla = BABYLON.Mesh.DOUBLESIDE;
    const partes = [];
    const parte = (m, mat, pai = suporte) => { m.material = mat; m.parent = pai; m.isPickable = false; partes.push(m); return m; };
    const { largura, fundura, altura, e } = g;
    // cúpula: não é uma meia-esfera fixa; cada ponto dela é empurrado para fora até passar do cabelo (g.raio),
    // então o cabelo nunca atravessa o metal e sobra só uma brecha pequena
    const NA = 36, NE = 10, pos = [], idx = [];
    const ponto = (az, el, k = 1) => {
        const n = [Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)];
        const r = g.raio(n) * k;
        return [n[0] * r * largura / 2, n[1] * r * altura, n[2] * r * fundura / 2];
    };
    for (let j = 0; j <= NE; j++) for (let i = 0; i < NA; i++) pos.push(...ponto(i / NA * Math.PI * 2, j / NE * Math.PI / 2));
    for (let j = 0; j < NE; j++) for (let i = 0; i < NA; i++) {
        const A = j * NA + i, B = j * NA + (i + 1) % NA, C = (j + 1) * NA + i, D = (j + 1) * NA + (i + 1) % NA;
        idx.push(A, C, B, B, C, D);
    }
    const cupula = parte(new BABYLON.Mesh(nome + "_cupula", scene), ferro);
    const vd = new BABYLON.VertexData(); vd.positions = pos; vd.indices = idx;
    const nor = []; BABYLON.VertexData.ComputeNormals(pos, idx, nor); vd.normals = nor; vd.applyToMesh(cupula);
    // aro de bronze na borda da cúpula, logo acima das sobrancelhas
    const anel = []; for (let i = 0; i <= NA; i++) anel.push(V(...ponto(i / NA * Math.PI * 2, 0, 1.003)));
    parte(BABYLON.MeshBuilder.CreateTube(nome + "_aro", { path: anel, radius: e * 0.55, tessellation: 6, cap: BABYLON.Mesh.NO_CAP }, scene), bronze);
    // friso que segue a curva da cúpula, da testa até a nuca
    const arco = [];
    for (let i = 0; i <= 14; i++) {
        const a = 0.15 + (Math.PI - 0.3) * i / 14;               // 0 = frente, pi = nuca
        arco.push(V(...ponto(a < Math.PI / 2 ? 0 : Math.PI, a < Math.PI / 2 ? a : Math.PI - a, 1.01)));
    }
    parte(BABYLON.MeshBuilder.CreateTube(nome + "_crista", { path: arco, radius: e * 0.5, tessellation: 6, cap: BABYLON.Mesh.CAP_ALL }, scene), bronze);
    if (antigo) {
        // penacho de crina: uma faixa em pé sobre a crista, mais alta no meio e franjada na ponta
        const base = [], topo = [];
        for (let i = 0; i <= 14; i++) {
            const a = 0.1 + (Math.PI - 0.2) * i / 14;
            const q = ponto(a < Math.PI / 2 ? 0 : Math.PI, a < Math.PI / 2 ? a : Math.PI - a, 1.01);
            base.push(V(q[0], q[1], q[2]));
            const alto = altura * (0.12 + 0.5 * Math.pow(Math.sin(Math.PI * i / 14), 0.8)) + (i > 10 ? altura * 0.06 * ((i % 2) ? 1 : -1) : 0);
            topo.push(V(q[0], q[1] + alto, q[2] + (a > Math.PI / 2 ? -alto * 0.18 : alto * 0.06)));
        }
        const crina = BABYLON.MeshBuilder.CreateRibbon(nome + "_crina", { pathArray: [base, topo], sideOrientation: BABYLON.Mesh.DOUBLESIDE }, scene);
        const mCrina = new BABYLON.PBRMaterial(nome + "proc:crista", scene);
        mCrina.name = "proc:crista"; mCrina.albedoColor = new BABYLON.Color3(0.5, 0.05, 0.04); mCrina.metallic = 0; mCrina.roughness = 0.95;
        mCrina.backFaceCulling = false; mCrina.twoSidedLighting = true;
        parte(crina, mCrina);
        corpo.materials.push(mCrina);
    }
    // nasal: tira fina que acompanha o contorno do nariz (caminho medido no rosto)
    parte(BABYLON.MeshBuilder.CreateTube(nome + "_nasal", { path: g.nasal, radius: e * 0.6, tessellation: 5, cap: BABYLON.Mesh.CAP_ALL }, scene), bronze);
    // bochecheiras: uma placa de cada lado, na altura das orelhas
    for (const b of g.bochechas) {
        const placa = parte(BABYLON.MeshBuilder.CreateBox(nome + "_bochecha", { width: e * 0.7, height: b.alto, depth: b.comp }, scene), ferro);
        placa.position = V(b.x, -b.alto / 2 + e * 0.3, b.z);
        placa.rotation.z = -Math.sign(b.x) * 0.1; // a base se fecha um pouco, junto da mandíbula
    }
    // aba da nuca: uma faixa que desce do aro e também passa por fora do cabelo (g.raioNuca)
    const NB = 18, LINHAS = 3, posN = [], idxN = [];
    for (let j = 0; j < LINHAS; j++) for (let i = 0; i <= NB; i++) {
        const az = Math.PI - 1.45 + 2.9 * i / NB, y = -g.nuca * j / (LINHAS - 1);
        const r = Math.max(g.raio([Math.sin(az), 0, Math.cos(az)]), g.raioNuca(az, y, g.nuca)) * (1 + 0.012 * j);
        posN.push(Math.sin(az) * r * largura / 2, y, Math.cos(az) * r * fundura / 2);
    }
    for (let j = 0; j < LINHAS - 1; j++) for (let i = 0; i < NB; i++) {
        const A = j * (NB + 1) + i, B = A + 1, C = A + NB + 1, D = C + 1;
        idxN.push(A, C, B, B, C, D);
    }
    const nuca = parte(new BABYLON.Mesh(nome + "_nuca", scene), ferro);
    const vn = new BABYLON.VertexData(); vn.positions = posN; vn.indices = idxN;
    const norN = []; BABYLON.VertexData.ComputeNormals(posN, idxN, norN); vn.normals = norN; vn.applyToMesh(nuca);
    for (const m of partes) corpo.meshes.push(m);
    corpo.transformNodes.push(suporte);
    corpo.materials.push(ferro, bronze);
    return suporte;
}

// ---------- peças feitas por código: armas, armaduras e chapéus de cada povo e era ----------

function pbr(scene, nome, cor, { metal = 0, rug = 0.9, emissivo = null, dupla = false } = {}) {
    const m = new BABYLON.PBRMaterial("proc:" + nome, scene);
    m.albedoColor = BABYLON.Color3.FromHexString(cor).toLinearSpace(); m.metallic = metal; m.roughness = rug;
    if (emissivo) m.emissiveColor = BABYLON.Color3.FromHexString(emissivo).toLinearSpace();
    if (dupla) { m.backFaceCulling = false; m.twoSidedLighting = true; }
    return m;
}

/** Arma ou escudo feito por código. Eixo y = comprimento, a origem do suporte é a pega; escudos olham para +z. */
function itemProc(scene, tipo, nome, corpo, op = {}) {
    const suporte = new BABYLON.TransformNode(nome, scene);
    const raiz = new BABYLON.TransformNode(nome + "_raiz", scene);
    raiz.parent = suporte;
    const partes = [];
    const caixa = (n, mat, w, h, d, x, y, z, giro = 0) => {
        const m = BABYLON.MeshBuilder.CreateBox(nome + n, { width: w, height: h, depth: d }, scene);
        m.material = mat; m.parent = raiz; m.position = V(x, y, z); m.rotation.z = giro; partes.push(m); return m;
    };
    const cil = (n, mat, d, h, x, y, z, dTopo = d, seg = 10) => {
        const m = BABYLON.MeshBuilder.CreateCylinder(nome + n, { diameterBottom: d, diameterTop: dTopo, height: h, tessellation: seg }, scene);
        m.material = mat; m.parent = raiz; m.position = V(x, y, z); partes.push(m); return m;
    };
    if (tipo === "mosquete") {
        const madeira = pbr(scene, "madeira", "#6b4423", { rug: 0.75 }), ferro = pbr(scene, "ferro", "#4a4d51", { metal: 0.5, rug: 0.45 }), latao = pbr(scene, "latao", "#b58d3e", { metal: 0.5, rug: 0.4 });
        caixa("_coronha", madeira, 0.07, 0.2, 0.11, 0, 0.1, 0, 0);
        caixa("_pescoco", madeira, 0.045, 0.2, 0.06, 0, 0.29, 0);
        caixa("_fuste", madeira, 0.04, 0.5, 0.045, 0, 0.64, 0);
        cil("_cano", ferro, 0.028, 0.78, 0, 0.66, 0.0, 0.028, 8);
        for (const y of [0.45, 0.66, 0.86]) cil("_anel" + y, latao, 0.045, 0.025, 0, y, 0, 0.045, 8);
        caixa("_fecho", ferro, 0.075, 0.07, 0.03, 0.025, 0.31, 0);
        caixa("_cao", ferro, 0.02, 0.05, 0.02, 0.0, 0.37, 0, 0.5);
        cil("_vareta", ferro, 0.012, 0.6, 0, 0.62, -0.04, 0.012, 5);
    } else if (tipo === "fuzil_ferrolho") {
        // fuzil de ferrolho (1900-1945): coronha de madeira, cano longo de aço, ferrolho e carregador embutido
        const madeira = pbr(scene, "madeira", "#7a5530", { rug: 0.7 }), aco = pbr(scene, "aco", "#3b3f44", { metal: 0.45, rug: 0.45 });
        caixa("_coronha", madeira, 0.055, 0.3, 0.1, 0, 0.15, 0, 0);
        caixa("_pescoco", madeira, 0.04, 0.16, 0.055, 0, 0.36, 0.0);
        caixa("_fuste", madeira, 0.038, 0.6, 0.045, 0, 0.7, 0);
        cil("_cano", aco, 0.022, 0.95, 0, 0.76, 0, 0.02, 8);
        caixa("_ferrolho", aco, 0.075, 0.016, 0.016, 0.035, 0.4, 0);
        caixa("_carregador", aco, 0.03, 0.1, 0.05, 0, 0.36, -0.045);
        caixa("_mira", aco, 0.015, 0.03, 0.03, 0, 1.22, 0.015);
    } else if (tipo === "fuzil_assalto") {
        // fuzil de assalto de hoje: polímero escuro, coronha curta, carregador curvo, trilho e mira
        const preto = pbr(scene, "preto", "#24272b", { metal: 0.25, rug: 0.55 }), cinza = pbr(scene, "cinza", "#3d4147", { metal: 0.35, rug: 0.5 });
        caixa("_coronha", preto, 0.05, 0.26, 0.1, 0, 0.14, 0);
        caixa("_corpo", preto, 0.065, 0.4, 0.095, 0, 0.45, 0);
        caixa("_guarda", cinza, 0.055, 0.28, 0.075, 0, 0.8, 0);
        cil("_cano", cinza, 0.024, 0.3, 0, 1.08, 0, 0.022, 8);
        caixa("_carregador", preto, 0.035, 0.17, 0.06, 0, 0.36, -0.085, 0.15);
        caixa("_punho", preto, 0.042, 0.12, 0.05, 0, 0.3, -0.07, -0.25);
        caixa("_trilho", cinza, 0.025, 0.36, 0.02, 0, 0.5, 0.06);
        caixa("_mira", cinza, 0.03, 0.06, 0.035, 0, 0.64, 0.085);
    } else if (tipo === "machado_cobre") {
        // machado de cobre: lâmina chata e larga, avermelhada, encaixada num cabo de madeira
        const cabo = pbr(scene, "cabo", "#5b3d22", { rug: 0.85 }), cobre = pbr(scene, "cobre", "#b8693a", { metal: 0.45, rug: 0.4 }), corda = pbr(scene, "corda", "#b79b6a", { rug: 0.95 });
        cil("_cabo", cabo, 0.035, 0.95, 0, 0.45, 0, 0.03, 6);
        const lamina = BABYLON.MeshBuilder.CreateCylinder(nome + "_lamina", { diameterTop: 0.03, diameterBottom: 0.2, height: 0.19, tessellation: 4 }, scene);
        lamina.material = cobre; lamina.parent = raiz; lamina.rotation.z = Math.PI / 2; lamina.position = V(0.1, 0.88, 0); lamina.scaling.z = 0.22; partes.push(lamina);
        for (const y of [0.83, 0.93]) cil("_amarra" + y, corda, 0.056, 0.03, 0, y, 0, 0.056, 7);
    } else if (tipo === "machado_pedra") {
        const cabo = pbr(scene, "cabo", "#5b3d22", { rug: 0.85 }), pedra = pbr(scene, "pedra", "#6f6c66", { rug: 0.95 }), corda = pbr(scene, "corda", "#b79b6a", { rug: 0.95 });
        cil("_cabo", cabo, 0.035, 0.95, 0, 0.45, 0, 0.03, 6);
        // cabeça: pedra polida em cunha, presa de lado ao cabo com tiras de couro cru
        const lamina = BABYLON.MeshBuilder.CreateCylinder(nome + "_lamina", { diameterTop: 0.02, diameterBottom: 0.15, height: 0.2, tessellation: 5 }, scene);
        lamina.material = pedra; lamina.parent = raiz; lamina.rotation.z = Math.PI / 2; lamina.position = V(0.1, 0.9, 0); lamina.scaling.z = 0.45; partes.push(lamina);
        for (const y of [0.84, 0.96]) cil("_amarra" + y, corda, 0.058, 0.035, 0, y, 0, 0.058, 7);
    } else if (tipo === "picareta") {
        // dolabra romana: cabo de madeira com uma ponta de picareta de um lado e uma enxada chata do outro
        const cabo = pbr(scene, "cabo", "#5b3d22", { rug: 0.85 }), ferro = pbr(scene, "ferro", "#4a4d51", { metal: 0.4, rug: 0.5 });
        cil("_cabo", cabo, 0.036, 1.0, 0, 0.47, 0, 0.032, 6);
        const ponta = BABYLON.MeshBuilder.CreateCylinder(nome + "_ponta", { diameterTop: 0.01, diameterBottom: 0.055, height: 0.3, tessellation: 5 }, scene);
        ponta.material = ferro; ponta.parent = raiz; ponta.rotation.z = -Math.PI / 2; ponta.position = V(-0.17, 0.92, 0); partes.push(ponta);
        caixa("_enxada", ferro, 0.17, 0.12, 0.022, 0.1, 0.9, 0, -0.18);
        caixa("_olho", ferro, 0.06, 0.07, 0.06, 0, 0.93, 0);
    } else if (tipo === "macete") {
        // maço de madeira da estepe: cabo curto e cabeça cilíndrica de tronco, para cravar as varas da ger
        const cabo = pbr(scene, "cabo", "#6a4a2a", { rug: 0.85 }), tronco = pbr(scene, "tronco", "#8a6a42", { rug: 0.9 }), couro = pbr(scene, "couro", "#3b2a1a", { rug: 0.9 });
        cil("_cabo", cabo, 0.034, 0.85, 0, 0.4, 0, 0.03, 6);
        const cab = cil("_cabeca", tronco, 0.17, 0.26, 0, 0.88, 0, 0.17, 9); cab.rotation.z = Math.PI / 2;
        cil("_tira", couro, 0.18, 0.03, 0, 0.88, 0, 0.18, 9).rotation.z = Math.PI / 2;
    } else if (tipo === "soquete") {
        // soquete de terra batida (hangtu): vara comprida e uma cabeça de madeira pesada e chata, usada entre as formas de tábua
        const vara = pbr(scene, "vara", "#7d5a35", { rug: 0.85 }), pesada = pbr(scene, "pesada", "#6b6258", { rug: 0.95 }), corda = pbr(scene, "corda", "#b79b6a", { rug: 0.95 });
        cil("_vara", vara, 0.04, 1.15, 0, 0.57, 0, 0.035, 6);
        cil("_cabeca", pesada, 0.2, 0.17, 0, 0.08, 0, 0.14, 8);
        for (const y of [0.18, 0.26]) cil("_amarra" + y, corda, 0.07, 0.03, 0, y, 0, 0.07, 7);
    } else if (tipo === "rolo_pergaminho") {
        // rolo de escrita: pergaminho enrolado em duas varetas (Roma, Mongólia) ou tabuinhas de bambu amarradas (China)
        const bambu = !!op.bambu;
        const papel = pbr(scene, "pergaminho", op.cor ?? "#e6dcc0", { rug: 1 }), vareta = pbr(scene, "vareta", "#6b4423", { rug: 0.8 }), fita = pbr(scene, "fita", "#8a3b2c", { rug: 0.9 });
        cil("_rolo", papel, 0.1, 0.7, 0, 0.5, 0, 0.1, 10);
        for (const y of [0.12, 0.88]) cil("_vareta" + y, vareta, 0.04, 0.05, 0, y, 0, 0.04, 6);
        cil("_fita", fita, 0.108, 0.06, 0, 0.5, 0, 0.108, 10);
        if (bambu) for (let i = 0; i < 5; i++) caixa("_tabua" + i, papel, 0.018, 0.7, 0.01, (i - 2) * 0.026, 0.5, 0.055);
    } else if (tipo === "scutum") {
        // escudo retangular e curvo, com umbo de bronze, friso claro e uma tira de metal no meio: o "scutum" da legião
        const pano = pbr(scene, "escudo", "#808080", { rug: 0.7, dupla: true }), metal = pbr(scene, "ferro", "#b58d3e", { metal: 0.45, rug: 0.4 }), borda = pbr(scene, "borda", "#e2d6b8", { rug: 0.8 });
        const R = 0.34, th = 0.62, alt = 0.8;
        const curva = (y, k = 1) => { const c = []; for (let i = 0; i <= 10; i++) { const f = -th + 2 * th * i / 10; c.push(V(R * k * Math.sin(f), y, R * (Math.cos(f) - Math.cos(th)) * k)); } return c; };
        const folha = BABYLON.MeshBuilder.CreateRibbon(nome + "_folha", { pathArray: [curva(-alt / 2), curva(-alt / 4), curva(0), curva(alt / 4), curva(alt / 2)], sideOrientation: BABYLON.Mesh.DOUBLESIDE }, scene);
        folha.material = pano; folha.parent = raiz; partes.push(folha);
        for (const y of [alt / 2, -alt / 2]) {
            const fita = BABYLON.MeshBuilder.CreateTube(nome + "_friso" + y, { path: curva(y, 1.004), radius: 0.017, tessellation: 5 }, scene);
            fita.material = borda; fita.parent = raiz; partes.push(fita);
        }
        for (const x of [-th, th]) {
            const lado = [V(R * Math.sin(x), -alt / 2, R * (Math.cos(x) - Math.cos(th))), V(R * Math.sin(x), alt / 2, R * (Math.cos(x) - Math.cos(th)))];
            const fita = BABYLON.MeshBuilder.CreateTube(nome + "_borda" + x, { path: lado, radius: 0.017, tessellation: 5 }, scene);
            fita.material = borda; fita.parent = raiz; partes.push(fita);
        }
        const tira = BABYLON.MeshBuilder.CreateBox(nome + "_tira", { width: 0.05, height: alt * 0.98, depth: 0.012 }, scene);
        tira.material = metal; tira.parent = raiz; tira.position = V(0, 0, R * (1 - Math.cos(th)) * 0 + 0.0 + 0.016); partes.push(tira);
        const meio = BABYLON.MeshBuilder.CreateSphere(nome + "_umbo", { diameter: 0.17, segments: 8, slice: 0.5 }, scene);
        meio.material = metal; meio.parent = raiz; meio.rotation.x = Math.PI / 2; meio.position = V(0, 0, 0.012); partes.push(meio);
        const raio = BABYLON.MeshBuilder.CreateBox(nome + "_raio", { width: 0.3, height: 0.05, depth: 0.012 }, scene);
        raio.material = metal; raio.parent = raiz; raio.position = V(0, 0, 0.014); partes.push(raio);
    }
    for (const m of partes) { m.isPickable = false; corpo.meshes.push(m); if (m.material && !corpo.materials.includes(m.material)) corpo.materials.push(m.material); }
    corpo.transformNodes.push(suporte, raiz);
    return { suporte, raiz };
}

/** Prende um nó (com a posição e a rotação do mundo na pose atual) ao osso, para acompanhar a animação. */
function fixarNoOsso(corpo, osso, filhos, posMundo, rotMundo) {
    const no = new BABYLON.TransformNode("extra_" + osso.name, osso.getScene());
    no.rotationQuaternion = rotMundo; no.position = posMundo;
    no.setParent(osso);
    for (const m of filhos) { m.parent = no; corpo.meshes.push(m); if (m.material && !corpo.materials.includes(m.material)) corpo.materials.push(m.material); m.isPickable = false; }
    corpo.transformNodes.push(no);
    return no;
}

/** Corte do corpo na altura y (vértices a menos de 2,5 cm, sem os braços): largura, profundidade e centro. */
function secaoDoCorpo(corpo, y, meia = 0.24) {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const m of corpo.meshes) {
        if (!m.getPositionData || /elmo|extra/.test(m.name) || !m.skeleton) continue;
        m.computeWorldMatrix(true);
        const d = m.getPositionData(true); if (!d) continue;
        const w = m.getWorldMatrix();
        for (let k = 0; k < d.length; k += 3) {
            const q = BABYLON.Vector3.TransformCoordinates(V(d[k], d[k + 1], d[k + 2]), w);
            if (Math.abs(q.y - y) < 0.025 && Math.abs(q.x) < meia) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); z0 = Math.min(z0, q.z); z1 = Math.max(z1, q.z); }
        }
    }
    if (x0 > x1) return { cx: 0, cz: 0.05, larg: 0.24, prof: 0.2, z0: -0.05, z1: 0.15 };
    return { cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, larg: x1 - x0, prof: z1 - z0, z0, z1 };
}

/** Medidas do corpo na pose em T, para vestir peças por cima. */
function medir(ctx) {
    const { pos } = ctx;
    return { alt: pos("Head").subtract(pos("Hips")).length(), larg: pos("UpperArm.R").subtract(pos("UpperArm.L")).length(), yQuadril: pos("Hips").y, yTorso: pos("Torso").y, yPeito: pos("Chest").y, yPescoco: pos("Neck").y };
}

const QUAD = () => BABYLON.Quaternion.Identity();   // as peças são medidas no mundo, na pose em T: eixos do mundo

const EXTRAS = {
    // couraça: peitoral e costas. estilo "musculo" (bronze, com a forma do tronco) ou "aco" (peitoral com crista central e abas na cintura)
    couraca(ctx, o = {}) {
        const { scene, nos, corpo } = ctx;
        const { alt, yTorso, yPeito } = medir(ctx);
        const yM = (yTorso + yPeito) / 2;
        const cortes = [yM - alt * 0.12, yM, yM + alt * 0.12].map(y => secaoDoCorpo(corpo, y));
        const z0 = Math.min(...cortes.map(c => c.z0)), z1 = Math.max(...cortes.map(c => c.z1));
        const s = { cx: 0, cz: (z0 + z1) / 2 + 0.008, larg: Math.max(...cortes.map(c => c.larg)), prof: z1 - z0 };
        const aco = o.estilo === "aco";
        const mat = aco ? pbr(scene, "peitoral", "#8d9399", { metal: 0.4, rug: 0.42 }) : pbr(scene, "bronze", "#b98a3e", { metal: 0.45, rug: 0.4 });
        const bruto = BABYLON.MeshBuilder.CreateSphere("couraca", { diameterX: s.larg * 1.18, diameterY: alt * 0.5, diameterZ: s.prof * 1.28, segments: 14 }, scene);
        bruto.material = mat;
        const partes = [bruto];
        if (aco) {
            const crista = BABYLON.MeshBuilder.CreateBox("couraca_crista", { width: s.larg * 0.05, height: alt * 0.4, depth: s.prof * 0.1 }, scene);
            crista.material = mat; crista.position = V(0, -alt * 0.02, s.prof * 0.58); partes.push(crista);
            const aba = BABYLON.MeshBuilder.CreateCylinder("couraca_abas", { diameterTop: s.larg * 0.9, diameterBottom: s.larg * 1.25, height: alt * 0.12, tessellation: 14 }, scene);
            aba.material = mat; aba.position.y = -alt * 0.27; aba.scaling.z = s.prof / s.larg * 1.1; partes.push(aba);
        } else {
            const friso = BABYLON.MeshBuilder.CreateTorus("couraca_friso", { diameter: s.larg * 0.95, thickness: s.larg * 0.045, tessellation: 18 }, scene);
            friso.material = mat; friso.scaling.z = s.prof / s.larg * 1.05; friso.position.y = -alt * 0.23; partes.push(friso);
        }
        partes.slice(1).forEach(m => m.parent = bruto);
        fixarNoOsso(corpo, nos.get("Chest"), [bruto], V(s.cx, yM + alt * 0.015, s.cz), QUAD());
        for (const m of partes.slice(1)) { corpo.meshes.push(m); m.isPickable = false; if (!corpo.materials.includes(m.material)) corpo.materials.push(m.material); }
    },
    // lorica segmentata: faixas de aço sobrepostas em volta do tronco, ombreiras e cinto com tiras
    segmentata(ctx) {
        const { scene, nos, corpo, pos, cima } = ctx;
        const { alt, yPeito, yQuadril, yPescoco } = medir(ctx);
        const aco = pbr(scene, "lorica", "#9aa0a6", { metal: 0.4, rug: 0.4 }), couro = pbr(scene, "couro", "#4c331c", { rug: 0.85 }), latao = pbr(scene, "latao", "#b58d3e", { metal: 0.45, rug: 0.4 });
        const topo = yPeito + alt * 0.04, base = yQuadril + alt * 0.1, N = 6, passo = (topo - base) / N;
        for (let i = 0; i < N; i++) {
            const y = topo - passo * (i + 0.5), s = secaoDoCorpo(corpo, y);
            const anel = BABYLON.MeshBuilder.CreateCylinder("lorica_" + i, { diameterTop: 1, diameterBottom: 1.04, height: passo * 1.22, tessellation: 18 }, scene);
            anel.material = aco; anel.scaling = V(s.larg * 1.2, 1, s.prof * 1.22);
            const matI = i % 2 ? aco : pbr(scene, "lorica" + i, "#868c92", { metal: 0.4, rug: 0.42 }); anel.material = matI;
            fixarNoOsso(corpo, nos.get(i < 2 ? "Chest" : "Torso"), [anel], V(s.cx, y, s.cz), QUAD());
        }
        // ombreiras: três placas curvas que descem pelo ombro
        for (const lado of ["L", "R"]) {
            const p0 = pos("UpperArm." + lado);
            for (let k = 0; k < 3; k++) {
                const placa = BABYLON.MeshBuilder.CreateSphere("lorica_ombro" + lado + k, { diameterX: alt * (0.25 - k * 0.03), diameterY: alt * 0.13, diameterZ: alt * (0.25 - k * 0.03), segments: 8, slice: 0.5 }, scene);
                placa.material = aco;
                fixarNoOsso(corpo, nos.get("UpperArm." + lado), [placa], p0.add(cima.scale(alt * 0.045 - k * alt * 0.02)).add(V(Math.sign(p0.x) * alt * 0.015 * k, 0, 0)), QUAD());
            }
        }
        // cíngulo: cinto com tiras de couro e rebites de bronze
        const sq = secaoDoCorpo(corpo, yQuadril + alt * 0.06);
        const cinto = BABYLON.MeshBuilder.CreateTorus("cingulo", { diameter: sq.larg * 1.1, thickness: alt * 0.03, tessellation: 20 }, scene);
        cinto.material = couro; cinto.scaling.z = sq.prof / sq.larg * 1.05;
        const partes = [cinto];
        for (let i = 0; i < 5; i++) {
            const tira = BABYLON.MeshBuilder.CreateBox("cingulo_tira" + i, { width: alt * 0.03, height: alt * 0.13, depth: alt * 0.01 }, scene);
            tira.material = couro; tira.parent = cinto; tira.position = V((i - 2) * alt * 0.045, -alt * 0.07, sq.prof * 0.55);
            const rebite = BABYLON.MeshBuilder.CreateSphere("cingulo_rebite" + i, { diameter: alt * 0.022, segments: 5 }, scene);
            rebite.material = latao; rebite.parent = cinto; rebite.position = V((i - 2) * alt * 0.045, -alt * 0.12, sq.prof * 0.56);
            partes.push(tira, rebite);
        }
        cinto.rotation.x = Math.PI / 2;
        partes.slice(1).forEach(m => { m.parent = null; });
        const raizCinto = new BABYLON.TransformNode("cingulo_no", scene);
        cinto.parent = raizCinto; cinto.rotation.x = Math.PI / 2;
        // as tiras ficam no referencial do cinto girado; refaz em coordenadas do nó
        for (let i = 0; i < 5; i++) {
            partes[1 + i * 2].parent = raizCinto; partes[1 + i * 2].position = V((i - 2) * alt * 0.045, -alt * 0.07, sq.prof * 0.55);
            partes[2 + i * 2].parent = raizCinto; partes[2 + i * 2].position = V((i - 2) * alt * 0.045, -alt * 0.12, sq.prof * 0.56);
        }
        fixarNoOsso(corpo, nos.get("Hips"), [raizCinto], V(sq.cx, yQuadril + alt * 0.06, sq.cz), QUAD());
        for (const m of partes) { corpo.meshes.push(m); m.isPickable = false; if (!corpo.materials.includes(m.material)) corpo.materials.push(m.material); }
    },
    // grevas: protegem a canela, do joelho ao tornozelo
    grevas(ctx) {
        const { scene, nos, pos, corpo } = ctx;
        const { alt } = medir(ctx);
        const bronze = pbr(scene, "bronze", "#b98a3e", { metal: 0.45, rug: 0.4 });
        for (const lado of ["L", "R"]) {
            const joelho = pos("LowerLeg." + lado), pe = pos("Foot." + lado);
            const v = pe.subtract(joelho), comp = v.length();
            const g = BABYLON.MeshBuilder.CreateCylinder("greva_" + lado, { diameterTop: alt * 0.15, diameterBottom: alt * 0.11, height: comp * 0.82, tessellation: 10 }, scene);
            g.material = bronze;
            fixarNoOsso(corpo, nos.get("LowerLeg." + lado), [g], joelho.add(v.scale(0.5)).add(V(0, 0, alt * 0.008)), baseDe(v.clone(), V(0, 0, 1)));
        }
    },
    // túnica comprida até o joelho, na cor do reino, com barra clara
    tunica_longa(ctx) {
        const { scene, nos, corpo } = ctx;
        const { alt, yQuadril } = medir(ctx);
        const s = secaoDoCorpo(corpo, yQuadril);
        const pano = pbr(scene, "tunica", "#808080", { rug: 0.9 }), barra = pbr(scene, "barra", "#d9c477", { metal: 0.2, rug: 0.6 });
        const alto = alt * 0.36, dBase = s.larg * 1.75;
        const saia = BABYLON.MeshBuilder.CreateCylinder("tunica_saia", { diameterTop: s.larg * 1.12, diameterBottom: dBase, height: alto, tessellation: 18 }, scene);
        saia.material = pano; saia.scaling.z = s.prof / s.larg * 1.1;
        const friso = BABYLON.MeshBuilder.CreateTorus("tunica_barra", { diameter: dBase * 0.985, thickness: alt * 0.022, tessellation: 24 }, scene);
        friso.material = barra; friso.parent = saia; friso.position.y = -alto / 2 + alt * 0.01;
        fixarNoOsso(corpo, nos.get("Hips"), [saia], V(s.cx, yQuadril - alto * 0.22, s.cz), QUAD());
        corpo.meshes.push(friso); friso.isPickable = false; corpo.materials.push(barra);
    },
    // capa presa nos ombros, pendendo nas costas
    capa(ctx, o = {}) {
        const { scene, nos, corpo } = ctx;
        const { alt, yPeito, yPescoco } = medir(ctx);
        const s = secaoDoCorpo(corpo, (yPeito + yPescoco) / 2);
        const pano = pbr(scene, "capa", "#808080", { rug: 0.9, dupla: true }), broche = pbr(scene, "broche", "#c9a227", { metal: 0.45, rug: 0.4 });
        const comp = alt * (o.comprimento ?? 0.62), larg = s.larg * 0.95;
        const N = 8, M = 6, pos = [], ind = [];
        for (let j = 0; j <= N; j++) for (let i = 0; i <= M; i++) {
            const u = i / M - 0.5, v = j / N;
            pos.push(u * larg * (1 + 0.2 * v), -v * comp, -(s.prof * 0.55) - Math.sin(Math.PI * Math.min(1, v * 1.3)) * 0.035 - v * s.prof * 0.35 - Math.abs(u) * 0.05);
        }
        for (let j = 0; j < N; j++) for (let i = 0; i < M; i++) { const a = j * (M + 1) + i; ind.push(a, a + 1, a + M + 1, a + 1, a + M + 2, a + M + 1); }
        const m = new BABYLON.Mesh("capa", scene);
        const vd = new BABYLON.VertexData(); vd.positions = pos; vd.indices = ind;
        const nor = []; BABYLON.VertexData.ComputeNormals(pos, ind, nor); vd.normals = nor; vd.applyToMesh(m);
        m.material = pano;
        const gola = BABYLON.MeshBuilder.CreateSphere("capa_broche", { diameter: alt * 0.05, segments: 6 }, scene);
        gola.material = broche; gola.parent = m; gola.position = V(0, 0, s.prof * 0.55 + 0.02);
        fixarNoOsso(corpo, nos.get("Chest"), [m], V(s.cx, yPescoco - alt * 0.02, s.cz), QUAD());
        corpo.meshes.push(gola); gola.isPickable = false; corpo.materials.push(broche);
    },
    // casaca: abas que descem da cintura, na cor do reino
    casaca(ctx) {
        const { scene, nos, corpo } = ctx;
        const { alt, yQuadril } = medir(ctx);
        const s = secaoDoCorpo(corpo, yQuadril);
        const pano = pbr(scene, "casaca", "#808080", { rug: 0.9 }), claro = pbr(scene, "debrum", "#e6dfcb", { rug: 0.9 });
        const alto = alt * 0.34, dBase = s.larg * 1.5;
        const abas = BABYLON.MeshBuilder.CreateCylinder("casaca_abas", { diameterTop: s.larg * 1.1, diameterBottom: dBase, height: alto, tessellation: 16 }, scene);
        abas.material = pano; abas.scaling.z = s.prof / s.larg * 1.15;
        const barra = BABYLON.MeshBuilder.CreateTorus("casaca_barra", { diameter: dBase * 0.985, thickness: alt * 0.016, tessellation: 24 }, scene);
        barra.material = claro; barra.parent = abas; barra.position.y = -alto / 2;
        fixarNoOsso(corpo, nos.get("Hips"), [abas], V(s.cx, yQuadril - alto * 0.3, s.cz), QUAD());
        corpo.meshes.push(barra); corpo.materials.push(claro); barra.isPickable = false;
    },
    // dois cinturões brancos cruzados sobre o peito
    cinturoes(ctx) {
        const { scene, nos, corpo } = ctx;
        const { alt, yTorso, yPeito } = medir(ctx);
        const couro = pbr(scene, "cinto", "#e9e3d2", { rug: 0.85 }), latao = pbr(scene, "latao", "#b58d3e", { metal: 0.45, rug: 0.4 });
        const yM = (yTorso + yPeito) / 2, s = secaoDoCorpo(corpo, yM);
        const partes = [];
        for (const lado of [-1, 1]) {
            const caminho = [];
            for (let i = 0; i <= 8; i++) {
                const t = i / 8, x = lado * s.larg * 0.42 * (1 - 2 * t), y = alt * (0.22 - 0.5 * t);
                caminho.push(V(x, y, (s.prof / 2) * 1.12 * Math.sqrt(Math.max(0.05, 1 - (x / (s.larg * 0.62)) ** 2))));
            }
            const fita = BABYLON.MeshBuilder.CreateTube("cinto" + lado, { path: caminho, radius: alt * 0.014, tessellation: 5, cap: BABYLON.Mesh.CAP_ALL }, scene);
            fita.material = couro; partes.push(fita);
        }
        const fivela = BABYLON.MeshBuilder.CreateBox("cinto_fivela", { width: alt * 0.05, height: alt * 0.05, depth: alt * 0.02 }, scene);
        fivela.material = latao; fivela.position = V(0, 0, s.prof * 0.62); partes.push(fivela);
        fixarNoOsso(corpo, nos.get("Chest"), partes, V(s.cx, yM, s.cz), QUAD());
    },
    // calções bufantes (pluderhosen) com faixas, na cor do reino
    calcoes(ctx) {
        const { scene, nos, pos, corpo } = ctx;
        const { alt } = medir(ctx);
        const pano = pbr(scene, "calcao", "#808080", { rug: 0.9 }), faixa = pbr(scene, "faixa", "#d9c477", { rug: 0.7 });
        for (const lado of ["L", "R"]) {
            const quadril = pos("UpperLeg." + lado), joelho = pos("LowerLeg." + lado), v = joelho.subtract(quadril);
            const g = BABYLON.MeshBuilder.CreateSphere("calcao_" + lado, { diameterX: alt * 0.26, diameterY: v.length() * 0.95, diameterZ: alt * 0.26, segments: 10 }, scene);
            g.material = pano;
            const liga = BABYLON.MeshBuilder.CreateTorus("calcao_liga_" + lado, { diameter: alt * 0.16, thickness: alt * 0.018, tessellation: 14 }, scene);
            liga.material = faixa; liga.parent = g; liga.position.y = -v.length() * 0.45;
            fixarNoOsso(corpo, nos.get("UpperLeg." + lado), [g], quadril.add(v.scale(0.52)), baseDe(v.clone(), V(0, 0, 1)));
            corpo.meshes.push(liga); liga.isPickable = false; corpo.materials.push(faixa);
        }
    },
    // pele de animal jogada no ombro e nas costas
    peles(ctx) {
        const { scene, nos, corpo, pos } = ctx;
        const { alt, yPeito } = medir(ctx);
        const s = secaoDoCorpo(corpo, yPeito - alt * 0.05);
        const pelo = pbr(scene, "pele", "#6d573d", { rug: 1 }), claro = pbr(scene, "pele_clara", "#a58f6a", { rug: 1 });
        const ombro = BABYLON.MeshBuilder.CreateSphere("pele_ombro", { diameterX: alt * 0.5, diameterY: alt * 0.2, diameterZ: alt * 0.36, segments: 8 }, scene);
        ombro.material = pelo;
        const costas = BABYLON.MeshBuilder.CreateSphere("pele_costas", { diameterX: s.larg * 0.55, diameterY: alt * 0.42, diameterZ: alt * 0.12, segments: 8 }, scene);
        costas.material = pelo; costas.parent = ombro; costas.position = V(alt * 0.06, -alt * 0.2, -alt * 0.04); costas.rotation.z = 0.35;
        const borda = BABYLON.MeshBuilder.CreateTorus("pele_borda", { diameter: alt * 0.4, thickness: alt * 0.04, tessellation: 12 }, scene);
        borda.material = claro; borda.parent = ombro; borda.rotation.x = Math.PI / 2; borda.position = V(0, -alt * 0.02, alt * 0.0);
        const p = pos("UpperArm.L");
        fixarNoOsso(corpo, nos.get("Chest"), [ombro], V(p.x * 0.55, yPeito + alt * 0.02, s.cz), QUAD());
        for (const m of [costas, borda]) { corpo.meshes.push(m); m.isPickable = false; if (!corpo.materials.includes(m.material)) corpo.materials.push(m.material); }
    },
    // ombreiras na cor do reino
    ombreiras(ctx) {
        const { scene, nos, pos, cima, corpo } = ctx;
        const { alt, larg } = medir(ctx);
        const placa = pbr(scene, "ombreira", "#808080", { metal: 0.3, rug: 0.5 });
        for (const lado of ["L", "R"]) {
            const o = BABYLON.MeshBuilder.CreateSphere("ombreira_" + lado, { diameterX: larg * 0.2, diameterY: larg * 0.11, diameterZ: larg * 0.2, segments: 8, slice: 0.5 }, scene);
            o.material = placa;
            fixarNoOsso(corpo, nos.get("UpperArm." + lado), [o], pos("UpperArm." + lado).add(cima.scale(larg * 0.045)), QUAD());
        }
    },
};

/** Cúpula que passa por fora do cabelo, a partir do envelope medido da cabeça. */
function cupulaDe(scene, nome, g, { k = 1, alto = 1, passos = 10, lado = 36, desce = 0 } = {}) {
    const pos = [], ind = [];
    for (let j = 0; j <= passos; j++) for (let i = 0; i < lado; i++) {
        const az = i / lado * Math.PI * 2, el = j / passos * Math.PI / 2;
        const n = [Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)];
        const r = g.raio(n) * k;
        pos.push(n[0] * r * g.largura / 2, n[1] * r * g.altura * alto - desce, n[2] * r * g.fundura / 2);
    }
    for (let j = 0; j < passos; j++) for (let i = 0; i < lado; i++) {
        const A = j * lado + i, B = j * lado + (i + 1) % lado, C = (j + 1) * lado + i, D = (j + 1) * lado + (i + 1) % lado;
        ind.push(A, C, B, B, C, D);
    }
    const m = new BABYLON.Mesh(nome, scene);
    const vd = new BABYLON.VertexData(); vd.positions = pos; vd.indices = ind;
    const nor = []; BABYLON.VertexData.ComputeNormals(pos, ind, nor); vd.normals = nor; vd.applyToMesh(m);
    return m;
}

/** Aba em volta da cabeça. altura(a) = quanto a borda sobe no ângulo a (0 = frente); folga(a) = quanto a aba se afasta do crânio. */
function abaDe(scene, nome, g, { altura, folga, passos = 40 }) {
    const rx = g.raio([1, 0, 0]) * g.largura / 2 * 1.03, rz = g.raio([0, 0, 1]) * g.fundura / 2 * 1.03;
    const pos = [], ind = [], borda = [];
    for (let i = 0; i <= passos; i++) {
        const a = i / passos * Math.PI * 2, f = folga(a), y = altura(a);
        pos.push(Math.sin(a) * rx * 0.99, -g.e * 0.2, Math.cos(a) * rz * 0.99);
        const ex = Math.sin(a) * rx * f, ez = Math.cos(a) * rz * f;
        pos.push(ex, y, ez); borda.push(V(ex, y, ez));
    }
    for (let i = 0; i < passos; i++) { const A = i * 2; ind.push(A, A + 1, A + 2, A + 2, A + 1, A + 3); }
    const m = new BABYLON.Mesh(nome, scene);
    const vd = new BABYLON.VertexData(); vd.positions = pos; vd.indices = ind;
    const nor = []; BABYLON.VertexData.ComputeNormals(pos, ind, nor); vd.normals = nor; vd.applyToMesh(m);
    return { m, borda };
}

/** Chapéus e elmos que não são o elmo aberto. */
function chapeu(scene, corpo, nome, g) {
    const suporte = new BABYLON.TransformNode(nome, scene);
    const partes = [], mats = [];
    const parte = (m, mat) => { m.material = mat; m.parent = suporte; m.isPickable = false; partes.push(m); if (!mats.includes(mat)) mats.push(mat); return m; };
    const { altura, e } = g;
    if (g.estilo === "tricornio") {
        const feltro = pbr(scene, "feltro", "#1c1a19", { rug: 0.95, dupla: true }), ouro = pbr(scene, "ouro", "#b8913a", { metal: 0.4, rug: 0.45 }), roseta = pbr(scene, "cockade", "#808080", { rug: 0.7 });
        parte(cupulaDe(scene, nome + "_copa", g, { k: 1.03, alto: 0.95, passos: 6, desce: e * 0.5 }), feltro);
        const { m, borda } = abaDe(scene, nome + "_aba", g, {
            altura: a => { const c3 = Math.cos(3 * a); return altura * (0.58 * Math.pow(Math.max(0, c3), 1.4) - 0.03 * Math.max(0, -c3)) + e * 0.2; },
            folga: a => { const c3 = Math.cos(3 * a); return 1.55 + 0.42 * Math.pow(Math.max(0, c3), 1.4) - 0.12 * Math.max(0, -c3); },
        });
        parte(m, feltro);
        parte(BABYLON.MeshBuilder.CreateTube(nome + "_debrum", { path: borda, radius: e * 0.45, tessellation: 5, cap: BABYLON.Mesh.NO_CAP }, scene), ouro);
        const r1 = parte(BABYLON.MeshBuilder.CreateCylinder(nome + "_roseta", { diameter: altura * 0.32, height: e * 0.7, tessellation: 12 }, scene), roseta);
        r1.rotation.x = Math.PI / 2; r1.position = V(0, altura * 0.42, g.raio([0, 0, 1]) * g.fundura / 2 * 1.18);
    } else if (g.estilo === "morriao") {
        // morrião: cúpula com crista e aba em forma de barco, levantada na frente e atrás
        const aco = pbr(scene, "morriao", "#8a9097", { metal: 0.45, rug: 0.4, dupla: true }), ouro = pbr(scene, "latao", "#b58d3e", { metal: 0.45, rug: 0.4 }), pluma = pbr(scene, "pluma", "#808080", { rug: 0.9, dupla: true });
        parte(cupulaDe(scene, nome + "_copa", g, { k: 1.04, alto: 1.0, passos: 8, desce: e * 0.4 }), aco);
        const { m, borda } = abaDe(scene, nome + "_aba", g, {
            altura: a => altura * 0.34 * Math.pow(Math.abs(Math.cos(a)), 1.6) + e * 0.1,
            folga: a => 1.42 + 0.25 * Math.pow(Math.abs(Math.cos(a)), 1.4),
        });
        parte(m, aco);
        parte(BABYLON.MeshBuilder.CreateTube(nome + "_debrum", { path: borda, radius: e * 0.4, tessellation: 5, cap: BABYLON.Mesh.NO_CAP }, scene), ouro);
        // crista alta de frente para trás
        const base = [], topo = [];
        for (let i = 0; i <= 14; i++) {
            const a = 0.05 + (Math.PI - 0.1) * i / 14, n = [0, Math.sin(a), Math.cos(a)];
            const r = g.raio(n) * 1.04;
            base.push(V(0, n[1] * r * altura, n[2] * r * g.fundura / 2));
            topo.push(V(0, n[1] * r * altura + altura * (0.14 + 0.14 * Math.sin(Math.PI * i / 14)), n[2] * r * g.fundura / 2));
        }
        const crista = BABYLON.MeshBuilder.CreateRibbon(nome + "_crista", { pathArray: [base, topo], sideOrientation: BABYLON.Mesh.DOUBLESIDE }, scene);
        parte(crista, aco);
        // penacho de plumas na cor do reino, preso atrás da crista
        const pb = [], pt = [];
        for (let i = 0; i <= 8; i++) {
            const t = i / 8, z = -g.fundura * 0.36 - t * g.fundura * 0.25, y = altura * (0.78 + 0.12 * Math.sin(Math.PI * t * 0.9));
            pb.push(V(-e * 0.4, y, z)); pt.push(V(e * 0.4, y - altura * 0.3 * t, z - g.fundura * 0.1 * t));
        }
        parte(BABYLON.MeshBuilder.CreateRibbon(nome + "_pluma", { pathArray: [pb, pt], sideOrientation: BABYLON.Mesh.DOUBLESIDE }, scene), pluma);
    } else if (g.estilo === "capacete_ferro") {
        // capacete de aço da Primeira Guerra (Adrian/Brodie): cúpula lisa, aba curta em volta e crista baixa no topo
        const aco = pbr(scene, "capacete", "#6b705a", { metal: 0.3, rug: 0.6, dupla: true });
        parte(cupulaDe(scene, nome + "_copa", g, { k: 1.06, alto: 1.02, passos: 8, desce: e * 0.5 }), aco);
        const { m } = abaDe(scene, nome + "_aba", g, { altura: a => e * 0.15 + altura * 0.06 * Math.pow(Math.abs(Math.cos(a)), 2), folga: a => 1.3 + 0.12 * Math.pow(Math.abs(Math.cos(a)), 2) });
        parte(m, aco);
    } else if (g.estilo === "capacete_moderno") {
        // capacete de combate de hoje: casco liso que desce até as orelhas, com o trilho e a lente na frente
        const lona = pbr(scene, "capacete", "#5b6048", { rug: 0.7, dupla: true }), lente = pbr(scene, "lente", "#1f2326", { metal: 0.2, rug: 0.5 });
        parte(cupulaDe(scene, nome + "_copa", g, { k: 1.07, alto: 1.03, passos: 8, desce: e * 1.6 }), lona);
        const trilho = parte(BABYLON.MeshBuilder.CreateBox(nome + "_trilho", { width: altura * 0.22, height: altura * 0.1, depth: altura * 0.12 }, scene), lente);
        trilho.position = V(0, altura * 0.58, g.raio([0, 0.3, 1]) * g.fundura / 2 * 1.02);
    }
    for (const m of partes) corpo.meshes.push(m);
    corpo.transformNodes.push(suporte);
    corpo.materials.push(...mats);
    return suporte;
}

/**
 * Carrega e monta o molde de um tipo de tropa (uma pessoa vestida, armada e com as animações).
 * Devolve um AssetContainer: cada pessoa nova é uma cópia dele (instantiateModelsToScene).
 */
export async function montarMolde(scene, pasta, tipo) {
    const t = TIPOS[tipo];
    const anim = await carregarAnimacoes(scene, pasta);
    const corpo = await BABYLON.SceneLoader.LoadAssetContainerAsync(pasta, t.roupa, scene);
    renomearMateriais(corpo, "roupa", corpo.meshes);
    if (t.tirarChapeu) {
        // o camponês vem com um chapéu de palha moldado na cabeça (materiais Beige e Red): tira, para cada povo usar o seu
        for (const m of corpo.meshes.filter(m => m.name.startsWith("Farmer_Head") && /roupa:(Beige|Red)$/.test(m.material?.name ?? ""))) {
            corpo.meshes.splice(corpo.meshes.indexOf(m), 1);
            m.dispose();
        }
    }
    const cabecas = [];
    for (const c of t.cabecas) {
        if (!c.endsWith(".glb")) { cabecas.push(...corpo.meshes.filter(m => m.name.startsWith(c))); continue; }
        const extra = await BABYLON.SceneLoader.LoadAssetContainerAsync(pasta, c, scene);
        renomearMateriais(extra, "roupa", extra.meshes);
        const levadas = vestir(corpo, extra, "");
        cabecas.push(...levadas);
        for (const n of extra.transformNodes) n.dispose();
        for (const s of extra.skeletons) s.dispose();
        extra.meshes.filter(m => !m.skeleton).forEach(m => m.dispose());
    }
    corpo.addAllToScene();
    anim.addAllToScene();
    const raiz = corpo.meshes[0];

    // 1) traduz as animações da biblioteca para este esqueleto
    const avatar = new BABYLON.AnimatorAvatar("avatar_" + tipo, raiz, false, false);
    avatar.showWarnings = false;
    const nomes = new Set(Object.values(t.poses));
    const grupos = {};
    for (const n of nomes) {
        const g = anim.animationGroups.find(a => a.name === n);
        grupos[n] = avatar.retargetAnimationGroup(g, { animationGroupName: n, mapNodeNames: OSSOS, fixRootPosition: false });
        grupos[n].stop();
    }
    anim.removeAllFromScene();

    // 2) mão fechada: a pose de luta tem os punhos cerrados; quem segura algo fica sempre assim
    const nos = new Map(corpo.transformNodes.map(n => [n.name, n]));
    const pegada = grupos["Sword_Idle"] ?? avatar.retargetAnimationGroup(anim.animationGroups.find(a => a.name === "Sword_Idle"),
        { animationGroupName: "pegada", mapNodeNames: OSSOS, fixRootPosition: false });
    // para onde a pessoa olha: medido parado (na pose de luta o tronco fica de lado)
    raiz.computeWorldMatrix(true);
    for (const n of corpo.transformNodes) n.computeWorldMatrix(true);
    const ombroR = nos.get("UpperArm.R").getAbsolutePosition(), ombroL = nos.get("UpperArm.L").getAbsolutePosition();
    const direita = ombroR.subtract(ombroL); direita.y = 0; direita.normalize();
    const cima = V(0, 1, 0);
    const frente = BABYLON.Vector3.Cross(direita, cima).normalize(); // conferido medindo: a cabeça fica à frente do peito
    // referencial da cabeça em repouso (T): o elmo é medido e montado nele, assim acompanha o rosto em qualquer pose
    const cabecaInv = nos.get("Head").getWorldMatrix().clone().invert();
    const eixoR = nos.get("Head").getAbsolutePosition().subtract(nos.get("Neck").getAbsolutePosition()).normalize();
    const fzR = frente.subtract(eixoR.scale(BABYLON.Vector3.Dot(frente, eixoR))).normalize();
    const noCrânio = v => BABYLON.Vector3.TransformNormal(v, cabecaInv).normalize();
    const eixoL = noCrânio(eixoR), fzL = noCrânio(fzR), latL = BABYLON.Vector3.Cross(eixoL, fzL).normalize();
    // aplica um quadro de uma animação na hora (sem esperar a cena desenhar)
    const aplicar = g => {
        for (const ta of g.targetedAnimations) ta.target[ta.animation.targetProperty] = ta.animation.evaluate(g.from);
        raiz.computeWorldMatrix(true);
        for (const n of corpo.transformNodes) n.computeWorldMatrix(true);
    };
    // peças de roupa e armadura: medidas e presas aos ossos ainda na pose em T, onde o corpo está reto e simétrico
    if (t.extras) {
        const posT = n => nos.get(n).getAbsolutePosition().clone();
        for (const ex of t.extras) { const [nome, op] = Array.isArray(ex) ? ex : [ex, {}]; EXTRAS[nome]({ scene, nos, pos: posT, frente, direita, cima, corpo }, op); }
    }
    aplicar(pegada);
    const punho = new Map();
    for (const lado of Object.keys(t.maos))
        for (const [nome, no] of nos) if (DEDOS.test(nome) && nome.endsWith("." + lado)) punho.set(no, no.rotationQuaternion.clone());
    // os itens são presos na pose parada de cada tropa, com a mão já fechada
    if (grupos[t.poses.parado] !== pegada) {
        aplicar(grupos[t.poses.parado]);
        for (const [no, q] of punho) no.rotationQuaternion = q.clone();
        for (const n of corpo.transformNodes) n.computeWorldMatrix(true);
    }

    // braços em guarda: quem segura arma ou escudo fica com eles na frente do corpo, em todas as poses
    const bracoFixo = new Map();
    const rumo = ([c, f, o], fora) => cima.scale(c).add(frente.scale(f)).add(fora.scale(o)).normalize();
    for (const [lado, m] of Object.entries(t.maos)) {
        if (!m.guarda) continue;
        const fora = lado === "L" ? direita.scale(-1) : direita;
        const sup = nos.get("UpperArm." + lado), ant = nos.get("LowerArm." + lado), mao = nos.get("Hand." + lado);
        apontar(sup, ant, rumo(m.guarda.braco, fora));
        apontar(ant, mao, rumo(m.guarda.antebraco, fora));
        for (const n of corpo.transformNodes) n.computeWorldMatrix(true);
        bracoFixo.set(sup, sup.rotationQuaternion.clone()); bracoFixo.set(ant, ant.rotationQuaternion.clone());
        bracoFixo.set(mao, mao.rotationQuaternion.clone());
        if (!m.escudo) continue;
        // mão do escudo fechada como a da arma (a pose de luta só fecha a direita)
        for (const [nome, no] of nos) if (DEDOS.test(nome) && nome.endsWith("." + lado)) {
            const par = nos.get(nome.replace(/\.(L|R)$/, lado === "L" ? ".R" : ".L"));
            if (par) { no.rotationQuaternion = par.rotationQuaternion.clone(); punho.set(no, no.rotationQuaternion.clone()); }
        }
    }

    // 3) prende os equipamentos nos ossos, medindo onde está a mão fechada nesta pose
    const pos = n => nos.get(n).getAbsolutePosition().clone();
    // (o sinal de "frente" foi conferido nas fotos: o rosto fica para o lado de +frente)
    for (const [lado, m] of Object.entries(t.maos)) {
        if (m.apoio) continue;
        const nome = (m.arq ?? m.proc).replace(".glb", "") + "." + lado;
        const { suporte, raiz: r } = m.proc ? itemProc(scene, m.proc, nome, corpo, m) : await carregarItem(scene, pasta, m.arq, nome, corpo);
        const { min, max } = r.getHierarchyBoundingVectors(true);
        const maior = Math.max(max.x - min.x, max.y - min.y, max.z - min.z);
        const k = m.tam / maior;
        r.scaling.scaleInPlace(k);
        if (m.escudo) {
            // escudo preso no antebraço, de frente para o inimigo e um pouco para fora
            // o punho fica atrás do escudo, segurando a alça
            const meio = pos("Index2." + lado).add(pos("Pinky2." + lado)).add(pos("Middle3." + lado)).add(pos("Ring3." + lado)).scale(0.25);
            const fora = lado === "L" ? direita.scale(-1) : direita;
            const normal = frente.scale(0.9).add(fora.scale(0.3)).normalize();
            const x = BABYLON.Vector3.Cross(cima, normal).normalize();
            const y = BABYLON.Vector3.Cross(normal, x).normalize();
            suporte.rotationQuaternion = BABYLON.Quaternion.RotationQuaternionFromAxis(x, y, normal);
            suporte.position = meio.add(normal.scale(m.frenteDoPunho ?? 0.07));
            suporte.setParent(nos.get("LowerArm." + lado));
        } else {
            // cabo dentro do punho fechado; a arma aponta para a frente e para cima
            const centro = pos("Index2." + lado).add(pos("Pinky2." + lado)).add(pos("Middle3." + lado)).add(pos("Ring3." + lado)).scale(0.25);
            const dir = frente.scale(m.frente ?? 0.7).add(cima.scale(m.cima ?? 0.7)).add(direita.scale(m.lado ?? 0)).normalize();
            const x = BABYLON.Vector3.Cross(dir, frente).lengthSquared() > 1e-4 ? BABYLON.Vector3.Cross(cima, frente).normalize() : direita;
            const z = BABYLON.Vector3.Cross(x, dir).normalize();
            const xx = BABYLON.Vector3.Cross(dir, z).normalize();
            suporte.rotationQuaternion = BABYLON.Quaternion.RotationQuaternionFromAxis(xx, dir, z);
            // a pega (em unidades do item) fica no centro do punho
            suporte.position = centro.subtract(dir.scale(m.pega * k));
            suporte.setParent(nos.get("Hand." + lado));
        }
    }
    if (t.mochila) {
        // trouxa nas costas: saco de viagem, rolo de cama por cima e uma panela pendurada, presos ao peito
        const alt = pos("Head").subtract(pos("Hips")).length();
        const atras = frente.scale(-1), peito = pos("Chest");
        const suporte = new BABYLON.TransformNode("mochila", scene);
        const pbr = (n, cor) => { const m = new BABYLON.PBRMaterial("mochila:" + n, scene); m.albedoColor = BABYLON.Color3.FromHexString(cor).toLinearSpace(); m.metallic = 0; m.roughness = 0.95; return m; };
        const saco = BABYLON.MeshBuilder.CreateSphere("mochila_saco", { diameterX: alt * 0.5, diameterY: alt * 0.56, diameterZ: alt * 0.4, segments: 8 }, scene);
        saco.material = pbr("saco", "#7a5a34"); saco.parent = suporte; saco.position = V(0, 0, 0);
        const rolo = BABYLON.MeshBuilder.CreateCylinder("mochila_rolo", { diameter: alt * 0.17, height: alt * 0.56, tessellation: 10 }, scene);
        rolo.material = pbr("rolo", "#a9503a"); rolo.parent = suporte; rolo.rotation.z = Math.PI / 2; rolo.position = V(0, alt * 0.33, 0);
        const panela = BABYLON.MeshBuilder.CreateCylinder("mochila_panela", { diameter: alt * 0.14, height: alt * 0.11, tessellation: 10 }, scene);
        panela.material = pbr("panela", "#3d3a36"); panela.parent = suporte; panela.position = V(alt * 0.2, -alt * 0.22, -alt * 0.05);
        const base = BABYLON.Quaternion.RotationQuaternionFromAxis(direita, cima, frente);
        suporte.rotationQuaternion = base;
        suporte.position = peito.add(atras.scale(alt * 0.27)).add(cima.scale(-alt * 0.03));
        suporte.setParent(nos.get("Chest"));
        for (const m of [saco, rolo, panela]) { corpo.meshes.push(m); corpo.materials.push(m.material); }
        corpo.transformNodes.push(suporte);
    }
    for (const c of t.cargas ?? []) {
        const [nomeCarga, op] = Array.isArray(c) ? c : [c, {}];
        CARGAS[nomeCarga]({ scene, nos, pos, direita, cima, frente, corpo, escala: op.escala ?? 1.3 }, op);
    }
    if (t.elmo || t.cabeca) {
        const cfg = t.elmo ?? ELMO_PADRAO;
        // um elmo sob medida para cada cabeça: medimos olhos, sobrancelhas, nariz e orelhas dela
        corpo.skeletons[0].prepare(true); // ossos já na pose
        const osso = nos.get("Head");
        osso.computeWorldMatrix(true);
        const mundoParaCabeca = osso.getWorldMatrix().clone().invert();
        const porCabeca = new Map();
        for (const m of cabecas) {
            const nomeBase = m.name.replace(/_primitive\d+$/, "");
            if (!porCabeca.has(nomeBase)) porCabeca.set(nomeBase, []);
            porCabeca.get(nomeBase).push(m);
        }
        const min = (a, f = x => x) => a.reduce((r, x) => Math.min(r, f(x)), Infinity);
        const max = (a, f = x => x) => a.reduce((r, x) => Math.max(r, f(x)), -Infinity);
        for (const [nomeBase, malhas] of porCabeca) {
            // o camponês tem o cabelo no mesmo material das sobrancelhas (e o crânio aberto por baixo dele): as sobrancelhas são só a parte baixa
            let corteSobr = Infinity;
            if (t.tirarChapeu) {
                const uDe = m => {
                    m.computeWorldMatrix(true);
                    const d = m.getPositionData(true), w = m.getWorldMatrix(), r = new Float32Array(d.length / 3);
                    for (let k = 0; k < d.length; k += 3) r[k / 3] = BABYLON.Vector3.Dot(BABYLON.Vector3.TransformCoordinates(BABYLON.Vector3.TransformCoordinates(V(d[k], d[k + 1], d[k + 2]), w), mundoParaCabeca), eixoL);
                    return r;
                };
                const topo = re => malhas.filter(m => re.test(m.material?.name ?? "")).reduce((r, m) => uDe(m).reduce((q, x) => Math.max(q, x), r), -Infinity);
                const topoOlho = topo(/roupa:Eye$/);
                corteSobr = topoOlho + (topo(/roupa:Skin$/) - topoOlho) * 0.45;
            }
            // vértices da cabeça (já deformados pela pose) no referencial do osso: l = lado, u = altura, f = frente
            const grupo = { todos: [] };
            for (const m of malhas) {
                m.computeWorldMatrix(true);
                const d = m.getPositionData(true);
                if (!d) continue;
                const w = m.getWorldMatrix();
                const mat = (m.material?.name ?? "").replace(/^.*:/, "");
                const usados = new Set(m.getIndices());   // vértices que ainda aparecem (o corte do cabelo do camponês deixa vértices soltos)
                for (let k = 0; k < d.length; k += 3) {
                    if (!usados.has(k / 3)) continue;
                    const q = BABYLON.Vector3.TransformCoordinates(BABYLON.Vector3.TransformCoordinates(V(d[k], d[k + 1], d[k + 2]), w), mundoParaCabeca);
                    const p = { l: BABYLON.Vector3.Dot(q, latL), u: BABYLON.Vector3.Dot(q, eixoL), f: BABYLON.Vector3.Dot(q, fzL) };
                    if (!(t.escondeCabelo && /^Hair$/.test(mat) && !t.tirarChapeu)) grupo.todos.push(p);
                    (grupo[mat] ??= []).push(p);
                }
            }
            const todos = grupo.todos, pele = grupo.Skin ?? todos, olhos = grupo.Eye ?? [], sobr = (grupo.Eyebrows ?? []).filter(p => p.u < corteSobr);
            const alt = max(pele, p => p.u) - min(pele, p => p.u);               // altura da cabeça
            const e = alt * 0.03;                                                // espessura do metal
            const topoU = max(todos, p => p.u);
            // olhos e sobrancelhas mandam em tudo: o aro fica logo acima das sobrancelhas
            const sobrU = sobr.length ? max(sobr, p => p.u) : (olhos.length ? max(olhos, p => p.u) + 0.04 * alt : topoU - 0.3 * alt);
            const olhoBaixo = olhos.length ? min(olhos, p => p.u) : sobrU - 0.08 * alt;
            const olhoFrente = olhos.length ? min(olhos, p => p.f) : max(pele, p => p.f) - 0.05 * alt;
            const centroL = olhos.length ? (min(olhos, p => p.l) + max(olhos, p => p.l)) / 2 : (min(pele, p => p.l) + max(pele, p => p.l)) / 2;
            const aroU = sobrU + cfg.testa * alt;
            // largura e fundura do crânio (cabelo incluído) acima do aro; percentis, para um rabo de cavalo não esticar o elmo
            const acima = todos.filter(p => p.u > aroU - 0.03 * alt);
            const perc = (a, q) => { const v = a.slice().sort((x, y) => x - y); return v[Math.min(v.length - 1, Math.max(0, Math.round(q * (v.length - 1))))]; };
            const l0 = min(acima, p => p.l), l1 = max(acima, p => p.l);
            const f0 = perc(acima.map(p => p.f), 0.01), f1 = max(acima, p => p.f);
            const largura = l1 - l0, fundura = (f1 - f0);
            const cL = (l0 + l1) / 2, cF = (f0 + f1) / 2;
            const altura = topoU + 0.015 * alt - aroU;
            // envoltória do cabelo: para cada direção a partir do centro do aro, quanto o cabelo se afasta da elipse base.
            // A cúpula usa isso para passar por fora de todo fio de cabelo (rabo de cavalo fica de fora)
            const alvo = acima.filter(p => p.u > aroU - 0.01 * alt).map(p => {
                const x = (p.l - cL) / (largura / 2), y = (p.u - aroU) / altura, z = (p.f - cF) / (fundura / 2);
                const r = Math.hypot(x, y, z) || 1e-6;
                return { r, x: x / r, y: y / r, z: z / r };
            });
            const cosMax = Math.cos(0.32);
            const raio = ([nx, ny, nz]) => {
                let m = 1;
                for (const v of alvo) if (v.r > m && v.x * nx + v.y * ny + v.z * nz > cosMax) m = v.r;
                return m * cfg.folga;
            };
            const frenteDoAro = raio([0, 0, 1]) * fundura / 2;
            // cabelo na altura da aba da nuca (do aro para baixo): quanto ele se afasta do centro em cada direção
            const nucaAlt = cfg.nuca * alt;
            const baixo = todos.filter(p => p.f >= f0 && p.u <= aroU + 0.01 * alt && p.u >= aroU - nucaAlt * 1.2).map(p => {
                const x = (p.l - cL) / (largura / 2), z = (p.f - cF) / (fundura / 2);
                return { az: Math.atan2(x, z), r: Math.hypot(x, z), y: p.u - aroU };
            });
            const raioNuca = (az, y, h) => {
                let m = 1;
                for (const v of baixo) {
                    let d = Math.abs(v.az - az); if (d > Math.PI) d = 2 * Math.PI - d;
                    if (d < 0.22 && Math.abs(v.y - y) < 0.3 * h && v.r > m) m = v.r;
                }
                return m * cfg.folga;
            };
            // nasal: reta do aro (testa) até a ponta do nariz, por cima do contorno do rosto
            const meioFace = pele.filter(p => Math.abs(p.l - centroL) < 0.07 * alt);
            const narizPts = meioFace.filter(p => p.u < sobrU && p.u > olhoBaixo - 0.22 * alt);
            const ponta = narizPts.reduce((r, p) => (!r || p.f > r.f ? p : r), null) ?? { u: olhoBaixo - 0.1 * alt, f: olhoFrente };
            const nasal = [V(centroL - cL, 0.01 * alt, frenteDoAro), V(centroL - cL, ponta.u - aroU, ponta.f - cF + e * 1.2)];
            // bochecheiras: ao lado das orelhas, atrás dos olhos, até a altura da boca
            const baixoCara = olhoBaixo - cfg.bochecha * alt;
            const zIni = min(pele, p => p.f), zFim = olhoFrente - 0.05 * alt;
            const zMeio = (zIni + zFim) / 2 + 0.06 * alt, comp = (zFim - zIni) * 0.4;
            const bochechas = [-1, 1].map(lado => {
                const lat = pele.filter(p => Math.abs(p.f - zMeio) < comp / 2 && p.u < aroU && p.u > baixoCara && Math.sign(p.l - centroL) === lado);
                const lado0 = lat.length ? max(lat, p => Math.abs(p.l - centroL)) : (largura / 2);
                return { x: centroL - cL + lado * (lado0 + e * 0.5), alto: aroU - baixoCara, comp, z: zMeio - cF };
            });
            const medidas = { largura, fundura, altura, e, raio, raioNuca, nasal, bochechas, nuca: nucaAlt, estilo: cfg.estilo };
            const colocar = suporte => {
                suporte.rotationQuaternion = BABYLON.Quaternion.RotationQuaternionFromAxis(latL, eixoL, fzL);
                suporte.position = latL.scale(cL).add(eixoL.scale(aroU)).add(fzL.scale(cF));
                suporte.parent = osso;
            };
            if (t.elmo) colocar(["tricornio", "morriao", "capacete_ferro", "capacete_moderno"].includes(cfg.estilo) ? chapeu(scene, corpo, "elmo@" + nomeBase, medidas)
                : elmoAberto(scene, corpo, "elmo@" + nomeBase, medidas));
            // cabelo, chapéu e barba de cada povo: feitos sob medida para a cabeça (ver tropas-povos.js)
            for (const nomePeca of t.cabeca ?? []) {
                const { suporte, partes, mats } = CABECA[nomePeca](scene, medidas, "cab@" + nomeBase);
                partes.forEach((p, k) => { p.name = `cab@${nomeBase}|${nomePeca}${k}`; corpo.meshes.push(p); });
                corpo.materials.push(...mats);
                corpo.transformNodes.push(suporte);
                colocar(suporte);
            }
        }
    }
    if (!grupos["Sword_Idle"]) pegada.dispose();

    // 4) as animações não mexem nos dedos de quem segura algo (ficam fechados)
    for (const g of Object.values(grupos)) {
        g.targetedAnimations.filter(ta => punho.has(ta.target) || bracoFixo.has(ta.target)).forEach(ta => g.removeTargetedAnimation(ta.animation));
        corpo.animationGroups.push(g);
    }
    for (const [no, q] of punho) no.rotationQuaternion = q;
    for (const [no, q] of bracoFixo) no.rotationQuaternion = q;

    // altura da pessoa: mede parada
    raiz.computeWorldMatrix(true);
    const { min, max } = raiz.getHierarchyBoundingVectors(true);
    corpo.removeAllFromScene();
    corpo.metadata = {
        tipo, escala: ALTURA / Math.max(0.01, max.y - min.y), quantos: t.quantos, poses: t.poses,
        tinta: t.tinta, emissivo: t.emissivo, cabecas: [...new Set(cabecas.map(c => c.name.replace(/_primitive\d+$/, "")))],
        semElmo: t.elmo?.semElmo ?? [], escondeCabelo: !!t.escondeCabelo, povo: t.povo ?? null, papel: papelDe(tipo),
    };
    return corpo;
}

// lugares das pessoas dentro do hexágono (em triângulo, como um pelotão)
const FORMACAO = {
    1: [[0, 0]],
    3: [[0, 0.26], [-0.3, -0.18], [0.3, -0.18]],
};

function corDe(valor, corReino) {
    if (valor === "reino") return corReino.scale(0.6);
    if (valor === "reino-escuro") return corReino.scale(0.35);
    return BABYLON.Color3.FromHexString(valor);
}

// Postura: depois que a animação toca, o tronco e a cabeça ganham uma inclinação a mais, conforme o papel.
// A cada quadro o osso volta ao valor da animação antes de receber a inclinação, então ela nunca se acumula.
const OSSOS_DA_CURVA = [["Abdomen", 0.3], ["Torso", 0.3], ["Chest", 0.25], ["Neck", 0.15]];
const posturas = new WeakMap();   // scene -> lista de { nos: [{ no, base, extra }] }

function curvarPessoa(scene, inst, corpoPapel, no) {
    const todos = inst.rootNodes.flatMap(r => [r, ...r.getChildTransformNodes(false)]);
    const achar = n => todos.find(t => t.name.endsWith("_" + n) || t.name === n);
    const nos = [];
    for (const [osso, fracao] of OSSOS_DA_CURVA) {
        const n = achar(osso);
        if (n) nos.push({ no: n, base: null, extra: BABYLON.Quaternion.RotationAxis(BABYLON.Axis.X, corpoPapel.curva * fracao) });
    }
    const cab = achar("Head");
    if (cab) nos.push({ no: cab, base: null, extra: BABYLON.Quaternion.RotationAxis(BABYLON.Axis.X, corpoPapel.cabeca) });
    for (const e of nos) { if (!e.no.rotationQuaternion) e.no.rotationQuaternion = BABYLON.Quaternion.FromEulerVector(e.no.rotation); e.base = e.no.rotationQuaternion.clone(); }
    let lista = posturas.get(scene);
    if (!lista) {
        lista = [];
        posturas.set(scene, lista);
        scene.onBeforeAnimationsObservable.add(() => { for (const p of lista) for (const e of p.nos) e.no.rotationQuaternion.copyFrom(e.base); });
        scene.onAfterAnimationsObservable.add(() => {
            for (const p of lista) for (const e of p.nos) {
                e.base.copyFrom(e.no.rotationQuaternion);
                e.base.multiplyToRef(e.extra, e.no.rotationQuaternion);
            }
        });
    }
    const entrada = { nos };
    lista.push(entrada);
    no.onDisposeObservable.add(() => { const k = lista.indexOf(entrada); if (k >= 0) lista.splice(k, 1); });
}

/**
 * Cria uma tropa (1 ou mais pessoas) a partir do molde, pintada com a cor do reino.
 * Cada pessoa tem um rosto e um tom de pele um pouco diferentes.
 */
export function criarTropa(scene, molde, nome, corHex, semente = 1) {
    const { escala, quantos, poses, tinta, cabecas, semElmo, povo, papel, escondeCabelo } = molde.metadata;
    const corpoPapel = PAPEIS[papel] ?? PAPEIS.guerreiro, dadosPovo = povo ? POVOS[povo] : null;
    const raiz = new BABYLON.TransformNode(nome, scene);
    const corReino = BABYLON.Color3.FromHexString(corHex);
    const pessoas = [], insts = [];
    FORMACAO[quantos].forEach(([x, z], i) => {
        const inst = molde.instantiateModelsToScene(n => `${nome}_${i}_${n}`, true);
        insts.push(inst);
        const no = new BABYLON.TransformNode(`${nome}_p${i}`, scene);
        no.parent = raiz;
        no.position = V(x, 0, z);
        no.rotation.y = (i - 1) * 0.12; // nem todos olham exatamente para o mesmo lado
        // cada pessoa tem uma altura e uma largura um pouco diferentes, em volta da proporção do papel
        const variacao = 1 + (((i * 5 + semente * 3) % 7) - 3) * 0.012;
        for (const r of inst.rootNodes) {
            r.parent = no;
            r.scaling = V(r.scaling.x * escala * corpoPapel.largura * variacao, r.scaling.y * escala * corpoPapel.altura * variacao, r.scaling.z * escala * corpoPapel.prof * variacao);
        }
        curvarPessoa(scene, inst, corpoPapel, no);
        const cabeca = cabecas.length ? cabecas[(i + semente) % cabecas.length] : null;
        const pele = 0.8 + ((i * 7 + semente * 3) % 5) * 0.08;
        for (const m of no.getChildMeshes()) {
            m.isPickable = false;
            const base = m.name.replace(/^.*?_\d+_/, "").replace(/_primitive\d+$/, "");
            if (cabeca && cabecas.includes(base)) m.setEnabled(base === cabeca);
            // elmo: só o feito para a cabeça desta pessoa (e nenhum se ela vai sem elmo)
            if (m.name.includes("elmo@")) {
                const dono = m.name.split("elmo@")[1];
                m.setEnabled(!!cabeca && dono.startsWith(cabeca) && !semElmo.includes(cabeca));
            }
            // peças de cabelo/chapéu/barba do povo: só as feitas para a cabeça desta pessoa
            if (m.name.includes("cab@")) m.setEnabled(!!cabeca && m.name.split("cab@")[1].split("|")[0].startsWith(cabeca));
            const mat = m.material;
            if (!mat) continue;
            // o cabelo do modelo some quando o povo tem o seu próprio penteado
            if (escondeCabelo && /(^|:)Hair$/.test(mat.name.replace(/^.*?_\d+_/, "")) && !m.name.includes("cab@")) m.setEnabled(false);
            const nomeMat = mat.name.replace(/^.*?_\d+_/, "").replace(/^.*?(roupa:|escudo:|espada:|taco:|martelo:|elmo:|proc:|escudo-redondo:|escudo-heater:|gladio:|lanca:)/, "$1");
            if (tinta[nomeMat]) mat.albedoColor = corDe(tinta[nomeMat], corReino).toLinearSpace();
            if (molde.metadata.emissivo?.[nomeMat]) mat.emissiveColor = BABYLON.Color3.FromHexString(molde.metadata.emissivo[nomeMat]).toLinearSpace();
            if (/Skin/.test(nomeMat) && !mat._peleFeita) {
                if (dadosPovo) {
                    const c = BABYLON.Color3.FromHexString(dadosPovo.pele[(i + semente) % dadosPovo.pele.length]).toLinearSpace();
                    mat.albedoColor = /Darker/.test(nomeMat) ? c.scale(0.8) : c;
                } else mat.albedoColor = mat.albedoColor.scale(pele);
                mat._peleFeita = true;
            }
            if (dadosPovo && /(^|:)(Hair|Eyebrows|cabelo)$/.test(nomeMat) && !mat._cabeloFeito) {
                mat.albedoColor = BABYLON.Color3.FromHexString(dadosPovo.cabelo[(i + semente) % dadosPovo.cabelo.length]).toLinearSpace();
                mat._cabeloFeito = true;
            }
        }
        const anims = {};
        for (const g of inst.animationGroups) anims[g.name.replace(/^.*_\d+_/, "")] = g;
        pessoas.push({ no, anims, fase: i * 0.37 + semente * 0.11 });
    });
    const tropa = { raiz, pessoas, poses, estado: null, dispose() { insts.forEach(i => i.dispose()); raiz.dispose(); } };
    definirPose(tropa, "parado");
    return tropa;
}

/** Troca a animação da tropa: "parado", "andando" ou "trabalhando". */
export function definirPose(tropa, estado) {
    if (tropa.estado === estado) return;
    tropa.estado = estado;
    const nomeClipe = tropa.poses[estado] ?? tropa.poses.parado;
    for (const p of tropa.pessoas) {
        for (const g of Object.values(p.anims)) g.stop();
        const g = p.anims[nomeClipe];
        if (!g) continue;
        g.start(true, 1, g.from, g.to);
        g.goToFrame(g.from + (g.to - g.from) * (p.fase % 1)); // cada um num momento diferente
    }
}

/** Para as fotos do mapa 2D: congela todos num quadro da pose parada. */
export function congelar(tropa) {
    for (const p of tropa.pessoas) for (const g of Object.values(p.anims)) if (g.isPlaying) g.pause();
}
