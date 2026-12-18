import { todasAsReceitas, receitaDaCelula, casasDasCapitais, criarPecasExtras } from "./receitas.js";
import { montarMolde, criarTropa, definirPose } from "./tropas.js";
import { construirTerreno, FOG_D, HAZE, PARA_O_SOL } from "./terra3d.js";
import { criarPapel } from "./papel.js";
// Mapa de estratégia em hexágonos 3D (Babylon.js).
// O C# gera o mapa (terreno, reinos, fronteiras) e manda para cá só para desenhar.
// Peças 3D: KayKit Medieval Hexagon Pack (CC0), juntas em modelos/pecas-mapa.glb.

const RAIO = 1.1547;               // raio do hexágono das peças (ponta para cima)
const LARG = 2, PASSO_Z = 1.732;   // distância entre centros: 2 na horizontal, 1,732 entre linhas

let engine, scene, canvas, dotnet, camera, moldes, desenho = [], destaque, mapaAtual;
let celular = false, observadores = [], geracao = 0, modo = "fundo";
const personagens = {};   // tipo -> molde da tropa (AssetContainer já vestido)
let coresDosReinos = new Map();
let tabelaCosta = null;
const receitas = todasAsReceitas();
const unidades = new Map();   // id -> { tropa, raiz, q, r, andando }
let marcasAlcance, anelSelecao;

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
    // Desempenho: desenha na resolução da tela (sem "super-resolução"), e o celular um pouco abaixo
    engine = new BABYLON.Engine(canvas, true, { antialias: true, powerPreference: "high-performance" }, false);
    engine.setHardwareScalingLevel(celular ? Math.max(1, devicePixelRatio / 1.6) : 1);
    // Navegador sem aceleração de vídeo (placa desligada ou bloqueada) desenha tudo no processador: aí trava.
    placaDeVideo = engine.getGlInfo()?.renderer ?? "";
    if (/swiftshader|llvmpipe|software|basic render/i.test(placaDeVideo)) avisar("semAceleracao", placaDeVideo);
    scene = new BABYLON.Scene(engine);
    scene.skipPointerMovePicking = true;   // não procura objetos a cada movimento do mouse
    scene.autoClearDepthAndStencil = false;
    globalThis.__mapaReinos = scene; // ajuda a depurar pelo console
    // atmosfera: o mundo some numa névoa arroxeada ao longe, como nos jogos de estratégia modernos
    const haze = HAZE(BABYLON);
    // O "horizonte" (papel ou mar além da malha) é só um pano de fundo: fica num grupo de desenho próprio, que
    // sempre vai por baixo. Antes ele ficava na altura do mar e cortava o fundo do relevo, deixando uma mancha
    // escura de borda serrilhada onde nada projetava sombra.
    scene.setRenderingAutoClearDepthStencil(1, true, true, true);
    scene.onNewMeshAddedObservable.add(m => { if (m.name !== "horizonte") m.renderingGroupId = 1; });
    scene.clearColor = new BABYLON.Color4(haze.r, haze.g, haze.b, 1);
    scene.ambientColor = new BABYLON.Color3(0.3, 0.3, 0.3);
    scene.fogMode = BABYLON.Scene.FOGMODE_EXP2; scene.fogDensity = FOG_D; scene.fogColor = haze;

    // luz do céu + sol inclinado (sombras curtas deixam o relevo legível)
    const ceu = new BABYLON.HemisphericLight("ceu", new BABYLON.Vector3(0.2, 1, 0.1), scene);
    ceu.intensity = 0.75; ceu.groundColor = new BABYLON.Color3(0.35, 0.3, 0.25);
    const sol = new BABYLON.DirectionalLight("sol", new BABYLON.Vector3(-PARA_O_SOL[0], -PARA_O_SOL[1], -PARA_O_SOL[2]), scene);
    sol.intensity = 1.05; sol.diffuse = new BABYLON.Color3(1, 0.96, 0.88);
    sol.position = new BABYLON.Vector3(30, 40, -20);
    // Sem mapa de sombras do motor: a sombra do relevo já vem calculada no próprio terreno (terra3d.js) e a
    // de cada árvore, pedra e tropa é uma mancha colada nela. Nada projeta sombra a partir de um objeto.

    criarCamera();

    // Ajuste de imagem direto nos materiais (sem passada extra de pós-processamento na tela inteira)
    const ip = scene.imageProcessingConfiguration;
    ip.toneMappingEnabled = false; // cores das peças já são "pintadas": sem tone mapping para não amarelar o campo
    ip.contrast = 1.08;
    ip.vignetteEnabled = true;
    ip.vignetteWeight = 1.4;
    // cores um pouco menos "de brinquedo" (o mesmo ajuste das fotos do mapa 2D)
    const curvas = new BABYLON.ColorCurves();
    curvas.globalSaturation = -28;
    curvas.shadowsHue = 220; curvas.shadowsDensity = 12; curvas.shadowsSaturation = 20;
    ip.colorCurvesEnabled = true;
    ip.colorCurves = curvas;

    try {
        await carregarMoldes();
        carregarTexturas();
        await garantirPersonagens(mapa);
    } catch (e) { console.error(e); avisar("erro"); return false; }

    desenhar(mapa);
    configurarToque();
    definirModo(modo);
    engine.runRenderLoop(quadro);
    addEventListener("resize", redimensionar);
    avisar("carregado");
    return true;
}

