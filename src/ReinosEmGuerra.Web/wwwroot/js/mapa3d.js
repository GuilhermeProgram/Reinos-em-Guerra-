// Mapa de estratégia em hexágonos 3D (Babylon.js).
// O C# gera o mapa (terreno, reinos, fronteiras) e manda para cá só para desenhar.
// Peças 3D: KayKit Medieval Hexagon Pack (CC0), juntas em modelos/pecas-mapa.glb.

const RAIO = 1.1547;               // raio do hexágono das peças (ponta para cima)
const LARG = 2, PASSO_Z = 1.732;   // distância entre centros: 2 na horizontal, 1,732 entre linhas

let engine, scene, canvas, dotnet, camera, moldes, desenho = [], destaque, mapaAtual;
let celular = false, observadores = [], geracao = 0, modo = "fundo";

function base() { return document.baseURI.replace(/[^/]*$/, ""); }

function carregarScript(src) {
    return new Promise((ok, falha) => {
        const s = document.createElement("script");
        s.src = src; s.onload = ok; s.onerror = () => falha(new Error("não carregou " + src));
        document.head.appendChild(s);
    });
}

// O menu 3D e o mapa podem pedir o motor ao mesmo tempo: uma promessa única evita baixar duas vezes.
function carregarMotor() {
    globalThis.__motorBabylon ??= (async () => {
        if (!globalThis.BABYLON) await carregarScript(base() + "lib/babylon/babylon.js");
        if (!BABYLON.SceneLoader.IsPluginForExtensionAvailable(".glb"))
            await carregarScript(base() + "lib/babylon/babylonjs.loaders.min.js");
    })();
    return globalThis.__motorBabylon;
}

/** Centro do hexágono (q, r) no mundo 3D. */
function centro(q, r) { return new BABYLON.Vector3(LARG * (q + r / 2), 0, -PASSO_Z * r); }

/** Ponto do chão para hexágono (arredondamento em coordenadas cúbicas). */
function hexDoPonto(x, z) {
    const r = -z / PASSO_Z, q = x / LARG - r / 2, s = -q - r;
    let rq = Math.round(q), rr = Math.round(r), rs = Math.round(s);
    const dq = Math.abs(rq - q), dr = Math.abs(rr - r), ds = Math.abs(rs - s);
    if (dq > dr && dq > ds) rq = -rr - rs; else if (dr > ds) rr = -rq - rs;
    return { q: rq, r: rr };
}

export async function iniciar(canvasId, dotnetRef, mapa) {
    canvas = document.getElementById(canvasId);
    dotnet = dotnetRef;
    const minhaVez = ++geracao;
    try { await carregarMotor(); } catch (e) { console.error(e); avisar("erro"); return false; }
    if (minhaVez !== geracao) return false; // fecharam o mapa enquanto o motor baixava
    if (!BABYLON.Engine.isSupported()) { avisar("erro"); return false; }

    celular = matchMedia("(pointer: coarse)").matches;
    engine = new BABYLON.Engine(canvas, true, { antialias: true }, true);
    engine.setHardwareScalingLevel(celular ? Math.max(1, devicePixelRatio / 1.5) : 1 / Math.min(devicePixelRatio, 1.5));
    scene = new BABYLON.Scene(engine);
    globalThis.__mapaReinos = scene; // ajuda a depurar pelo console
    scene.clearColor = new BABYLON.Color4(0.52, 0.68, 0.78, 1);
    scene.ambientColor = new BABYLON.Color3(0.3, 0.3, 0.3);

    // luz do céu + sol inclinado (sombras curtas deixam o relevo legível)
    const ceu = new BABYLON.HemisphericLight("ceu", new BABYLON.Vector3(0.2, 1, 0.1), scene);
    ceu.intensity = 0.75; ceu.groundColor = new BABYLON.Color3(0.35, 0.3, 0.25);
    const sol = new BABYLON.DirectionalLight("sol", new BABYLON.Vector3(-0.5, -1, 0.35), scene);
    sol.intensity = 1.05; sol.diffuse = new BABYLON.Color3(1, 0.96, 0.88);
    sol.position = new BABYLON.Vector3(30, 40, -20);
    const sombras = new BABYLON.ShadowGenerator(celular ? 1024 : 2048, sol);
    sombras.usePercentageCloserFiltering = true;
    sombras.bias = 0.004;
    scene.metadata = { sombras };

    criarCamera();

    const pipeline = new BABYLON.DefaultRenderingPipeline("mapa", true, scene, [camera]);
    pipeline.fxaaEnabled = true;
    // cores das peças já são "pintadas": sem tone mapping para não amarelar o campo
    pipeline.imageProcessing.toneMappingEnabled = false;
    pipeline.imageProcessing.contrast = 1.08;
    pipeline.imageProcessing.vignetteEnabled = true;
    pipeline.imageProcessing.vignetteWeight = 1.4;

    try {
        await carregarMoldes();
    } catch (e) { console.error(e); avisar("erro"); return false; }

    desenhar(mapa);
    configurarToque();
    definirModo(modo);
    engine.runRenderLoop(() => scene.render());
    addEventListener("resize", redimensionar);
    avisar("carregado");
    return true;
}

