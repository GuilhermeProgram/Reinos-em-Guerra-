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
        //  folga: quanto é maior que o crânio; cobre: quanto da cabeça a cúpula desce (fração da altura);
        //  folgaTopo: espaço acima do cabelo; bochecha: quanto as bochecheiras descem;
        //  semElmo: cabeças que vão sem elmo (ex.: ["Casual2_Head"])
        elmo: { folga: 1.2, cobre: 0.3, folgaTopo: 0.1, bochecha: 0.5, semElmo: [] },
        poses: { parado: "Sword_Idle", andando: "Walk_Loop", trabalhando: "Idle_Loop" },
    },
    Construtor: {
        roupa: "campones.glb", cabecas: [], quantos: 1,
        tinta: { "roupa:LightBlue": "reino" },
        maos: { R: { arq: "martelo.glb", tam: 0.5, pega: -0.6, frente: 0.9, cima: -0.35 } },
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
 * Elmo de metal com bochecheiras: cúpula, aro, nasal, duas placas nas bochechas e uma aba na nuca.
 * Protege a cabeça e os lados do rosto, mas deixa olhos, nariz e boca à mostra (cada pessoa continua reconhecível).
 * Já vem do tamanho do crânio medido. O "suporte" tem a base da cúpula na origem; y = cima, z = frente do rosto.
 */
function elmoAberto(scene, corpo, nome, { largura, fundura, altura, nasal, bochecha, nuca }) {
    const suporte = new BABYLON.TransformNode(nome, scene);
    const ferro = new BABYLON.PBRMaterial(nome + ":ferro", scene);
    ferro.albedoColor = new BABYLON.Color3(0.34, 0.35, 0.36); ferro.metallic = 0.75; ferro.roughness = 0.58;
    const bronze = new BABYLON.PBRMaterial(nome + ":bronze", scene);
    bronze.albedoColor = new BABYLON.Color3(0.42, 0.31, 0.17); bronze.metallic = 0.8; bronze.roughness = 0.5;
    const partes = [];
    const parte = (m, mat) => { m.material = mat; partes.push(m); return m; };
    const dupla = BABYLON.Mesh.DOUBLESIDE;
    // cúpula
    const cupula = parte(BABYLON.MeshBuilder.CreateSphere(nome + "_cupula", { diameter: 1, segments: 12, slice: 0.5, sideOrientation: dupla }, scene), ferro);
    cupula.scaling = V(largura, altura * 2, fundura);
    // aro de bronze na testa
    const aro = parte(BABYLON.MeshBuilder.CreateTorus(nome + "_aro", { diameter: 1, thickness: 0.05, tessellation: 24 }, scene), bronze);
    aro.scaling = V(largura * 1.02, 1, fundura * 1.02);
    // pedaço de cilindro aberto em volta da cabeça: "centro" é o ângulo do meio (90° = frente), "abre" é a largura em graus
    const placa = (n, centro, abre, alto, embaixo) => {
        const arc = abre / 360;
        const m = parte(BABYLON.MeshBuilder.CreateCylinder(nome + "_" + n, {
            height: alto, diameterTop: 1, diameterBottom: embaixo, tessellation: 24, arc, enclose: false,
            cap: BABYLON.Mesh.NO_CAP, sideOrientation: dupla }, scene), ferro);
        m.rotation.y = -arc * Math.PI - centro * Math.PI / 180;
        const s = new BABYLON.TransformNode(nome + "_" + n + "_s", scene);
        m.parent = s; s.scaling = V(largura * 0.98, 1, fundura * 0.98); s.position.y = -alto / 2 + 0.002;
        s.parent = suporte; corpo.transformNodes.push(s);
        return m;
    };
    // bochecheiras: descem dos lados até o queixo, fechando um pouco embaixo; o meio do rosto fica livre
    placa("bochechaA", 90 - 70, 50, bochecha, 0.88);
    placa("bochechaB", 90 + 70, 50, bochecha, 0.88);
    // aba da nuca: abre para fora, como nos elmos antigos
    placa("nuca", -90, 200, nuca, 1.1);
    // nasal: uma tira que desce pelo nariz
    const nas = parte(BABYLON.MeshBuilder.CreateBox(nome + "_nasal", { width: largura * 0.09, height: nasal, depth: largura * 0.04 }, scene), bronze);
    nas.position = V(0, -nasal / 2 + 0.005, fundura / 2 + largura * 0.015);
    // friso que segue a curva da cúpula, da testa até a nuca
    const arco = [];
    for (let i = 0; i <= 12; i++) {
        const a = 0.25 + (Math.PI - 0.5) * i / 12;
        arco.push(V(0, altura * Math.sin(a) + largura * 0.012, fundura / 2 * Math.cos(a)));
    }
    parte(BABYLON.MeshBuilder.CreateTube(nome + "_crista", { path: arco, radius: largura * 0.03, tessellation: 6, cap: BABYLON.Mesh.CAP_ALL }, scene), bronze);
    for (const m of partes) { if (!m.parent) m.parent = suporte; m.isPickable = false; corpo.meshes.push(m); }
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
    if (t.elmo) {
        // um elmo sob medida para cada cabeça: cada pessoa usa o elmo feito para a cabeça dela
        corpo.skeletons[0].prepare(true); // ossos já na pose
        const eixo = pos("Head").subtract(pos("Neck")).normalize();           // "cima" da cabeça (inclinada na luta)
        const fz = frente.subtract(eixo.scale(BABYLON.Vector3.Dot(frente, eixo))).normalize(); // frente do rosto
        const lat = BABYLON.Vector3.Cross(eixo, fz).normalize();               // de orelha a orelha
        const baseCab = pos("Head");
        const porCabeca = new Map();
        for (const m of cabecas) {
            const nomeBase = m.name.replace(/_primitive\d+$/, "");
            if (!porCabeca.has(nomeBase)) porCabeca.set(nomeBase, []);
            porCabeca.get(nomeBase).push(m);
        }
        for (const [nomeBase, malhas] of porCabeca) {
            // vértices da cabeça já deformados pela pose, em coordenadas do mundo
            const pts = [];
            for (const m of malhas) {
                m.computeWorldMatrix(true);
                const d = m.getPositionData(true);
                if (!d) continue;
                const w = m.getWorldMatrix();
                for (let k = 0; k < d.length; k += 3) pts.push(BABYLON.Vector3.TransformCoordinates(V(d[k], d[k + 1], d[k + 2]), w));
            }
            const cima = pts.map(p => BABYLON.Vector3.Dot(p.subtract(baseCab), eixo));
            const topo = Math.max(...cima), fundo = Math.min(...cima), alt = topo - fundo;
            // crânio = parte de cima da cabeça (sem barba, queixo e pescoço)
            const cranio = pts.filter((p, k) => cima[k] > topo - 0.45 * alt);
            const faixa = eixoV => { const v = cranio.map(p => BABYLON.Vector3.Dot(p.subtract(baseCab), eixoV)); return [Math.min(...v), Math.max(...v)]; };
            const [l0, l1] = faixa(lat), [f0, f1] = faixa(fz);
            // elmo feito aqui do tamanho exato do crânio: protege cabeça, bochechas e nuca, e o rosto fica à mostra
            const suporte = elmoAberto(scene, corpo, "elmo@" + nomeBase, {
                largura: (l1 - l0) * t.elmo.folga, fundura: (f1 - f0) * t.elmo.folga,
                altura: alt * (t.elmo.cobre + t.elmo.folgaTopo), nasal: alt * 0.24,
                bochecha: alt * t.elmo.bochecha, nuca: alt * 0.3,
            });
            suporte.rotationQuaternion = BABYLON.Quaternion.RotationQuaternionFromAxis(lat, eixo, fz);
            // a base da cúpula fica na testa, acima dos olhos; a cúpula sobe até passar um pouco do alto da cabeça
            suporte.position = baseCab
                .add(eixo.scale(topo - alt * t.elmo.cobre))
                .add(lat.scale((l0 + l1) / 2))
                .add(fz.scale((f0 + f1) / 2));
            suporte.setParent(nos.get("Head"));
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