function avisar(evento, valor) { dotnet?.invokeMethodAsync("EventoMapa", evento, valor ?? ""); }

// ---------------- Desenho sob demanda ----------------
// Antes o mapa era redesenhado a 60 (ou 144) quadros por segundo o tempo todo, mesmo parado.
// Agora: rápido só quando algo se mexe (câmera, tropa andando); parado, cai para ~24 quadros/s,
// o suficiente para a respiração do guerreiro e as nuvens, e a placa de vídeo descansa.
const QUADRO_CALMO = 1000 / 24;
let ultimoQuadro = 0, agitadoAte = 0, ultimaCamera = "";
let fps = 0, contagem = 0, inicioContagem = performance.now();

export function agitar(ms = 600) { agitadoAte = Math.max(agitadoAte, performance.now() + ms); }

function cameraMexeu() {
    const c = camera;
    const chave = `${c.alpha.toFixed(4)}|${c.beta.toFixed(4)}|${c.radius.toFixed(3)}|${c.target.x.toFixed(3)}|${c.target.z.toFixed(3)}`;
    const mudou = chave !== ultimaCamera;
    ultimaCamera = chave;
    return mudou || c.inertialAlphaOffset || c.inertialBetaOffset || c.inertialRadiusOffset
        || c.inertialPanningX || c.inertialPanningY;
}

function quadro() {
    const agora = performance.now();
    // intervalo real entre quadros do navegador (inclui o trabalho da placa de vídeo, que o render() não mostra)
    if (ultimaChamada) { somaIntervalo += agora - ultimaChamada; chamadas++; }
    ultimaChamada = agora;
    // no menu a câmera gira sozinha bem devagar: isso não precisa de quadros rápidos
    const mexeu = cameraMexeu() && modo === "jogo";
    const agitado = agora < agitadoAte || mexeu || [...unidades.values()].some(u => u.andando);
    if (agitado) agitar(400);
    if (!agitado && agora - ultimoQuadro < QUADRO_CALMO) return;
    ultimoQuadro = agora;
    dtAtual = Math.min(0.1, (agora - marcaTempo) / 1000);
    marcaTempo = agora;
    scene.render();
    contagem++;
    if (agora - inicioContagem >= 1000) {
        fps = Math.round(contagem * 1000 / (agora - inicioContagem));
        const medio = chamadas ? somaIntervalo / chamadas : 16;
        contagem = 0; chamadas = 0; somaIntervalo = 0; inicioContagem = agora;
        ajustarQualidade(medio);
        if (medidor) medidor.textContent =
            `${fps} desenhos/s (parado: 24 de propósito) · navegador a ${Math.round(1000 / Math.max(medio, 1))} quadros/s · qualidade ${3 - nivelQualidade}/3 · ${placaDeVideo.replace(/^ANGLE \(|\)$/g, "").slice(0, 50)}`;
    }
}

// Qualidade automática: se o navegador leva mais de 22 ms entre quadros (menos de ~45 quadros/s),
// baixa a resolução e depois desliga as manchas de sombra. Só desce, nunca sobe (evita ficar piscando).
let semManchas = false;
let somaIntervalo = 0, chamadas = 0, ultimaChamada = 0, nivelQualidade = 0, segundosLentos = 0;
function ajustarQualidade(msPorQuadro) {
    if (nivelQualidade >= 2 || !engine) return;
    segundosLentos = msPorQuadro > 22 ? segundosLentos + 1 : 0;
    if (segundosLentos < 2) return;
    segundosLentos = 0;
    nivelQualidade++;
    if (nivelQualidade === 1) engine.setHardwareScalingLevel(engine.getHardwareScalingLevel() * 1.5);
    if (nivelQualidade === 2) {
        semManchas = true; moldes.get("sombra_blob")?.setEnabled(false); // últimos recursos: sem as manchas de sombra
    }
    console.info("Mapa 3D: qualidade reduzida para", 3 - nivelQualidade, "de 3");
}