function avisar(evento, valor) { dotnet?.invokeMethodAsync("EventoMapa", evento, valor ?? ""); }

function criarCamera() {
    camera = new BABYLON.ArcRotateCamera("estrategia", -Math.PI / 2, 0.85, 30, BABYLON.Vector3.Zero(), scene);
    camera.minZ = 0.5; camera.maxZ = 500; camera.fov = 0.7;
    camera.lowerRadiusLimit = 8; camera.upperRadiusLimit = 48;
    camera.lowerBetaLimit = 0.45; camera.upperBetaLimit = 1.15;
    camera.wheelDeltaPercentage = 0.015;
    camera.pinchDeltaPercentage = 0.004;
    // estratégia: arrastar com o botão esquerdo (ou um dedo) move o mapa; botão direito gira
    camera.panningMouseButton = 0;
    camera._useCtrlForPanning = false;
    camera.panningSensibility = 60;
    camera.mapPanning = true;            // anda no plano do chão, sem subir
    camera.panningInertia = 0.85;
    camera.angularSensibilityX = 900;
    camera.inputs.removeByType("ArcRotateCameraKeyboardMoveInput");
    camera.attachControl(canvas, true);
    scene.activeCamera = camera;

    // não deixa a câmera fugir do mapa; no menu, gira devagar como num filme
    scene.onBeforeRenderObservable.add(() => {
        if (!mapaAtual) return;
        if (modo === "fundo") { camera.alpha += engine.getDeltaTime() / 1000 * 0.025; return; }
        const t = camera.target, lim = mapaAtual.limites;
        t.x = BABYLON.Scalar.Clamp(t.x, lim.minX, lim.maxX);
        t.z = BABYLON.Scalar.Clamp(t.z, lim.minZ, lim.maxZ);
        t.y = 0;
    });
}

async function carregarMoldes() {
    const c = await BABYLON.SceneLoader.LoadAssetContainerAsync(base() + "modelos/", "pecas-mapa.glb", scene,
        ev => { if (ev.lengthComputable) avisar("progresso", String(Math.round(ev.loaded / ev.total * 100))); });
    c.addAllToScene();
    moldes = new Map();
    const raiz = c.meshes.find(m => m.name === "__root__");
    raiz.computeWorldMatrix(true);
    for (const no of raiz.getChildren()) {
        // a peça pode ser o próprio nó (malha única) ou ter malhas filhas
        const partes = [no, ...no.getChildMeshes(false)].filter(m => m.getTotalVertices?.() > 0);
        if (!partes.length) continue;
        // cada parte vira uma malha solta já na posição final (peças repetidas chegam como "instâncias")
        const soltas = partes.map(p => {
            p.computeWorldMatrix(true);
            const fonte = p instanceof BABYLON.InstancedMesh ? p.sourceMesh : p;
            const m = fonte.clone("parte", null, true, false);
            m.parent = null; m.position.setAll(0); m.rotationQuaternion = null; m.rotation.setAll(0); m.scaling.setAll(1);
            m.makeGeometryUnique();
            m.bakeTransformIntoVertices(p.getWorldMatrix());
            return m;
        });
        const unica = soltas.length === 1 ? soltas[0] : BABYLON.Mesh.MergeMeshes(soltas, true, true, undefined, false, true);
        if (!unica) { soltas.forEach(m => m.dispose()); continue; }
        unica.name = no.name;
        unica.isPickable = false;
        unica.setEnabled(false);
        moldes.set(no.name, unica);
    }
    for (const m of c.meshes) m.setEnabled(false);
    raiz.dispose(false, false);

    // névoa: o que o reino ainda não descobriu vira um bloco escuro, mais alto que o terreno
    const nevoa = BABYLON.MeshBuilder.CreateCylinder("nevoa", { diameter: RAIO * 2, height: 1.6, tessellation: 6 }, scene);
    nevoa.rotation.y = Math.PI / 6; nevoa.position.y = -0.2; nevoa.bakeCurrentTransformIntoVertices();
    const matN = new BABYLON.StandardMaterial("nevoa", scene);
    matN.diffuseColor = new BABYLON.Color3(0.09, 0.1, 0.13); matN.specularColor = BABYLON.Color3.Black();
    nevoa.material = matN; nevoa.isPickable = false; nevoa.setEnabled(false);
    moldes.set("nevoa", nevoa);

    // penumbra: já explorado, mas fora da vista agora (fica escurecido)
    const penumbra = BABYLON.MeshBuilder.CreateDisc("penumbra", { radius: RAIO, tessellation: 6 }, scene);
    penumbra.rotation.x = Math.PI / 2; penumbra.rotation.y = Math.PI / 6; penumbra.position.y = 1.3;
    penumbra.bakeCurrentTransformIntoVertices();
    const matP = new BABYLON.StandardMaterial("penumbra", scene);
    matP.diffuseColor = BABYLON.Color3.Black(); matP.disableLighting = true; matP.alpha = 0.42;
    penumbra.material = matP; penumbra.isPickable = false; penumbra.setEnabled(false);
    moldes.set("penumbra", penumbra);
    console.info("peças do mapa:", [...moldes.keys()].length);
}

