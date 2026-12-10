// Tropas do mapa: gente de proporção adulta (Quaternius, CC0) vestida com equipamento.
// Usado pelo mapa 3D e pela página que fotografa as peças do mapa 2D, para os dois ficarem iguais.
//
// Os modelos vêm em "pose de T" (braços abertos) e sem animação; aqui os braços são baixados
// e o andar é feito balançando pernas e braços por código.

/** Como cada tipo de tropa é montado. "cor" é o material que recebe a cor do reino. */
export const TIPOS = {
    Guerreiro: {
        corpo: "soldado.glb", cor: "Green", quantos: 3,
        equipamento: [
            { arq: "elmo.glb", osso: "Head", tam: 0.28, pos: [0, 0.25, 0.01] },
            { arq: "espada.glb", osso: "Hand.R", tam: 0.95, pos: [0, -0.05, 0.03], giro: [0.5, 0, 0] },
            { arq: "escudo.glb", osso: "LowerArm.L", tam: 0.6, pos: [-0.12, -0.08, 0.1] },
        ],
    },
    Construtor: {
        corpo: "campones.glb", cor: "LightBlue", quantos: 1,
        equipamento: [
            { arq: "martelo.glb", osso: "Hand.R", tam: 0.6, pos: [0, -0.03, 0.03], giro: [0.5, 0, 0] },
        ],
    },
};

/** Altura de cada pessoa no mapa (o hexágono tem 2 de largura). */
export const ALTURA = 0.85;

const V = (x, y, z) => new BABYLON.Vector3(x, y, z);

function ossos(container) {
    const nos = new Map();
    for (const t of container.transformNodes) nos.set(t.name, t);
    return nos;
}

/** Baixa os braços: procura o giro do ombro que deixa o braço apontando para baixo. */
function baixarBracos(nos) {
    for (const lado of ["L", "R"]) {
        const sup = nos.get("UpperArm." + lado), inf = nos.get("LowerArm." + lado);
        if (!sup || !inf) continue;
        const q0 = sup.rotationQuaternion.clone();
        let melhor = null;
        for (let ix = -12; ix <= 12; ix++) for (let iy = -12; iy <= 12; iy++) for (let iz = -12; iz <= 12; iz++) {
            if (Math.abs(ix) + Math.abs(iy) + Math.abs(iz) > 14) continue;
            const q = q0.multiply(BABYLON.Quaternion.FromEulerAngles(ix * 0.13, iy * 0.13, iz * 0.13));
            sup.rotationQuaternion = q;
            sup.computeWorldMatrix(true); inf.computeWorldMatrix(true);
            const d = inf.getAbsolutePosition().subtract(sup.getAbsolutePosition()).normalize();
            const custo = Math.abs(d.y + 0.93) + 0.003 * (Math.abs(ix) + Math.abs(iy) + Math.abs(iz));
            if (!melhor || custo < melhor.custo) melhor = { custo, q };
        }
        sup.rotationQuaternion = melhor.q;
        sup.computeWorldMatrix(true);
    }
}

/**
 * Descobre em volta de qual eixo (do próprio osso) a perna ou o braço vai para a frente e para trás.
 * Cada modelo foi exportado com os ossos virados de um jeito, então é mais seguro medir.
 */
function eixoDoPasso(nos, osso, ponta) {
    const o = nos.get(osso), p = nos.get(ponta);
    if (!o || !p) return [1, 0, 0];
    const q0 = o.rotationQuaternion.clone();
    o.computeWorldMatrix(true); p.computeWorldMatrix(true);
    const antes = p.getAbsolutePosition().clone();
    let melhor = null;
    for (const eixo of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [-1, 0, 0], [0, -1, 0], [0, 0, -1]]) {
        o.rotationQuaternion = q0.multiply(BABYLON.Quaternion.RotationAxis(V(...eixo), 0.5));
        o.computeWorldMatrix(true); p.computeWorldMatrix(true);
        const d = p.getAbsolutePosition().subtract(antes);
        const nota = d.z - Math.abs(d.x); // sempre para o mesmo lado (frente), não para o lado
        if (!melhor || nota > melhor.nota) melhor = { nota, eixo };
    }
    o.rotationQuaternion = q0; o.computeWorldMatrix(true);
    return melhor.eixo;
}

/**
 * Carrega e monta o molde de um tipo de tropa (uma pessoa já vestida).
 * Devolve um AssetContainer: cada tropa nova é uma cópia dele (instantiateModelsToScene).
 */