// tempo real entre quadros desenhados (com o desenho sob demanda, o "delta" do motor não serve)
let marcaTempo = performance.now(), dtAtual = 0;
function segundosDesdeUltimo() { return dtAtual; }

let medidor = null, placaDeVideo = "";
/** Mostra (ou esconde) um contador de quadros por segundo no canto da tela. */
export function mostrarMedidor(sim) {
    if (sim && !medidor) {
        medidor = document.createElement("div");
        medidor.className = "medidor-fps";
        document.body.appendChild(medidor);
    } else if (!sim && medidor) { medidor.remove(); medidor = null; }
}

function criarCamera() {
    camera = new BABYLON.ArcRotateCamera("estrategia", -Math.PI / 2, 1.0, 26, BABYLON.Vector3.Zero(), scene);
    camera.minZ = 0.5; camera.maxZ = 600; camera.fov = 0.7;
    camera.lowerRadiusLimit = 6; camera.upperRadiusLimit = 48;
    camera.lowerBetaLimit = 0.45; camera.upperBetaLimit = 1.3;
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
        if (modo === "fundo") { camera.alpha += segundosDesdeUltimo() * 0.025; return; }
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
    for (const [nome, m] of Object.entries(criarPecasExtras(BABYLON, scene))) { m.isPickable = false; moldes.set(nome, m); }

    // névoa: o que o reino ainda não descobriu vira um bloco escuro, mais alto que o terreno
    const nevoa = BABYLON.MeshBuilder.CreateCylinder("nevoa", { diameter: RAIO * 2, height: 1.6, tessellation: 6 }, scene);
    nevoa.rotation.y = Math.PI / 6; nevoa.position.y = -0.2; nevoa.bakeCurrentTransformIntoVertices();
    const matN = new BABYLON.StandardMaterial("nevoa", scene);
    matN.diffuseColor = new BABYLON.Color3(0.13, 0.11, 0.085); matN.specularColor = BABYLON.Color3.Black();
    nevoa.material = matN; nevoa.isPickable = false; nevoa.setEnabled(false);
    moldes.set("nevoa", nevoa);

    // chão com textura: um hexágono fino logo acima do topo da peça (igual às fotos do mapa 2D)
    const chao = moldes.get("hex_grass"); chao.refreshBoundingInfo();
    const topoGrama = chao.getBoundingInfo().boundingBox.maximumWorld.y;
    const aguaMolde = moldes.get("hex_water"); aguaMolde.refreshBoundingInfo();
    const topoAgua = aguaMolde.getBoundingInfo().boundingBox.maximumWorld.y;
    for (const solo of ["viva", "flores", "seca", "floresta", "colina", "rocha", "agua"]) {
        const disco = BABYLON.MeshBuilder.CreateDisc("solo_" + solo, { radius: RAIO * 0.985, tessellation: 6 }, scene);
        disco.rotation.x = Math.PI / 2; disco.rotation.y = Math.PI / 6; disco.position.y = (solo === "agua" ? topoAgua : topoGrama) + 0.004;
        disco.bakeCurrentTransformIntoVertices();
        const mat = new BABYLON.StandardMaterial("solo_" + solo, scene);
        mat.diffuseTexture = new BABYLON.Texture(base() + "img/solo-" + solo + ".webp", scene);
        mat.diffuseTexture.uScale = mat.diffuseTexture.vScale = solo === "agua" ? 0.7 : 0.55;
        mat.specularColor = BABYLON.Color3.Black();
        if (solo === "agua") { mat.diffuseTexture.hasAlpha = true; mat.useAlphaFromDiffuseTexture = true; }
        disco.material = mat; disco.isPickable = false; disco.setEnabled(false);
        moldes.set("solo_" + solo, disco);
    }
    // praça de terra batida das capitais
    const praca = BABYLON.MeshBuilder.CreateDisc("praca", { radius: 0.9, tessellation: 40 }, scene);
    praca.rotation.x = Math.PI / 2; praca.position.y = topoGrama + 0.006; praca.bakeCurrentTransformIntoVertices();
    const matPraca = new BABYLON.StandardMaterial("praca", scene);
    matPraca.diffuseTexture = new BABYLON.Texture(base() + "img/solo-praca.webp", scene); matPraca.diffuseTexture.hasAlpha = true;
    matPraca.useAlphaFromDiffuseTexture = true; matPraca.specularColor = BABYLON.Color3.Black();
    praca.material = matPraca; praca.isPickable = false; praca.setEnabled(false);
    moldes.set("praca", praca);

    // tabela das praias (medida junto com as fotos do 2D)
    try { tabelaCosta = (await (await fetch(base() + "img/mapa-pecas.json")).json()).costa; } catch { tabelaCosta = null; }

    // penumbra: já explorado, mas fora da vista agora (fica escurecido)
    const penumbra = BABYLON.MeshBuilder.CreateDisc("penumbra", { radius: RAIO, tessellation: 6 }, scene);
    penumbra.rotation.x = Math.PI / 2; penumbra.rotation.y = Math.PI / 6; penumbra.position.y = 1.3;
    penumbra.bakeCurrentTransformIntoVertices();
    const matP = new BABYLON.StandardMaterial("penumbra", scene);
    matP.diffuseColor = BABYLON.Color3.Black(); matP.disableLighting = true; matP.alpha = 0.42;
    penumbra.material = matP; penumbra.isPickable = false; penumbra.setEnabled(false);
    moldes.set("penumbra", penumbra);
    // mancha de sombra embaixo de árvores e pedras (a sombra do sol só vale para o relevo, que é calculado antes)
    const blob = BABYLON.MeshBuilder.CreateDisc("sombra_blob", { radius: 1, tessellation: 20 }, scene);
    blob.rotation.x = Math.PI / 2; blob.bakeCurrentTransformIntoVertices();
    const pos = blob.getVerticesData(BABYLON.VertexBuffer.PositionKind), cores = [];
    for (let i = 0; i < blob.getTotalVertices(); i++) cores.push(0.03, 0.04, 0.03, Math.hypot(pos[i * 3], pos[i * 3 + 2]) < 0.01 ? 0.55 : 0);
    blob.setVerticesData(BABYLON.VertexBuffer.ColorKind, cores); blob.hasVertexAlpha = true;
    const matBlob = new BABYLON.StandardMaterial("sombra_blob", scene);
    matBlob.disableLighting = true; matBlob.emissiveColor = BABYLON.Color3.White(); matBlob.specularColor = BABYLON.Color3.Black(); matBlob.zOffset = -1;
    blob.material = matBlob; blob.isPickable = false; blob.setEnabled(false);
    moldes.set("sombra_blob", blob);
    console.info("peças do mapa:", [...moldes.keys()].length);
}

