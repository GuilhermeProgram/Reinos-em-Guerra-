// Tropas do mapa: gente de proporção adulta, com roupa, equipamento e animação de verdade.
// Usado pelo mapa 3D e pela página que fotografa as peças do mapa 2D, para os dois ficarem iguais.
//
// De onde vem cada coisa (tudo Quaternius, CC0):
//  - corpos: "Ultimate Modular Men" (cabeça, tronco, pernas e pés separados, com o mesmo esqueleto,
//    então dá para misturar a armadura de um com a cabeça de outro);
//  - armas: "Modular Weapons" e "Animated Knight";
//  - animações: "Universal Animation Library". Ela foi feita para outro esqueleto; o Babylon
//    (AnimatorAvatar) traduz o movimento osso a osso para o nosso ("retarget").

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
    Construtor: {
        roupa: "campones.glb", cabecas: [], quantos: 1,
        tinta: { "roupa:LightBlue": "reino" },
        maos: { R: { arq: "martelo.glb", tam: 0.5, pega: -0.6, frente: 0.9, cima: -0.35 } },
        poses: { parado: "Idle_Loop", andando: "Walk_Loop", trabalhando: "Fixing_Kneeling" },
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
    ferro.albedoColor = new BABYLON.Color3(0.34, 0.35, 0.36); ferro.metallic = 0.75; ferro.roughness = 0.58;
    ferro.backFaceCulling = false; ferro.twoSidedLighting = true;
    const bronze = new BABYLON.PBRMaterial(nome + ":bronze", scene);
    bronze.albedoColor = new BABYLON.Color3(0.42, 0.31, 0.17); bronze.metallic = 0.8; bronze.roughness = 0.5;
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

/**
 * Carrega e monta o molde de um tipo de tropa (uma pessoa vestida, armada e com as animações).
 * Devolve um AssetContainer: cada pessoa nova é uma cópia dele (instantiateModelsToScene).
 */
export async function montarMolde(scene, pasta, tipo) {
    const t = TIPOS[tipo];
    const anim = await carregarAnimacoes(scene, pasta);
    const corpo = await BABYLON.SceneLoader.LoadAssetContainerAsync(pasta, t.roupa, scene);
    renomearMateriais(corpo, "roupa", corpo.meshes);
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
        const nome = m.arq.replace(".glb", "") + "." + lado;
        const { suporte, raiz: r } = await carregarItem(scene, pasta, m.arq, nome, corpo);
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
    if (t.elmo) {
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
            // vértices da cabeça (já deformados pela pose) no referencial do osso: l = lado, u = altura, f = frente
            const grupo = { todos: [] };
            for (const m of malhas) {
                m.computeWorldMatrix(true);
                const d = m.getPositionData(true);
                if (!d) continue;
                const w = m.getWorldMatrix();
                const mat = (m.material?.name ?? "").replace(/^.*:/, "");
                for (let k = 0; k < d.length; k += 3) {
                    const q = BABYLON.Vector3.TransformCoordinates(BABYLON.Vector3.TransformCoordinates(V(d[k], d[k + 1], d[k + 2]), w), mundoParaCabeca);
                    const p = { l: BABYLON.Vector3.Dot(q, latL), u: BABYLON.Vector3.Dot(q, eixoL), f: BABYLON.Vector3.Dot(q, fzL) };
                    grupo.todos.push(p);
                    (grupo[mat] ??= []).push(p);
                }
            }
            const todos = grupo.todos, pele = grupo.Skin ?? todos, olhos = grupo.Eye ?? [], sobr = grupo.Eyebrows ?? [];
            const alt = max(pele, p => p.u) - min(pele, p => p.u);               // altura da cabeça
            const e = alt * 0.03;                                                // espessura do metal
            const topoU = max(todos, p => p.u);
            // olhos e sobrancelhas mandam em tudo: o aro fica logo acima das sobrancelhas
            const sobrU = sobr.length ? max(sobr, p => p.u) : (olhos.length ? max(olhos, p => p.u) + 0.04 * alt : topoU - 0.3 * alt);
            const olhoBaixo = olhos.length ? min(olhos, p => p.u) : sobrU - 0.08 * alt;
            const olhoFrente = olhos.length ? min(olhos, p => p.f) : max(pele, p => p.f) - 0.05 * alt;
            const centroL = olhos.length ? (min(olhos, p => p.l) + max(olhos, p => p.l)) / 2 : (min(pele, p => p.l) + max(pele, p => p.l)) / 2;
            const aroU = sobrU + t.elmo.testa * alt;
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
                return m * t.elmo.folga;
            };
            const frenteDoAro = raio([0, 0, 1]) * fundura / 2;
            // cabelo na altura da aba da nuca (do aro para baixo): quanto ele se afasta do centro em cada direção
            const nucaAlt = t.elmo.nuca * alt;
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
                return m * t.elmo.folga;
            };
            // nasal: reta do aro (testa) até a ponta do nariz, por cima do contorno do rosto
            const meioFace = pele.filter(p => Math.abs(p.l - centroL) < 0.07 * alt);
            const narizPts = meioFace.filter(p => p.u < sobrU && p.u > olhoBaixo - 0.22 * alt);
            const ponta = narizPts.reduce((r, p) => (!r || p.f > r.f ? p : r), null) ?? { u: olhoBaixo - 0.1 * alt, f: olhoFrente };
            const nasal = [V(centroL - cL, 0.01 * alt, frenteDoAro), V(centroL - cL, ponta.u - aroU, ponta.f - cF + e * 1.2)];
            // bochecheiras: ao lado das orelhas, atrás dos olhos, até a altura da boca
            const baixoCara = olhoBaixo - t.elmo.bochecha * alt;
            const zIni = min(pele, p => p.f), zFim = olhoFrente - 0.05 * alt;
            const zMeio = (zIni + zFim) / 2 + 0.06 * alt, comp = (zFim - zIni) * 0.4;
            const bochechas = [-1, 1].map(lado => {
                const lat = pele.filter(p => Math.abs(p.f - zMeio) < comp / 2 && p.u < aroU && p.u > baixoCara && Math.sign(p.l - centroL) === lado);
                const lado0 = lat.length ? max(lat, p => Math.abs(p.l - centroL)) : (largura / 2);
                return { x: centroL - cL + lado * (lado0 + e * 0.5), alto: aroU - baixoCara, comp, z: zMeio - cF };
            });
            const suporte = elmoAberto(scene, corpo, "elmo@" + nomeBase, {
                largura, fundura, altura, e, raio, raioNuca, nasal, bochechas, nuca: nucaAlt,
            });
            suporte.rotationQuaternion = BABYLON.Quaternion.RotationQuaternionFromAxis(latL, eixoL, fzL);
            suporte.position = latL.scale(cL).add(eixoL.scale(aroU)).add(fzL.scale(cF));
            suporte.parent = osso;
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
        tinta: t.tinta, cabecas: [...new Set(cabecas.map(c => c.name.replace(/_primitive\d+$/, "")))],
        semElmo: t.elmo?.semElmo ?? [],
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

/**
 * Cria uma tropa (1 ou mais pessoas) a partir do molde, pintada com a cor do reino.
 * Cada pessoa tem um rosto e um tom de pele um pouco diferentes.
 */
export function criarTropa(scene, molde, nome, corHex, semente = 1) {
    const { escala, quantos, poses, tinta, cabecas, semElmo } = molde.metadata;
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
        for (const r of inst.rootNodes) { r.parent = no; r.scaling.scaleInPlace(escala); }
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
            const mat = m.material;
            if (!mat) continue;
            const nomeMat = mat.name.replace(/^.*?_\d+_/, "").replace(/^.*?(roupa:|escudo:|espada:|taco:|martelo:|elmo:)/, "$1");
            if (tinta[nomeMat]) mat.albedoColor = corDe(tinta[nomeMat], corReino).toLinearSpace();
            if (/Skin/.test(nomeMat) && !mat._peleFeita) { mat.albedoColor = mat.albedoColor.scale(pele); mat._peleFeita = true; }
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
