// Mapa de estratégia em hexágonos 3D (Babylon.js).
// O C# gera o mapa (terreno, reinos, fronteiras) e manda para cá só para desenhar.
// Peças 3D: KayKit Medieval Hexagon Pack (CC0), juntas em modelos/pecas-mapa.glb.

const RAIO = 1.1547;               // raio do hexágono das peças (ponta para cima)
const LARG = 2, PASSO_Z = 1.732;   // distância entre centros: 2 na horizontal, 1,732 entre linhas

let engine, scene, canvas, dotnet, camera, moldes, desenho = [], destaque, mapaAtual;
let celular = false, observadores = [], geracao = 0, modo = "fundo";
let moldeCavaleiro, escalaCavaleiro = 1;
const unidades = new Map();   // id -> { raiz, anims, q, r }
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
    sombras.filteringQuality = BABYLON.ShadowGenerator.QUALITY_LOW; // menos amostras por pixel
    sombras.bias = 0.004;
    // O cenário não se mexe: a sombra é calculada uma vez por desenho do mapa, não a cada quadro.
    // (era o que mais pesava: todas as árvores eram desenhadas duas vezes por quadro)
    sombras.getShadowMap().refreshRate = BABYLON.RenderTargetTexture.REFRESHRATE_RENDER_ONCE;
    scene.metadata = { sombras };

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
        await carregarCavaleiro();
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
// baixa a resolução e depois desliga as sombras. Só desce, nunca sobe (evita ficar piscando).
let somaIntervalo = 0, chamadas = 0, ultimaChamada = 0, nivelQualidade = 0, segundosLentos = 0;
function ajustarQualidade(msPorQuadro) {
    if (nivelQualidade >= 2 || !engine) return;
    segundosLentos = msPorQuadro > 22 ? segundosLentos + 1 : 0;
    if (segundosLentos < 2) return;
    segundosLentos = 0;
    nivelQualidade++;
    if (nivelQualidade === 1) engine.setHardwareScalingLevel(engine.getHardwareScalingLevel() * 1.5);
    if (nivelQualidade === 2) {
        const sombras = scene?.metadata?.sombras;
        if (sombras) sombras.getShadowMap().renderList.length = 0;
        scene.shadowsEnabled = false;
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

/**
 * A capital muda de cara a cada nível: tendas (aldeia), casas e poço (vila),
 * igreja, mercado e torre (cidade) e, por fim, o castelo. Em obra, aparece um andaime.
 * Cada item: [peça, deslocamento x, deslocamento z, tamanho, giro].
 */
function desenharCapital(reino, p) {
    const cor = reino.id === 0 ? "red" : "blue";
    const nivel = reino.nivel ?? 4;
    const pecas = {
        1: [["tent", -0.5, 0.25, 1.35, 0], ["tent", 0.5, 0.3, 1.3, 2], ["tent", 0.02, -0.52, 1.4, 4]],
        2: [[`building_home_A_${cor}`, -0.45, 0.32, 0.85, 0], [`building_home_B_${cor}`, 0.48, 0.28, 0.85, 2], [`building_well_${cor}`, 0, -0.45, 0.9, 0]],
        3: [[`building_church_${cor}`, -0.45, -0.32, 0.72, 3], [cor === "red" ? "building_market_red" : `building_home_B_${cor}`, 0.48, -0.28, 0.72, 3],
            [`building_home_A_${cor}`, -0.42, 0.45, 0.7, 0], [`building_tower_A_${cor}`, 0.45, 0.45, 0.68, 0]],
        4: [[`building_castle_${cor}`, 0, 0, 1, 3]],
    }[nivel];
    for (const [nome, dx, dz, k, giro] of pecas) colocar(nome, new BABYLON.Vector3(p.x + dx, p.y, p.z + dz), giro, k);
    if (reino.obra) colocar("building_scaffolding", new BABYLON.Vector3(p.x, p.y, p.z + 0.02), 0, 0.6);
}

// sorteio estável por célula, para o mapa não "piscar" quando redesenha
function sorteio(q, r, n) { const h = Math.abs(Math.sin(q * 127.1 + r * 311.7) * 43758.5453); return Math.floor((h - Math.floor(h)) * n); }

function desenhar(mapa) {
    limpar();
    mapaAtual = mapa;
    const sombras = scene.metadata.sombras;
    const porPos = new Map(mapa.celulas.map(c => [c.q + "," + c.r, c]));
    const capitais = new Map(mapa.reinos.map(r => [r.capitalQ + "," + r.capitalR, r]));

    // em volta da capital, nas células de campo do reino: só plantações numa aldeia, casas numa vila,
    // e moinho, mercado e torre quando vira cidade
    const casas = new Map();
    for (const reino of mapa.reinos) {
        const cor = reino.id === 0 ? "red" : "blue";
        const nivel = reino.nivel ?? 4;
        const opcoes = nivel === 1 ? ["building_grain"]
            : nivel === 2 ? ["building_grain", `building_home_A_${cor}`]
            : [`building_home_A_${cor}`, `building_home_B_${cor}`, `building_windmill_${cor}`, "building_grain",
                `building_home_A_${cor}`, cor === "red" ? "building_market_red" : `building_tower_A_${cor}`];
        const vagas = [1, 2, 4, 6][nivel - 1];
        const vizinhos = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
        let i = 0;
        for (const [dq, dr] of vizinhos) {
            if (i >= vagas) break;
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
        if (capital) { desenharCapital(capital, p); continue; }
        if (casas.has(chave)) { colocar(casas.get(chave), p, giro); continue; }
        switch (c.terreno) {
            case "Floresta": colocar(["trees_A_large", "trees_B_large", "trees_A_medium", "trees_B_medium"][sorteio(c.q, c.r, 4)], p, giro); break;
            case "Colina": colocar(sorteio(c.r, c.q, 2) ? "hills_A" : "hills_B_trees", p, giro); break;
            case "Montanha": colocar(["mountain_A", "mountain_C", "mountain_B_grass_trees"][sorteio(c.q, c.r, 3)], p, giro); break;
        }
    }
    sombras.getShadowMap().resetRefreshCounter(); // recalcula a sombra uma vez para o mapa novo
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
    sincronizarUnidades(mapa.unidades ?? [], porPos);

    mapa.limites = { minX, maxX, minZ, maxZ };
    if (mapa.centralizar) {
        camera.target = centro(mapa.reinos[0].capitalQ, mapa.reinos[0].capitalR);
        camera.radius = innerHeight > innerWidth ? 30 : 22;
        camera.alpha = -Math.PI / 2; // norte para cima, igual ao mapa 2D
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

// ---------------- Tropas ----------------

async function carregarCavaleiro() {
    moldeCavaleiro = await BABYLON.SceneLoader.LoadAssetContainerAsync(base() + "modelos/", "cavaleiro.glb", scene);
    // mede o modelo para ele ficar do tamanho certo em cima do hexágono (menor que o castelo)
    const tmp = moldeCavaleiro.instantiateModelsToScene(n => "medida_" + n, false);
    const { min, max } = tmp.rootNodes[0].getHierarchyBoundingVectors(true);
    escalaCavaleiro = 1.3 / Math.max(0.01, max.y - min.y);
    tmp.dispose();
}

/** Altura do chão de cada terreno (colina é mais alta que campo). */
function alturaDo(terreno) { return terreno === "Colina" ? 0.32 : 0; }

function sincronizarUnidades(lista, porPos) {
    const ids = new Set(lista.map(u => u.id));
    for (const [id, u] of unidades) if (!ids.has(id)) { u.inst.dispose(); unidades.delete(id); }
    for (const dados of lista) {
        let u = unidades.get(dados.id);
        if (!u) u = criarUnidade(dados.id);
        if (u.andando) continue;
        const cel = porPos.get(dados.q + "," + dados.r);
        u.raiz.position = centro(dados.q, dados.r).add(new BABYLON.Vector3(0, alturaDo(cel?.terreno), 0));
        u.q = dados.q; u.r = dados.r;
    }
}

function criarUnidade(id) {
    const inst = moldeCavaleiro.instantiateModelsToScene(n => `tropa${id}_${n}`, false);
    const raiz = new BABYLON.TransformNode("tropa" + id, scene);
    for (const r of inst.rootNodes) { r.parent = raiz; r.scaling.scaleInPlace(escalaCavaleiro); }
    raiz.rotation.y = Math.PI;
    // sombra simples (um disco escuro): a sombra do sol só é calculada para o cenário parado
    const sombra = BABYLON.MeshBuilder.CreateDisc("sombra" + id, { radius: 0.32, tessellation: 20 }, scene);
    sombra.rotation.x = Math.PI / 2; sombra.position.y = 0.02; sombra.parent = raiz; sombra.isPickable = false;
    const mat = new BABYLON.StandardMaterial("sombra" + id, scene);
    mat.diffuseColor = BABYLON.Color3.Black(); mat.disableLighting = true; mat.alpha = 0.35;
    sombra.material = mat;
    for (const m of raiz.getChildMeshes()) m.isPickable = false;
    const anims = Object.fromEntries(inst.animationGroups.map(g => [g.name.replace(/^tropa\d+_/, ""), g]));
    const u = { id, inst, raiz, anims, andando: false };
    tocar(u, "Idle");
    unidades.set(id, u);
    return u;
}

function tocar(u, nome, repetir = true) {
    for (const g of Object.values(u.anims)) if (g.isPlaying && !g.name.endsWith(nome)) g.stop();
    const g = Object.values(u.anims).find(a => a.name.endsWith(nome));
    g?.start(repetir, 1, g.from, g.to);
    return g;
}

/** Anda passo a passo pelo caminho (lista de [q, r]); a promessa termina quando chega. */
export function animarMovimento(id, caminho, terrenos) {
    const u = unidades.get(id);
    if (!u || !caminho.length) return Promise.resolve();
    limparAlcance();
    u.andando = true;
    tocar(u, "Walking_A");
    const pontos = caminho.map(([q, r], i) => centro(q, r).add(new BABYLON.Vector3(0, alturaDo(terrenos?.[i]), 0)));
    return new Promise(ok => {
        let i = 0, t = 0, de = u.raiz.position.clone();
        const obs = scene.onBeforeRenderObservable.add(() => {
            const para = pontos[i];
            const dir = para.subtract(de);
            const alvoGiro = Math.atan2(dir.x, dir.z);
            u.raiz.rotation.y = BABYLON.Scalar.LerpAngle(u.raiz.rotation.y, alvoGiro, 0.25);
            t += engine.getDeltaTime() / 1000 / 0.45; // 0,45 s por hexágono
            u.raiz.position = BABYLON.Vector3.Lerp(de, para, Math.min(1, t));
            if (t < 1) return;
            i++; t = 0; de = para.clone();
            if (i < pontos.length) return;
            scene.onBeforeRenderObservable.remove(obs);
            u.andando = false;
            u.q = caminho.at(-1)[0]; u.r = caminho.at(-1)[1];
            tocar(u, "Idle");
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
    lista.forEach(([q, r], i) => marcasAlcance.thinInstanceAdd(
        BABYLON.Matrix.Translation(...centro(q, r).add(new BABYLON.Vector3(0, alturaDo(terrenos?.[i]) + 0.06, 0)).asArray()), false));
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
export function redesenhar(mapa) { if (scene) { desenhar(mapa); if (modo === "fundo") enquadrarFundo(); agitar(); } }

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
        if (moldes && moldes.get(m.name) === m) { m.thinInstanceCount = 0; m.setEnabled(false); m.thinInstanceSetBuffer("matrix", null); continue; }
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
    engine = scene = moldes = mapaAtual = moldeCavaleiro = marcasAlcance = anelSelecao = null; desenho = [];
    unidades.clear();
}