/** Uma cópia leve (thin instance) da peça na posição, girada em passos de 60°. */
function colocar(nome, pos, giro = 0, escala = 1) {
    const m = moldes.get(nome);
    if (!m) return;
    if (!m.isEnabled()) {
        m.setEnabled(true);
        m.receiveShadows = true;
        desenho.push(m);
    }
    const matriz = BABYLON.Matrix.Compose(
        new BABYLON.Vector3(escala, escala, escala),
        BABYLON.Quaternion.RotationAxis(BABYLON.Axis.Y, giro * Math.PI / 3),
        pos);
    m.thinInstanceAdd(matriz, false);
}

// sorteio estável por célula, para o mapa não "piscar" quando redesenha
function sorteio(q, r, n) { const h = Math.abs(Math.sin(q * 127.1 + r * 311.7) * 43758.5453); return Math.floor((h - Math.floor(h)) * n); }

function desenhar(mapa) {
    limpar();
    mapaAtual = mapa;
    const sombras = scene.metadata.sombras;
    const porPos = new Map(mapa.celulas.map(c => [c.q + "," + c.r, c]));
    const capitais = new Map(mapa.reinos.map(r => [r.capitalQ + "," + r.capitalR, r]));

    // casas em volta de cada capital, nas células de campo do próprio reino
    const casas = new Map();
    for (const reino of mapa.reinos) {
        const cor = reino.id === 0 ? "red" : "blue";
        const opcoes = [`building_home_A_${cor}`, `building_home_B_${cor}`, `building_windmill_${cor}`, "building_grain",
            `building_home_A_${cor}`, cor === "red" ? "building_market_red" : `building_tower_A_${cor}`];
        const vizinhos = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
        let i = 0;
        for (const [dq, dr] of vizinhos) {
            const c = porPos.get((reino.capitalQ + dq) + "," + (reino.capitalR + dr));
            if (c && c.dono === reino.id && c.terreno === "Campo") casas.set(c.q + "," + c.r, opcoes[i++ % opcoes.length]);
        }
    }

    let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
    for (const c of mapa.celulas) {
        const p = centro(c.q, c.r);
        const giro = sorteio(c.q, c.r, 6);
        const vis = c.vis ?? 2;
        if (c.terreno !== "Agua") { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z); }
        if (vis === 0) { colocar("nevoa", p); continue; }
        if (vis === 1) colocar("penumbra", p);
        if (c.terreno === "Agua") { colocar("hex_water", p); continue; }
        colocar("hex_grass", p);
        const chave = c.q + "," + c.r;
        const capital = capitais.get(chave);
        if (capital) { colocar(capital.id === 0 ? "building_castle_red" : "building_castle_blue", p, 3); continue; }
        if (casas.has(chave)) { colocar(casas.get(chave), p, giro); continue; }
        switch (c.terreno) {
            case "Floresta": colocar(["trees_A_large", "trees_B_large", "trees_A_medium", "trees_B_medium"][sorteio(c.q, c.r, 4)], p, giro); break;
            case "Colina": colocar(sorteio(c.r, c.q, 2) ? "hills_A" : "hills_B_trees", p, giro); break;
            case "Montanha": colocar(["mountain_A", "mountain_C", "mountain_B_grass_trees"][sorteio(c.q, c.r, 3)], p, giro); break;
        }
    }
    for (const m of desenho) {
        m.thinInstanceBufferUpdated("matrix");
        m.thinInstanceRefreshBoundingInfo(true);
        if (!/^(hex_|nevoa|penumbra)/.test(m.name)) sombras.addShadowCaster(m, false);
        if (m.name === "nevoa") m.receiveShadows = false;
    }

    // mar além do mapa, até o horizonte
    const mar = BABYLON.MeshBuilder.CreateGround("mar", { width: 400, height: 400 }, scene);
    mar.position = new BABYLON.Vector3((minX + maxX) / 2, -0.22, (minZ + maxZ) / 2);
    const matMar = new BABYLON.StandardMaterial("mar", scene);
    // mesma cor dos hexágonos de água, sem luz (senão fica mais escuro que eles)
    matMar.emissiveColor = new BABYLON.Color3(0.16, 0.42, 0.61);
    matMar.disableLighting = true;
    mar.material = matMar; mar.isPickable = false;
    desenho.push(mar);

    desenharTerritorios(mapa, porPos);
    criarNuvens(minX, maxX, minZ, maxZ);

    mapa.limites = { minX, maxX, minZ, maxZ };
    if (mapa.centralizar) {
        camera.target = centro(mapa.reinos[0].capitalQ, mapa.reinos[0].capitalR);
        camera.radius = innerHeight > innerWidth ? 30 : 22;
    }

    // chão invisível só para saber em qual hexágono o jogador tocou
    const chao = BABYLON.MeshBuilder.CreateGround("toque", { width: 400, height: 400 }, scene);
    chao.position = mar.position.clone(); chao.position.y = 0;
    chao.visibility = 0; chao.isPickable = true;
    desenho.push(chao);
}

