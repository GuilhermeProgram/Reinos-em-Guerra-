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
export const TIPOS = {
    Batedor: {
        roupa: "roupa-pedra.glb", cabecas: ["Beach_Head", "cabeca-barba.glb", "cabeca-curta.glb"], quantos: 3,
        tinta: { "roupa:LightBrown": "#5a3f26", "roupa:Red_Dark": "reino", "roupa:White": "#6b4a2b" },
        maos: { R: { arq: "taco.glb", tam: 0.75, pega: -0.4, frente: 0.35, cima: 0.95 } },
        poses: { parado: "Sword_Idle", andando: "Walk_Loop", trabalhando: "Idle_Loop" },
    },
    Guerreiro: {
        roupa: "roupa-armadura.glb", cabecas: ["cabeca-barba.glb", "cabeca-curta.glb"], quantos: 3,
        tinta: { "roupa:Blue": "reino", "escudo:LightWood": "reino", "escudo:DarkWood": "reino-escuro" },
        maos: { R: { arq: "espada.glb", tam: 0.95, pega: -0.4 }, L: { arq: "escudo.glb", tam: 0.62, escudo: true } },
        elmo: { arq: "elmo.glb", folga: 1.22, subir: 0.33, recuo: 0, virar: true },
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
    const frente = BABYLON.Vector3.Cross(cima, direita).normalize();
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

    // braço do escudo: antebraço levantado na frente do corpo, como quem se protege
    const bracoFixo = new Map();
    for (const [lado, m] of Object.entries(t.maos)) {
        if (!m.escudo) continue;
        const fora = lado === "L" ? direita.scale(-1) : direita;
        const sup = nos.get("UpperArm." + lado), ant = nos.get("LowerArm." + lado), mao = nos.get("Hand." + lado);
        apontar(sup, ant, cima.scale(-0.75).add(frente.scale(0.55)).add(fora.scale(0.25)).normalize());
        apontar(ant, mao, frente.scale(0.75).add(fora.scale(-0.6)).add(cima.scale(0.25)).normalize());
        for (const n of corpo.transformNodes) n.computeWorldMatrix(true);
        bracoFixo.set(sup, sup.rotationQuaternion.clone()); bracoFixo.set(ant, ant.rotationQuaternion.clone());
        bracoFixo.set(mao, mao.rotationQuaternion.clone());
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
            const cot = pos("LowerArm." + lado), pul = pos("Hand." + lado);
            const meio = cot.add(pul.subtract(cot).scale(0.6));
            const fora = lado === "L" ? direita.scale(-1) : direita;
            const normal = frente.scale(0.85).add(fora.scale(0.35)).normalize();
            const atras = normal.scale(-1); // a frente do escudo é o -Z do modelo
            const x = BABYLON.Vector3.Cross(cima, atras).normalize();
            const y = BABYLON.Vector3.Cross(atras, x).normalize();
            suporte.rotationQuaternion = BABYLON.Quaternion.RotationQuaternionFromAxis(x, y, atras);
            suporte.position = meio.add(normal.scale(0.08));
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
        // o elmo segue a cabeça: mede a cabeça já na pose (com o esqueleto aplicado) e usa o eixo
        // pescoço -> cabeça como "cima", porque na postura de luta a cabeça fica inclinada
        const malhaCab = cabecas.filter(m => m.getTotalVertices() > 0);
        let minC = null, maxC = null;
        corpo.skeletons[0].prepare(true); // ossos já na pose
        for (const m of malhaCab) {
            m.computeWorldMatrix(true);
            m.refreshBoundingInfo({ applySkeleton: true });
            const bb = m.getBoundingInfo().boundingBox;
            minC = minC ? BABYLON.Vector3.Minimize(minC, bb.minimumWorld) : bb.minimumWorld.clone();
            maxC = maxC ? BABYLON.Vector3.Maximize(maxC, bb.maximumWorld) : bb.maximumWorld.clone();
            m.refreshBoundingInfo(); // volta à caixa normal
        }
        const eixo = pos("Head").subtract(pos("Neck")).normalize();
        const centro = minC.add(maxC).scale(0.5);
        // a largura de orelha a orelha decide o tamanho (a barba e o cabelo aumentam a profundidade)
        const largura = Math.min(maxC.x - minC.x, maxC.z - minC.z), altura = maxC.y - minC.y;
        const { suporte, raiz: r } = await carregarItem(scene, pasta, t.elmo.arq, "elmo", corpo);
        const { min, max } = r.getHierarchyBoundingVectors(true);
        r.scaling.scaleInPlace(largura * t.elmo.folga / Math.max(max.x - min.x, max.z - min.z));
        // frente da cabeça: a frente do corpo, sem a parte que já está no eixo
        const fz = frente.subtract(eixo.scale(BABYLON.Vector3.Dot(frente, eixo))).normalize().scale(t.elmo.virar ? -1 : 1); // o nasal do elmo fica no -Z do modelo
        suporte.rotationQuaternion = BABYLON.Quaternion.RotationQuaternionFromAxis(
            BABYLON.Vector3.Cross(eixo, fz).normalize(), eixo, fz);
        suporte.position = centro.add(eixo.scale(t.elmo.subir * altura)).add(fz.scale(t.elmo.recuo * largura));
        suporte.setParent(nos.get("Head"));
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
    const { escala, quantos, poses, tinta, cabecas } = molde.metadata;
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