let texturas = null, terra = null;
function carregarTexturas() {
    const t = n => { const x = new BABYLON.Texture(base() + "img/solo-" + n + ".webp", scene); return x; };
    texturas = { viva: t("viva"), seca: t("seca"), floresta: t("floresta"), colina: t("colina"), rocha: t("rocha"),
        papel: new BABYLON.Texture(criarPapel().toDataURL("image/png"), scene) };
    for (const x of Object.values(texturas)) { x.wrapU = x.wrapV = BABYLON.Texture.WRAP_ADDRESSMODE; x.anisotropicFilteringLevel = 4; }
}

/** Quanto falta da base da peça até o chão (as peças KayKit têm a base em alturas diferentes). */
function pisoDe(nome) {
    const m = moldes.get(nome);
    if (!m) return 0;
    if (m.__piso === undefined) { m.refreshBoundingInfo(); const b = m.getBoundingInfo().boundingBox; m.__piso = b.minimumWorld.y; m.__alto = b.maximumWorld.y - b.minimumWorld.y; }
    return m.__piso;
}
function altoDe(nome) { pisoDe(nome); return moldes.get(nome)?.__alto ?? 1; }

/** Uma cópia leve (thin instance) da peça na posição, girada em passos de 60°. */
const coresPorMolde = new Map();
function colocar(nome, pos, giro = 0, escala = 1, cor = null) {
    const m = moldes.get(nome);
    if (!m || (semManchas && nome === "sombra_blob")) return;
    // toda instância leva uma cor (branco = sem mudança): com cores só em parte delas, a lista de cores ficava
    // desalinhada das instâncias e as últimas peças (pedras e árvores) saíam pretas, sem forma de pedra.
    { let l = coresPorMolde.get(nome); if (!l) coresPorMolde.set(nome, l = []); if (cor) l.push(cor[0], cor[1], cor[2], 1); else l.push(1, 1, 1, 1); }
    if (!m.isEnabled()) {
        m.setEnabled(true);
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
    mapaAtual = mapa; globalThis.__mapaDados = mapa; // (o segundo ajuda a depurar pelo console)
    const porPos = new Map(mapa.celulas.map(c => [c.q + "," + c.r, c]));
    const capitais = new Map(mapa.reinos.map(r => [r.capitalQ + "," + r.capitalR, r]));

    // as mesmas receitas do 2D (receitas.js) dizem o que fica em cada lugar especial (capital, casas, cavernas...)
    const casas = casasDasCapitais(mapa, porPos);
    const especiais = new Set(casas.keys());

    // o terreno inteiro é uma malha só, com relevo; o que o C# manda (hexágonos) vira altura e cor
    const t0 = performance.now();
    terra = construirTerreno(BABYLON, scene, mapa, texturas, { modo, especiais, observadores });
    console.info("terreno 3D montado em", Math.round(performance.now() - t0), "ms");
    desenho.push(terra.malha, terra.agua);

    // fora da malha: papel (jogo) ou mar (menu), até o horizonte
    const lim = terra.limites;
    const horizonte = BABYLON.MeshBuilder.CreateGround("horizonte", { width: 900, height: 900 }, scene);
    horizonte.position = new BABYLON.Vector3((lim.minX + lim.maxX) / 2, modo === "jogo" ? -0.002 : -0.62, (lim.minZ + lim.maxZ) / 2);
    const matH = new BABYLON.StandardMaterial("horizonte", scene);
    if (modo === "jogo") {
        matH.diffuseTexture = texturas.papel; matH.diffuseTexture.uScale = matH.diffuseTexture.vScale = 900 / 14;
        matH.emissiveColor = new BABYLON.Color3(0.1, 0.09, 0.07); matH.specularColor = BABYLON.Color3.Black();
    } else { matH.emissiveColor = new BABYLON.Color3(0.07, 0.21, 0.4); matH.disableLighting = true; }
    horizonte.material = matH; horizonte.isPickable = false; horizonte.renderingGroupId = 0;
    desenho.push(horizonte);

    // construções e lugares especiais, com as mesmas peças do 2D, apoiadas no relevo
    let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
    for (const c of mapa.celulas) {
        const p = centro(c.q, c.r);
        if (c.terreno !== "Agua") { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z); }
        const vis = c.vis ?? 2;
        if (vis === 0 && modo === "jogo") continue;
        const chave = c.q + "," + c.r;
        const capital = capitais.get(chave);
        if (!(capital || c.casa > 0 || c.cidade > 0 || c.local || casas.has(chave))) continue;
        const receita = receitas[receitaDaCelula(c, mapa, porPos, casas, tabelaCosta)];
        if (!receita) continue;
        for (const [nome, dx, dz, k, g] of receita.pecas) {
            if (nome === "building_grain") continue;            // o campo de grão é uma placa hexagonal: fica estranho sem o tabuleiro
            const x = p.x + dx, z = p.z + dz;
            const y = terra.altura(x, z) - pisoDe(nome) * k + (nome === "praca" ? 0.035 : 0);
            colocar(nome, new BABYLON.Vector3(x, y, z), g, k);
        }
        if (capital?.obra) colocar("building_scaffolding", new BABYLON.Vector3(p.x, terra.altura(p.x, p.z) - pisoDe("building_scaffolding") * 0.6, p.z + 0.02), 0, 0.6);
    }
    espalharNatureza();

    for (const [nome, lista] of coresPorMolde) moldes.get(nome)?.thinInstanceSetBuffer("color", new Float32Array(lista), 4, false);
    coresPorMolde.clear();
    for (const m of desenho) {
        if (!m.thinInstanceBufferUpdated) continue;
        m.thinInstanceBufferUpdated("matrix");
        m.thinInstanceRefreshBoundingInfo(true);
    }

    desenharTerritorios(mapa, porPos);
    coresDosReinos = new Map(mapa.reinos.map(r => [r.id, r.cor]));
    sincronizarUnidades(mapa.unidades ?? [], porPos);

    mapa.limites = { minX, maxX, minZ, maxZ };
    if (mapa.centralizar) {
        camera.target = centro(mapa.reinos[0].capitalQ, mapa.reinos[0].capitalR);
        camera.radius = innerHeight > innerWidth ? 30 : 22;
        camera.alpha = -Math.PI / 2; // norte para cima, igual ao mapa 2D
    }

    // chão invisível só para o toque que cair fora da malha
    const chao = BABYLON.MeshBuilder.CreateGround("toque", { width: 600, height: 600 }, scene);
    chao.position = new BABYLON.Vector3((lim.minX + lim.maxX) / 2, 0, (lim.minZ + lim.maxZ) / 2);
    chao.visibility = 0; chao.isPickable = true;
    desenho.push(chao);
}