function desenharTerritorios(mapa, porPos) {
    for (const reino of mapa.reinos) {
        const cor = BABYLON.Color3.FromHexString(reino.cor);

        // tinta leve sobre o território
        const tinta = BABYLON.MeshBuilder.CreateDisc("territorio" + reino.id, { radius: RAIO * 0.97, tessellation: 6 }, scene);
        tinta.rotation.x = Math.PI / 2; tinta.rotation.y = Math.PI / 6;
        tinta.bakeCurrentTransformIntoVertices();
        const mat = new BABYLON.StandardMaterial("tinta" + reino.id, scene);
        mat.diffuseColor = cor; mat.emissiveColor = cor.scale(0.5); mat.alpha = 0.22;
        mat.disableLighting = true; mat.zOffset = -2;
        tinta.material = mat; tinta.isPickable = false;

        // fronteira: um traço em cada lado do hexágono que encosta em outro dono (ou no mar)
        const traco = BABYLON.MeshBuilder.CreateBox("fronteira" + reino.id, { width: RAIO * 0.42, height: 0.05, depth: 0.16 }, scene);
        const matT = new BABYLON.StandardMaterial("fronteira" + reino.id, scene);
        matT.emissiveColor = cor; matT.diffuseColor = cor; matT.disableLighting = true;
        traco.material = matT; traco.isPickable = false;
        let tracos = 0;
        for (const c of mapa.celulas) {
            if (c.dono !== reino.id || (c.vis ?? 2) === 0) continue;
            tinta.thinInstanceAdd(BABYLON.Matrix.Translation(...centro(c.q, c.r).add(new BABYLON.Vector3(0, 0.03, 0)).asArray()), false);
            const a = centro(c.q, c.r);
            for (const [dq, dr] of [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]]) {
                const viz = porPos.get((c.q + dq) + "," + (c.r + dr));
                if (viz && viz.dono === reino.id && (viz.vis ?? 2) !== 0) continue;
                const b = centro(c.q + dq, c.r + dr);
                const meio = a.add(b).scale(0.5);
                const dir = b.subtract(a).normalize();
                const lado = new BABYLON.Vector3(-dir.z, 0, dir.x).scale(RAIO / 2);
                const recuo = dir.scale(-0.08); // um pouco para dentro, para as duas cores não se sobreporem
                const giro = BABYLON.Quaternion.RotationAxis(BABYLON.Axis.Y, Math.atan2(-lado.z, lado.x));
                // dois traços por lado: fica tracejado, como nos mapas de estratégia clássicos
                for (const f of [-0.5, 0.5]) {
                    const pos = meio.add(lado.scale(f)).add(recuo); pos.y = 0.1;
                    traco.thinInstanceAdd(BABYLON.Matrix.Compose(BABYLON.Vector3.One(), giro, pos), false);
                    tracos++;
                }
            }
        }
        for (const m of [tinta, traco]) { m.thinInstanceBufferUpdated("matrix"); m.thinInstanceRefreshBoundingInfo(false); desenho.push(m); }
        if (!tracos) traco.setEnabled(false);
    }

    // anel que marca o hexágono tocado
    destaque = BABYLON.MeshBuilder.CreateTorus("destaque", { diameter: RAIO * 1.7, thickness: 0.08, tessellation: 6 }, scene);
    destaque.rotation.y = Math.PI / 6;
    const matD = new BABYLON.StandardMaterial("destaque", scene);
    matD.emissiveColor = new BABYLON.Color3(1, 0.85, 0.45); matD.disableLighting = true;
    destaque.material = matD; destaque.isPickable = false; destaque.setEnabled(false);
    desenho.push(destaque);
}