export async function montarMolde(scene, pasta, tipo) {
    const t = TIPOS[tipo];
    const corpo = await BABYLON.SceneLoader.LoadAssetContainerAsync(pasta, t.corpo, scene);
    const nos = ossos(corpo);
    for (const r of corpo.rootNodes) r.computeWorldMatrix(true);
    for (const n of nos.values()) n.computeWorldMatrix(true);
    baixarBracos(nos);
    for (const n of nos.values()) n.computeWorldMatrix(true);

    for (const e of t.equipamento) {
        const c = await BABYLON.SceneLoader.LoadAssetContainerAsync(pasta, e.arq, scene);
        const raiz = c.meshes[0];
        c.addAllToScene(); // para medir
        const { min, max } = raiz.getHierarchyBoundingVectors(true);
        const maior = Math.max(max.x - min.x, max.y - min.y, max.z - min.z);
        c.removeAllFromScene();
        const suporte = new BABYLON.TransformNode(tipo + "_" + e.arq, scene);
        scene.removeTransformNode(suporte);
        raiz.parent = suporte;
        raiz.scaling.scaleInPlace(e.tam / maior);
        const osso = nos.get(e.osso);
        suporte.rotation = V(...(e.giro ?? [0, 0, 0]));
        suporte.position = osso.getAbsolutePosition().add(V(...e.pos));
        suporte.setParent(osso);
        corpo.transformNodes.push(suporte, ...c.transformNodes);
        corpo.meshes.push(...c.meshes);
        corpo.materials.push(...c.materials);
        corpo.textures.push(...c.textures);
    }
    // altura da pessoa: mede uma vez e guarda
    const tmp = corpo.instantiateModelsToScene(n => "medida_" + n, false);
    const { min, max } = tmp.rootNodes[0].getHierarchyBoundingVectors(true);
    tmp.dispose();
    corpo.metadata = {
        tipo, escala: ALTURA / Math.max(0.01, max.y - min.y), cor: t.cor, quantos: t.quantos,
        eixoPerna: ["L", "R"].map(l => eixoDoPasso(nos, "UpperLeg." + l, "LowerLeg." + l)),
        eixoBraco: ["L", "R"].map(l => eixoDoPasso(nos, "UpperArm." + l, "LowerArm." + l)),
    };
    return corpo;
}

// lugares das pessoas dentro do hexágono (em triângulo, como um pelotão)
const FORMACAO = {
    1: [[0, 0]],
    3: [[0, 0.26], [-0.3, -0.18], [0.3, -0.18]],
};

/**
 * Cria uma tropa (1 ou mais pessoas) a partir do molde, pintada com a cor do reino.
 * Devolve { raiz, pessoas: [{ no, pernas, bracos }], dispose() }.
 */
export function criarTropa(scene, molde, nome, corHex) {
    const { escala, cor, quantos, eixoPerna, eixoBraco } = molde.metadata;
    const raiz = new BABYLON.TransformNode(nome, scene);
    const pessoas = [], insts = [];
    const tinta = BABYLON.Color3.FromHexString(corHex);
    FORMACAO[quantos].forEach(([x, z], i) => {
        const inst = molde.instantiateModelsToScene(n => `${nome}_${i}_${n}`, true);
        insts.push(inst);
        const no = new BABYLON.TransformNode(`${nome}_p${i}`, scene);
        no.parent = raiz;
        no.position = V(x, 0, z);
        no.rotation.y = (i - 1) * 0.12; // nem todos olham exatamente para o mesmo lado
        for (const r of inst.rootNodes) { r.parent = no; r.scaling.scaleInPlace(escala); }
        const porNome = n => inst.rootNodes[0].getDescendants(false).find(d => d.name.endsWith("_" + n));
        for (const m of no.getChildMeshes()) {
            m.isPickable = false;
            const mat = m.material;
            if (mat && mat.name.endsWith(cor)) {
                // cor do reino, mas um pouco escura, como tecido tingido
                mat.albedoColor = tinta.scale(0.55).toLinearSpace();
            }
        }
        const descanso = n => { const o = porNome(n); return o ? { o, q: o.rotationQuaternion.clone() } : null; };
        pessoas.push({
            no,
            pernas: [descanso("UpperLeg.L"), descanso("UpperLeg.R")],
            bracos: [descanso("UpperArm.L"), descanso("UpperArm.R")],
            fase: i * 1.7,
            eixoPerna: eixoPerna.map(e => V(...e)), eixoBraco: eixoBraco.map(e => V(...e)),
        });
    });
    return { raiz, pessoas, dispose() { insts.forEach(i => i.dispose()); raiz.dispose(); } };
}

/** Um quadro do andar: balança pernas e braços (t em segundos; parado = false volta à pose). */
export function andar(tropa, t, andando) {
    for (const p of tropa.pessoas) {
        const a = andando ? Math.sin(t * 9 + p.fase) * 0.55 : 0;
        p.pernas.forEach((l, k) => {
            if (!l) return;
            l.o.rotationQuaternion = l.q.multiply(BABYLON.Quaternion.RotationAxis(p.eixoPerna[k], k ? a : -a));
        });
        p.bracos.forEach((b, k) => {
            if (!b) return;
            b.o.rotationQuaternion = b.q.multiply(BABYLON.Quaternion.RotationAxis(p.eixoBraco[k], (k ? -a : a) * 0.4));
        });
        p.no.position.y = andando ? Math.abs(Math.sin(t * 9 + p.fase)) * 0.02 : 0;
    }
}