/** Árvores, pedras e arbustos espalhados pelo relevo: muitos e pequenos (floresta densa, colinas ralas, pedras na montanha). */
function espalharNatureza() {
    const lim = terra.limites, passo = 0.3;
    const h2 = (i, j, k) => { let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1442695041)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
    const alvoArvore = 0.62, alvoPedra = 0.13;
    const kArv = nome => alvoArvore / altoDe(nome), kPed = nome => alvoPedra / altoDe(nome);
    const arvores = ["tree_single_A", "tree_single_B"], pedras = ["rock_single_A", "rock_single_B", "rock_single_C", "rock_single_D", "rock_single_E"];
    let n = 0;
    for (let i = 0, gx = lim.minX; gx < lim.maxX; gx += passo, i++) {
        for (let j = 0, gz = lim.minZ; gz < lim.maxZ; gz += passo, j++) {
            const x = gx + (h2(i, j, 1) - 0.5) * passo, z = gz + (h2(i, j, 2) - 0.5) * passo;
            const a = terra.amostrar(x, z);
            if (a.kn < 0.9 || a.esp > 0.12) continue;
            const alt = terra.altura(x, z);
            if (alt < 0.12) continue;
            const inclinacao = Math.hypot(terra.altura(x + 0.15, z) - alt, terra.altura(x, z + 0.15) - alt) / 0.15;
            const [, campo, floresta, colina, montanha] = a.w;
            const pArvore = Math.pow(floresta, 1.4) * 0.9 + colina * 0.05 * (alt < 0.9 ? 1 : 0) + campo * 0.018 + montanha * 0.1 * (alt < 1.1 ? 1 : 0);
            const pPedra = montanha * 0.1 + colina * 0.06 + campo * 0.02 + floresta * 0.03;
            const r1 = h2(i, j, 3), r2 = h2(i, j, 4);
            if (inclinacao < 0.85 && r1 < pArvore) {
                const nome = arvores[h2(i, j, 5) < 0.55 ? 0 : 1], k = kArv(nome) * (0.7 + 0.6 * h2(i, j, 6));
                {
                    // cada árvore com um tom de verde um pouco diferente (algumas mais amareladas, outras mais frias)
                    const v = 0.78 + 0.4 * h2(i, j, 11), q = h2(i, j, 12);
                    colocar(nome, new BABYLON.Vector3(x, alt - pisoDe(nome) * k - 0.02, z), h2(i, j, 7) * 6, k, [v * (0.9 + 0.35 * q), v, v * (1.1 - 0.35 * q)]);
                }
                colocar("sombra_blob", new BABYLON.Vector3(x + 0.1, alt + 0.025, z + 0.08), 0, 0.3 * k / kArv(nome) * 1);
                n++;
            } else if (r2 < pPedra) {
                const nome = pedras[Math.floor(h2(i, j, 8) * 5)], k = kPed(nome) * (0.5 + 0.9 * Math.pow(h2(i, j, 9), 2.5));
                { const v = 0.7 + 0.35 * h2(i, j, 13); colocar(nome, new BABYLON.Vector3(x, alt - pisoDe(nome) * k - 0.03, z), h2(i, j, 10) * 6, k, [v * 1.04, v * 0.95, v * 0.9]); }
                n++;
            }
        }
    }
    console.info("natureza espalhada:", n);
}