function criarNuvens(minX, maxX, minZ, maxZ) {
    const nomes = ["cloud_big", "cloud_small"];
    for (let i = 0; i < 6; i++) {
        const molde = moldes.get(nomes[i % 2]);
        if (!molde) continue;
        const n = molde.clone("nuvem" + i);
        n.setEnabled(true);
        n.position = new BABYLON.Vector3(minX + Math.random() * (maxX - minX), 10 + Math.random() * 3, minZ + Math.random() * (maxZ - minZ));
        n.scaling.setAll(0.45 + Math.random() * 0.35);
        n.visibility = 0.85;
        n.isPickable = false;
        const vel = 0.3 + Math.random() * 0.4;
        observadores.push(scene.onBeforeRenderObservable.add(() => {
            n.position.x += vel * engine.getDeltaTime() / 1000;
            if (n.position.x > maxX + 8) n.position.x = minX - 8;
        }));
        desenho.push(n);
    }
}

function configurarToque() {
    // toque rápido (sem arrastar) escolhe o hexágono
    scene.onPointerObservable.add(info => {
        if (info.type !== BABYLON.PointerEventTypes.POINTERTAP || !mapaAtual || modo !== "jogo") return;
        const pick = scene.pick(scene.pointerX, scene.pointerY, m => m.name === "toque");
        if (!pick?.hit) return;
        const { q, r } = hexDoPonto(pick.pickedPoint.x, pick.pickedPoint.z);
        const cel = mapaAtual.celulas.find(c => c.q === q && c.r === r);
        if (!cel) return;
        destaque.position = centro(q, r).add(new BABYLON.Vector3(0, cel.terreno === "Agua" ? -0.1 : 0.15, 0));
        destaque.setEnabled(true);
        avisar("celula", `${q},${r}`);
    });
}

/** Troca o mapa ou mostra o novo turno, sem recarregar as peças. */
export function redesenhar(mapa) { if (scene) { desenhar(mapa); if (modo === "fundo") enquadrarFundo(); } }

/** "fundo": câmera de cinema girando atrás do menu. "jogo": o jogador controla. */
export function definirModo(novo) {
    modo = novo;
    if (!scene) return;
    destaque?.setEnabled(false);
    if (modo === "jogo") camera.attachControl(canvas, true);
    else { camera.detachControl(); enquadrarFundo(); }
}

function enquadrarFundo() {
    const l = mapaAtual?.limites;
    if (!l) return;
    camera.target = new BABYLON.Vector3((l.minX + l.maxX) / 2, 0, (l.minZ + l.maxZ) / 2);
    camera.radius = innerHeight > innerWidth ? 44 : 30;
    camera.beta = 0.82;
}

function limpar() {
    for (const o of observadores) scene.onBeforeRenderObservable.remove(o);
    observadores = [];
    for (const m of desenho) {
        if (moldes && moldes.get(m.name) === m) { m.thinInstanceCount = 0; m.setEnabled(false); m.thinInstanceSetBuffer("matrix", null); continue; }
        // nuvens são cópias das peças e dividem a textura com elas: não apagar a textura junto
        m.dispose(false, !m.name.startsWith("nuvem"));
    }
    desenho = [];
}

function redimensionar() { engine?.resize(); }

export function parar() {
    geracao++;
    removeEventListener("resize", redimensionar);
    engine?.dispose();
    engine = scene = moldes = mapaAtual = null; desenho = [];
}