function desenharTerritorios(mapa, porPos) {
    // as cores e a fronteira dos reinos agora são desenhadas no shader do terreno; sobra o anel de seleção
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
            n.position.x += vel * segundosDesdeUltimo();
            if (n.position.x > maxX + 8) n.position.x = minX - 8;
        }));
        desenho.push(n);
    }
}

function configurarToque() {
    // toque rápido (sem arrastar) escolhe o hexágono
    scene.onPointerObservable.add(info => {
        if (info.type !== BABYLON.PointerEventTypes.POINTERTAP || !mapaAtual || modo !== "jogo") return;
        const pick = scene.pick(scene.pointerX, scene.pointerY, m => m.name === "terreno" || m.name === "toque");
        if (!pick?.hit) return;
        const { q, r } = hexDoPonto(pick.pickedPoint.x, pick.pickedPoint.z);
        const cel = mapaAtual.celulas.find(c => c.q === q && c.r === r);
        if (!cel) return;
        { const c0 = centro(q, r); destaque.position = new BABYLON.Vector3(c0.x, alturaEm(c0.x, c0.z) + 0.12, c0.z); }
        destaque.setEnabled(true);
        avisar("celula", `${q},${r}`);
    });
}

// ---------------- Tropas ----------------

const moldesPendentes = new Map();   // tipo -> promessa do molde que ainda está sendo montado

/**
 * Gente adulta (Quaternius, CC0) vestida, armada e animada; montada uma vez e copiada para cada tropa.
 * Só monta o que aparece no mapa agora (cada povo e cada era tem o seu guerreiro), o resto vem quando precisar.
 */
async function garantirPersonagens(mapa) {
    const tipos = new Set(["Batedor", ...(mapa.unidades ?? []).map(u => u.visual)]);
    await Promise.all([...tipos].filter(t => !personagens[t]).map(tipo => {
        if (!moldesPendentes.has(tipo)) {
            moldesPendentes.set(tipo, montarMolde(scene, base() + "modelos/tropas/", tipo)
                .then(m => { personagens[tipo] = m; })
                .catch(e => console.warn("sem molde para", tipo, e))
                .finally(() => moldesPendentes.delete(tipo)));
        }
        return moldesPendentes.get(tipo);
    }));
}

/** Altura do chão num ponto do mundo (o mar fica no nível 0). */
function alturaEm(x, z) { return Math.max(0, terra?.altura(x, z) ?? 0); }

function sincronizarUnidades(lista, porPos) {
    const ids = new Set(lista.map(u => u.id));
    for (const [id, u] of unidades) if (!ids.has(id) || u.tipo !== lista.find(d => d.id === id)?.visual) { u.tropa.dispose(); unidades.delete(id); }
    for (const dados of lista) {
        let u = unidades.get(dados.id);
        if (!u) u = criarUnidade(dados.id, dados.visual, dados.dono);
        if (u.andando) continue;
        definirPose(u.tropa, dados.ocupada ? "trabalhando" : "parado");
        const cel = porPos.get(dados.q + "," + dados.r);
        { const c0 = centro(dados.q, dados.r); u.raiz.position = new BABYLON.Vector3(c0.x, alturaEm(c0.x, c0.z), c0.z); }
        u.q = dados.q; u.r = dados.r;
    }
}

function criarUnidade(id, tipo, dono) {
    const molde = personagens[tipo] ?? personagens.Batedor;
    const tropa = criarTropa(scene, molde, "tropa" + id, coresDosReinos.get(dono) ?? "#888888", id);
    const raiz = tropa.raiz;
    raiz.rotation.y = Math.PI;
    // sombra simples (um disco escuro): a sombra do sol só é calculada para o cenário parado
    const sombra = BABYLON.MeshBuilder.CreateDisc("sombra" + id, { radius: 0.5, tessellation: 20 }, scene);
    sombra.rotation.x = Math.PI / 2; sombra.position.y = 0.02; sombra.parent = raiz; sombra.isPickable = false;
    sombra.scaling.y = 0.8;
    const mat = new BABYLON.StandardMaterial("sombra" + id, scene);
    mat.diffuseColor = BABYLON.Color3.Black(); mat.disableLighting = true; mat.alpha = 0.3;
    sombra.material = mat;
    const u = { id, tipo, tropa, raiz, andando: false };
    unidades.set(id, u);
    return u;
}

/** Anda passo a passo pelo caminho (lista de [q, r]); a promessa termina quando chega. */
export function animarMovimento(id, caminho, terrenos) {
    const u = unidades.get(id);
    if (!u || !caminho.length) return Promise.resolve();
    limparAlcance();
    u.andando = true;
    definirPose(u.tropa, "andando");
    const pontos = caminho.map(([q, r]) => { const c0 = centro(q, r); return new BABYLON.Vector3(c0.x, alturaEm(c0.x, c0.z), c0.z); });
    return new Promise(ok => {
        let i = 0, t = 0, de = u.raiz.position.clone();
        const obs = scene.onBeforeRenderObservable.add(() => {
            const para = pontos[i];
            const dir = para.subtract(de);
            const alvoGiro = Math.atan2(dir.x, dir.z);
            u.raiz.rotation.y = BABYLON.Scalar.LerpAngle(u.raiz.rotation.y, alvoGiro, 0.25);
            t += engine.getDeltaTime() / 1000 / 0.45; // 0,45 s por hexágono
            u.raiz.position = BABYLON.Vector3.Lerp(de, para, Math.min(1, t));
            u.raiz.position.y = alturaEm(u.raiz.position.x, u.raiz.position.z);
            if (t < 1) return;
            i++; t = 0; de = para.clone();
            if (i < pontos.length) return;
            scene.onBeforeRenderObservable.remove(obs);
            u.andando = false;
            u.q = caminho.at(-1)[0]; u.r = caminho.at(-1)[1];
            definirPose(u.tropa, "parado");
            ok();
        });
    });
}

/** Destaca a tropa escolhida e os hexágonos para onde ela pode ir. */
export function mostrarAlcance(id, lista, terrenos) {
    limparAlcance();
    const u = unidades.get(id);
    if (!u) return;
    if (!anelSelecao) {
        anelSelecao = BABYLON.MeshBuilder.CreateTorus("selecao", { diameter: 0.9, thickness: 0.06, tessellation: 32 }, scene);
        const m = new BABYLON.StandardMaterial("selecao", scene);
        m.emissiveColor = new BABYLON.Color3(1, 0.85, 0.4); m.disableLighting = true;
        anelSelecao.material = m; anelSelecao.isPickable = false;
    }
    anelSelecao.parent = u.raiz; anelSelecao.position.y = 0.05; anelSelecao.setEnabled(true);

    if (!marcasAlcance) {
        marcasAlcance = BABYLON.MeshBuilder.CreateDisc("alcance", { radius: RAIO * 0.8, tessellation: 6 }, scene);
        marcasAlcance.rotation.x = Math.PI / 2; marcasAlcance.rotation.y = Math.PI / 6;
        marcasAlcance.bakeCurrentTransformIntoVertices();
        const m = new BABYLON.StandardMaterial("alcance", scene);
        m.emissiveColor = new BABYLON.Color3(1, 0.86, 0.45); m.disableLighting = true; m.alpha = 0.35;
        marcasAlcance.material = m; marcasAlcance.isPickable = false;
    }
    lista.forEach(([q, r]) => {
        const c0 = centro(q, r);
        // o disco é plano: fica na altura do ponto mais alto do hexágono, para não afundar na encosta
        let topo = alturaEm(c0.x, c0.z);
        for (let a = 0; a < 6; a++) topo = Math.max(topo, alturaEm(c0.x + Math.cos(a * Math.PI / 3) * 0.8, c0.z + Math.sin(a * Math.PI / 3) * 0.8));
        marcasAlcance.thinInstanceAdd(BABYLON.Matrix.Translation(c0.x, topo + 0.07, c0.z), false);
    });
    marcasAlcance.thinInstanceBufferUpdated("matrix");
    marcasAlcance.thinInstanceRefreshBoundingInfo(false);
    marcasAlcance.setEnabled(lista.length > 0);
}

export function limparAlcance() {
    agitar();
    anelSelecao?.setEnabled(false);
    if (marcasAlcance) { marcasAlcance.thinInstanceCount = 0; marcasAlcance.setEnabled(false); }
}

/** Troca o mapa ou mostra o novo turno, sem recarregar as peças. */
export async function redesenhar(mapa) { if (scene) { await garantirPersonagens(mapa); desenhar(mapa); if (modo === "fundo") enquadrarFundo(); agitar(); } }

/** "fundo": câmera de cinema girando atrás do menu. "jogo": o jogador controla. */
export function definirModo(novo) {
    modo = novo;
    if (!scene) return;
    agitar();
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
        if (moldes && moldes.get(m.name) === m) { m.thinInstanceCount = 0; m.setEnabled(false); m.thinInstanceSetBuffer("matrix", null); m.thinInstanceSetBuffer("color", null); continue; }
        // as texturas do chão são compartilhadas entre redesenhos: apaga a malha e o material, mas não elas
        if (/^(terreno|agua|horizonte)$/.test(m.name)) { const mat = m.material; m.dispose(false, false); mat?.dispose(false, false); continue; }
        // nuvens são cópias das peças e dividem a textura com elas: não apagar a textura junto
        m.dispose(false, !m.name.startsWith("nuvem"));
    }
    desenho = [];
}

function redimensionar() { engine?.resize(); }

/** Ponto do mapa no centro da tela (x, y do mapa 2D), para o 2D abrir no mesmo lugar. */
export function centroDaVisao() { return camera ? [camera.target.x, -camera.target.z] : null; }

/** Olha para um ponto vindo do mapa 2D, com o norte para cima. */
export function olharPara(x, y) {
    if (!camera) return;
    camera.target = new BABYLON.Vector3(x, 0, -y);
    camera.alpha = -Math.PI / 2;
    agitar();
}

/** Escondido atrás do 2D, o 3D para de desenhar (a placa de vídeo fica livre). */
export function pausar(sim) {
    if (!engine) return;
    engine.stopRenderLoop();
    ultimaChamada = 0; segundosLentos = 0;
    if (sim) return;
    engine.resize();
    engine.runRenderLoop(quadro);
    agitar();
}

export function parar() {
    geracao++;
    nivelQualidade = 0; segundosLentos = 0; ultimaChamada = 0;
    removeEventListener("resize", redimensionar);
    mostrarMedidor(false);
    engine?.dispose();
    engine = scene = moldes = mapaAtual = marcasAlcance = anelSelecao = null; desenho = [];
    unidades.clear();
    for (const k of Object.keys(personagens)) delete personagens[k];
}
