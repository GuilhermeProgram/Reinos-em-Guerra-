// Mundo 3D do Reinos em Guerra, desenhado com Babylon.js (motor 3D da Microsoft).
// Dois modos usando a mesma cena:
//  - "menu": câmera de cinema girando devagar em volta das ruínas, atrás do menu
//  - "jogo": personagem em terceira pessoa, com teclado ou joystick na tela

// (o glTF é espelhado no eixo X ao entrar no Babylon, por isso as coordenadas são positivas)
const RUINAS = { x: 50, y: 6, z: 25 };
const INICIO = { x: 20, z: 28 };
const VEL_ANDAR = 2.2, VEL_CORRER = 5.5, GRAVIDADE = -22, PULO = 7.5;

let engine, scene, canvas, dotnet;
let camMenu, camJogo, terreno, sol, sombras, pipeline;
let heroi, raiz, animCorrer, animPular, animParado;
let geracao = 0;
let modo = "menu", carregado = false, celular = false, luzesTocha = [];
let anguloMenu = 0, velY = 0, noChao = true, pulando = false;
const teclas = new Set();
let joy = { x: 0, y: 0 };

function base() { return document.baseURI.replace(/[^/]*$/, ""); }

function configurarDecodificadores() {
    const b = base() + "lib/babylon/";
    BABYLON.KhronosTextureContainer2.URLConfig = {
        jsDecoderModule: b + "babylon.ktx2Decoder.js",
        jsMSCTranscoder: b + "ktx2Transcoders/1/msc_basis_transcoder.js",
        wasmMSCTranscoder: b + "ktx2Transcoders/1/msc_basis_transcoder.wasm",
        wasmUASTCToASTC: b + "ktx2Transcoders/1/uastc_astc.wasm",
        wasmUASTCToBC7: b + "ktx2Transcoders/1/uastc_bc7.wasm",
        wasmUASTCToRGBA_UNORM: b + "ktx2Transcoders/1/uastc_rgba8_unorm_v2.wasm",
        wasmUASTCToRGBA_SRGB: b + "ktx2Transcoders/1/uastc_rgba8_srgb_v2.wasm",
        wasmUASTCToR8_UNORM: b + "ktx2Transcoders/1/uastc_r8_unorm.wasm",
        wasmUASTCToRG8_UNORM: b + "ktx2Transcoders/1/uastc_rg8_unorm.wasm",
        wasmZSTDDecoder: b + "zstddec.wasm",
    };
    BABYLON.MeshoptCompression.Configuration = { decoder: { url: b + "meshopt_decoder.js" } };
}

function carregarScript(src) {
    return new Promise((ok, falha) => {
        const s = document.createElement("script");
        s.src = src; s.onload = ok; s.onerror = () => falha(new Error("não carregou " + src));
        document.head.appendChild(s);
    });
}

// O Babylon.js só é baixado quando o cenário 3D é usado (não pesa para quem desligou).
// O menu 3D e o mapa podem pedir o motor ao mesmo tempo: uma promessa única evita baixar duas vezes.
function carregarMotor() {
    globalThis.__motorBabylon ??= (async () => {
        if (!globalThis.BABYLON) await carregarScript(base() + "lib/babylon/babylon.js");
        if (!BABYLON.SceneLoader.IsPluginForExtensionAvailable(".glb"))
            await carregarScript(base() + "lib/babylon/babylonjs.loaders.min.js");
    })();
    return globalThis.__motorBabylon;
}

export async function iniciar(canvasId, dotnetRef) {
    canvas = document.getElementById(canvasId);
    dotnet = dotnetRef;
    const minhaVez = ++geracao;
    try { await carregarMotor(); } catch (e) { console.error(e); avisar("erro"); return false; }
    if (minhaVez !== geracao) return false; // desligaram o cenário enquanto o motor baixava
    if (!BABYLON.Engine.isSupported()) { avisar("semSuporte"); return false; }
    configurarDecodificadores();

    engine = new BABYLON.Engine(canvas, true, { stencil: true, antialias: true }, true);
    celular = matchMedia("(pointer: coarse)").matches;
    // celular: desenha em resolução menor (a tela é pequena, quase não se nota) e sobra fôlego para o resto
    engine.setHardwareScalingLevel(celular ? Math.max(1, devicePixelRatio / 1.1) : 1 / Math.min(devicePixelRatio, 1.25));

    scene = new BABYLON.Scene(engine);
    globalThis.__cenaReinos = scene; // ajuda a depurar pelo console do navegador
    scene.clearColor = new BABYLON.Color4(0.05, 0.04, 0.04, 1);
    scene.skipPointerMovePicking = true;

    // Céu de fim de tarde (HDR real) que também ilumina a cena
    const ceu = new BABYLON.HDRCubeTexture(base() + "ceu/entardecer.hdr", scene, 512, false, true, false, true);
    scene.environmentTexture = ceu;
    scene.environmentIntensity = 0.9;
    const caixaCeu = scene.createDefaultSkybox(ceu, true, 1500, 0.0, false);
    caixaCeu.infiniteDistance = true;
    caixaCeu.applyFog = false; // o céu não some na névoa

    // Sol baixo e alaranjado
    sol = new BABYLON.DirectionalLight("sol", new BABYLON.Vector3(0.65, -0.45, -0.6), scene);
    sol.position = new BABYLON.Vector3(-90, 60, 70);
    sol.intensity = 3.2;
    sol.diffuse = new BABYLON.Color3(1.0, 0.78, 0.55);
    sombras = new BABYLON.ShadowGenerator(celular ? 512 : 2048, sol);
    sombras.usePercentageCloserFiltering = true;
    sombras.filteringQuality = BABYLON.ShadowGenerator.QUALITY_MEDIUM;
    sombras.bias = 0.002;
    sol.shadowMinZ = 1; sol.shadowMaxZ = 220;

    // Névoa de floresta
    scene.fogMode = BABYLON.Scene.FOGMODE_EXP2;
    scene.fogDensity = 0.011;
    scene.fogColor = new BABYLON.Color3(0.62, 0.52, 0.46);
    scene.collisionsEnabled = true; // a câmera não atravessa as ruínas

    criarCameras();
    criarPosProcessamento();
    criarBrasas();
    criarTochas();

    engine.runRenderLoop(quadro);
    addEventListener("resize", redimensionar);
    addEventListener("keydown", teclaDesce);
    addEventListener("keyup", teclaSobe);
    addEventListener("blur", () => teclas.clear());

    try {
        await carregarFloresta();
        await carregarHeroi();
        // as tochas só iluminam o que está perto delas (ruínas, chão e herói)
        const perto = scene.meshes.filter(m => m === terreno || m.checkCollisions || heroi.includes(m));
        for (const luz of luzesTocha) luz.includedOnlyMeshes = perto;
        otimizarAutomaticamente();
        carregado = true;
        avisar("carregado");
    } catch (e) {
        console.error(e);
        avisar("erro");
        return false;
    }
    return true;
}

// Se o aparelho não segurar 30 quadros por segundo, o Babylon vai tirando efeitos aos poucos
// (brilho, sombras, partículas, resolução) até ficar fluido.
function otimizarAutomaticamente() {
    const opcoes = new BABYLON.SceneOptimizerOptions(30, 2000);
    opcoes.addOptimization(new BABYLON.PostProcessesOptimization(0));
    opcoes.addOptimization(new BABYLON.ParticlesOptimization(1));
    opcoes.addOptimization(new BABYLON.ShadowsOptimization(2));
    opcoes.addOptimization(new BABYLON.HardwareScalingOptimization(3, celular ? 3 : 2, 0.25));
    BABYLON.SceneOptimizer.OptimizeAsync(scene, opcoes);
}

function quadro() { atualizar(); scene.render(); }

let pausado = false;
/** Para de desenhar (ex.: enquanto o mapa de estratégia está aberto) sem perder nada carregado. */
export function pausar(sim) {
    if (!engine || sim === pausado) return;
    pausado = sim;
    if (sim) engine.stopRenderLoop(quadro); else engine.runRenderLoop(quadro);
}

function avisar(evento, valor) {
    if (dotnet) dotnet.invokeMethodAsync("EventoMundo", evento, valor ?? 0);
}

async function carregarFloresta() {
    const r = await BABYLON.SceneLoader.ImportMeshAsync("", base() + "modelos/", celular ? "floresta-celular.glb" : "floresta-pc.glb", scene,
        ev => { if (ev.lengthComputable) avisar("progresso", Math.round(ev.loaded / ev.total * 90)); });
    for (const m of r.meshes) {
        if (!m.getTotalVertices || m.getTotalVertices() === 0) continue;
        const nomeMat = m.material?.name || "";
        if (nomeMat.startsWith("terrain")) {
            terreno = m;
            m.receiveShadows = true;
        } else if (nomeMat.startsWith("montaigle")) {
            m.receiveShadows = true;
            sombras.addShadowCaster(m, false);
            m.checkCollisions = true;
        } else if (/pine|fir|tree|dead/.test(nomeMat)) {
            m.receiveShadows = false;
        } else {
            m.receiveShadows = true;
        }
        m.isPickable = m === terreno;
        // árvores e plantas com transparência: recorte em vez de mistura (mais leve)
        if (m.material && m.material.transparencyMode === BABYLON.PBRMaterial.PBRMATERIAL_ALPHABLEND)
            m.material.transparencyMode = BABYLON.PBRMaterial.PBRMATERIAL_ALPHATEST;
        // agulhas dos pinheiros são finas: com corte padrão (0,5) somem de longe
        if (/twig|cover/.test(nomeMat) && m.material) m.material.alphaCutOff = 0.18;
    }
    // celular: desenha só metade das cópias repetidas (plantas e pedrinhas) para ficar leve
    if (celular)
        for (const m of r.meshes) if (m.thinInstanceCount > 4) m.thinInstanceCount = Math.ceil(m.thinInstanceCount / 2);
    for (const m of r.meshes) m.freezeWorldMatrix?.();
}

async function carregarHeroi() {
    const r = await BABYLON.SceneLoader.ImportMeshAsync("", base() + "modelos/elfo/", "Elf.gltf", scene);
    raiz = new BABYLON.TransformNode("heroi", scene);
    const topo = r.meshes[0];
    topo.parent = raiz;
    heroi = r.meshes.filter(m => m.getTotalVertices && m.getTotalVertices() > 0);

    // mede e ajusta para 1,8 m de altura
    const { min, max } = topo.getHierarchyBoundingVectors(true);
    const escala = 1.8 / Math.max(0.01, max.y - min.y);
    topo.scaling.scaleInPlace(escala);
    topo.position.y -= min.y * escala;

    // material de couro e metal escuro, para não parecer boneco de plástico
    const mat = new BABYLON.PBRMaterial("armadura", scene);
    mat.albedoColor = new BABYLON.Color3(0.16, 0.14, 0.12);
    mat.metallic = 0.35;
    mat.roughness = 0.62;
    mat.environmentIntensity = 0.6;
    for (const m of heroi) { m.material = mat; sombras.addShadowCaster(m, true); m.receiveShadows = true; }

    // animações (ficam num arquivo separado): reaproveita pelo nome dos ossos
    const anims = await BABYLON.SceneLoader.LoadAssetContainerAsync(base() + "modelos/elfo/", "Elf_animacoes.gltf", scene);
    const porNome = new Map();
    for (const n of topo.getChildTransformNodes(false)) porNome.set(n.name, n);
    for (const g of anims.animationGroups) {
        const copia = g.clone(g.name, alvo => porNome.get(alvo.name) || null);
        copia.stop();
        if (g.name === "Run") animCorrer = copia;
        if (g.name === "Jump") animPular = copia;
        if (g.name === "StepOver") animParado = copia;
    }
    anims.dispose();
    for (const g of scene.animationGroups) if (![animCorrer, animPular, animParado].includes(g)) g.stop();

    raiz.position = new BABYLON.Vector3(INICIO.x, alturaChao(INICIO.x, INICIO.z) ?? 2, INICIO.z);
    raiz.rotation.y = Math.PI / 2; // olhando para as ruínas
    pose("parado");
}

function alturaChao(x, z) {
    if (!terreno) return null;
    const raio = new BABYLON.Ray(new BABYLON.Vector3(x, 60, z), new BABYLON.Vector3(0, -1, 0), 120);
    const hit = scene.pickWithRay(raio, m => m === terreno);
    return hit?.hit ? hit.pickedPoint.y : null;
}

let poseAtual = "";
function pose(p, velocidade = 1) {
    if (!animCorrer) return;
    if (p === "correr") animCorrer.speedRatio = velocidade;
    if (p === poseAtual) return;
    poseAtual = p;
    animCorrer.stop(); animParado?.stop(); animPular?.stop();
    if (p === "correr") animCorrer.start(true, velocidade);
    else if (p === "pular" && animPular) animPular.start(false, 1.2);
    else { animCorrer.start(true, 0.0001); animCorrer.goToFrame(animCorrer.from + 2); animCorrer.pause(); }
}

function criarCameras() {
    camMenu = new BABYLON.ArcRotateCamera("camMenu", 0, 1.25, 34, new BABYLON.Vector3(RUINAS.x, RUINAS.y, RUINAS.z), scene);
    camMenu.minZ = 0.3; camMenu.maxZ = 1600; camMenu.fov = 0.75;
    scene.activeCamera = camMenu;

    camJogo = new BABYLON.ArcRotateCamera("camJogo", -Math.PI / 2, 1.28, 5.5, BABYLON.Vector3.Zero(), scene);
    camJogo.minZ = 0.1; camJogo.maxZ = 1600; camJogo.fov = 0.9;
    camJogo.lowerRadiusLimit = 2.5; camJogo.upperRadiusLimit = 9;
    camJogo.lowerBetaLimit = 0.5; camJogo.upperBetaLimit = 1.55;
    camJogo.angularSensibilityX = 1400; camJogo.angularSensibilityY = 1400;
    camJogo.panningSensibility = 0;
    camJogo.wheelDeltaPercentage = 0.01;
    camJogo.inputs.removeByType("ArcRotateCameraKeyboardMoveInput");
    camJogo.checkCollisions = true;
    camJogo.collisionRadius = new BABYLON.Vector3(0.4, 0.4, 0.4);
}

function criarPosProcessamento() {
    pipeline = new BABYLON.DefaultRenderingPipeline("cinema", true, scene, [camMenu, camJogo]);
    pipeline.fxaaEnabled = true;
    pipeline.bloomEnabled = !celular; // brilho é caro no celular
    pipeline.bloomThreshold = 0.85;
    pipeline.bloomWeight = 0.35;
    pipeline.bloomKernel = 48;
    pipeline.imageProcessingEnabled = true;
    const ip = pipeline.imageProcessing;
    ip.toneMappingEnabled = true;
    ip.toneMappingType = BABYLON.ImageProcessingConfiguration.TONEMAPPING_ACES;
    ip.exposure = 1.05;
    ip.contrast = 1.25;
    ip.vignetteEnabled = true;
    ip.vignetteWeight = 2.2;
    ip.vignetteColor = new BABYLON.Color4(0, 0, 0, 0);
    pipeline.grainEnabled = !celular;
    pipeline.samples = 1;
    pipeline.grain.intensity = 6;
    pipeline.grain.animated = true;
}

function texturaBrilho(nome, r, g, b) {
    const t = new BABYLON.DynamicTexture(nome, 64, scene, false);
    const c = t.getContext();
    const gr = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, `rgba(255,255,255,1)`);
    gr.addColorStop(0.25, `rgba(${r},${g},${b},0.9)`);
    gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
    c.fillStyle = gr; c.fillRect(0, 0, 64, 64);
    t.update(); t.hasAlpha = true;
    return t;
}

function criarBrasas() {
    const ps = new BABYLON.ParticleSystem("brasas", 900, scene);
    ps.particleTexture = texturaBrilho("brasa", 255, 140, 50);
    ps.emitter = new BABYLON.Vector3(RUINAS.x + 8, 0.5, RUINAS.z + 2);
    ps.createBoxEmitter(new BABYLON.Vector3(-0.3, 1, -0.3), new BABYLON.Vector3(0.3, 1, 0.3),
        new BABYLON.Vector3(-22, 0, -16), new BABYLON.Vector3(22, 2, 16));
    ps.color1 = new BABYLON.Color4(1, 0.55, 0.15, 1);
    ps.color2 = new BABYLON.Color4(1, 0.3, 0.05, 1);
    ps.colorDead = new BABYLON.Color4(0.3, 0.05, 0, 0);
    ps.minSize = 0.04; ps.maxSize = 0.12;
    ps.minLifeTime = 3; ps.maxLifeTime = 7;
    ps.emitRate = 90;
    ps.minEmitPower = 0.6; ps.maxEmitPower = 1.6;
    ps.gravity = new BABYLON.Vector3(0.25, 0.35, 0);
    ps.blendMode = BABYLON.ParticleSystem.BLENDMODE_ADD;
    ps.noiseTexture = new BABYLON.NoiseProceduralTexture("ruido", 128, scene);
    ps.noiseStrength = new BABYLON.Vector3(0.8, 0.3, 0.8);
    ps.start();
}

function criarTochas() {
    const posicoes = [[RUINAS.x + 9, RUINAS.z + 3], [RUINAS.x + 6, RUINAS.z - 6]];
    const textura = texturaBrilho("fogo", 255, 120, 30);
    for (const [x, z] of posicoes) {
        const y = 1.2;
        // Luz de verdade só no computador: no celular cada luz extra deixa TODOS os materiais mais caros
        if (!celular) {
            const luz = new BABYLON.PointLight("tocha", new BABYLON.Vector3(x, y + 0.6, z), scene);
            luz.diffuse = new BABYLON.Color3(1, 0.55, 0.2);
            luz.intensity = 25; luz.range = 14;
            luzesTocha.push(luz);
            scene.onBeforeRenderObservable.add(() => { luz.intensity = 22 + Math.random() * 8; });
        }
        const fogo = new BABYLON.ParticleSystem("fogo", 300, scene);
        fogo.particleTexture = textura;
        fogo.emitter = new BABYLON.Vector3(x, y, z);
        fogo.minEmitBox = new BABYLON.Vector3(-0.15, 0, -0.15); fogo.maxEmitBox = new BABYLON.Vector3(0.15, 0, 0.15);
        fogo.color1 = new BABYLON.Color4(1, 0.6, 0.2, 1); fogo.color2 = new BABYLON.Color4(1, 0.35, 0.05, 1);
        fogo.colorDead = new BABYLON.Color4(0.2, 0.05, 0, 0);
        fogo.minSize = 0.25; fogo.maxSize = 0.6; fogo.minLifeTime = 0.3; fogo.maxLifeTime = 0.8;
        fogo.emitRate = 120; fogo.minEmitPower = 1; fogo.maxEmitPower = 2;
        fogo.direction1 = new BABYLON.Vector3(-0.2, 1, -0.2); fogo.direction2 = new BABYLON.Vector3(0.2, 1, 0.2);
        fogo.blendMode = BABYLON.ParticleSystem.BLENDMODE_ADD;
        fogo.start();
    }
}

// ---------------- Modos ----------------

export function definirModo(novo) {
    modo = novo;
    if (!scene) return;
    if (modo === "jogo") {
        if (raiz) {
            // começa atrás do herói
            camJogo.target = raiz.position.add(new BABYLON.Vector3(0, 1.55, 0));
            camJogo.alpha = -raiz.rotation.y - Math.PI / 2;
            camJogo.beta = 1.3; camJogo.radius = innerHeight > innerWidth ? 7.5 : 5.5; // em pé no celular, afasta um pouco
        }
        scene.activeCamera = camJogo;
        camJogo.attachControl(canvas, true);
        canvas.focus();
        pipeline.depthOfFieldEnabled = false;
    } else {
        camJogo.detachControl();
        scene.activeCamera = camMenu;
        teclas.clear(); joy = { x: 0, y: 0 };
    }
}

export function definirJoystick(x, y) { joy = { x, y }; }
export function pular() { if (noChao && carregado) { velY = PULO; noChao = false; pulando = true; pose("pular"); } }

function teclaDesce(e) {
    if (modo !== "jogo") return;
    teclas.add(e.code);
    if (e.code === "Space") { e.preventDefault(); pular(); }
}
function teclaSobe(e) { teclas.delete(e.code); }

function atualizar() {
    const dt = Math.min(engine.getDeltaTime() / 1000, 0.05);
    if (modo === "menu" || !carregado) {
        anguloMenu += dt * 0.035;
        camMenu.alpha = anguloMenu;
        camMenu.beta = 1.22 + Math.sin(anguloMenu * 1.7) * 0.05;
        camMenu.radius = 32 + Math.sin(anguloMenu * 0.9) * 4;
        return;
    }

    // direção pedida (teclado ou joystick)
    let ix = joy.x, iy = joy.y;
    if (teclas.has("KeyW") || teclas.has("ArrowUp")) iy += 1;
    if (teclas.has("KeyS") || teclas.has("ArrowDown")) iy -= 1;
    if (teclas.has("KeyA") || teclas.has("ArrowLeft")) ix -= 1;
    if (teclas.has("KeyD") || teclas.has("ArrowRight")) ix += 1;
    const forca = Math.min(1, Math.hypot(ix, iy));
    const correr = teclas.has("ShiftLeft") || teclas.has("ShiftRight") || forca > 0.85;

    if (forca > 0.05) {
        // anda em relação para onde a câmera olha
        const frente = camJogo.getTarget().subtract(camJogo.position); frente.y = 0; frente.normalize();
        const direita = BABYLON.Vector3.Cross(BABYLON.Axis.Y, frente).normalize();
        const mov = frente.scale(iy).add(direita.scale(ix)).normalize();
        const vel = (correr ? VEL_CORRER : VEL_ANDAR) * forca;
        const antes = raiz.position.clone();
        raiz.position.addInPlace(mov.scale(vel * dt));
        // limites do mapa e colisão simples com as ruínas
        raiz.position.x = BABYLON.Scalar.Clamp(raiz.position.x, -6, 72);
        raiz.position.z = BABYLON.Scalar.Clamp(raiz.position.z, 2, 83);
        if (bateuNasRuinas()) raiz.position.copyFrom(antes);
        const alvo = Math.atan2(mov.x, mov.z);
        raiz.rotation.y = BABYLON.Scalar.LerpAngle(raiz.rotation.y, alvo, Math.min(1, dt * 12));
        if (!pulando) pose("correr", correr ? 1.15 : 0.7);
    } else if (!pulando) {
        pose("parado");
    }

    // gravidade e chão
    const chao = alturaChao(raiz.position.x, raiz.position.z) ?? raiz.position.y;
    velY += GRAVIDADE * dt;
    raiz.position.y += velY * dt;
    if (raiz.position.y <= chao) {
        raiz.position.y = chao; velY = 0;
        if (!noChao) { noChao = true; pulando = false; poseAtual = ""; }
    }

    const alvoCam = raiz.position.add(new BABYLON.Vector3(0, 1.55, 0));
    camJogo.target = BABYLON.Vector3.Lerp(camJogo.target, alvoCam, Math.min(1, dt * 10));
}

let ruinas = null;
function bateuNasRuinas() {
    ruinas ??= scene.meshes.filter(m => m.checkCollisions);
    const p = raiz.position.add(new BABYLON.Vector3(0, 1, 0));
    for (const m of ruinas) {
        const bb = m.getBoundingInfo().boundingBox;
        if (!bb.intersectsPoint(p)) continue;
        // confirma com um raio curto para não travar em volta da caixa inteira
        const r = new BABYLON.Ray(p.add(new BABYLON.Vector3(0, 0, 0)), raiz.forward, 0.6);
        if (m.intersects(r, true)?.hit) return true;
    }
    return false;
}

function redimensionar() { engine?.resize(); }

export function parar() {
    geracao++;
    removeEventListener("resize", redimensionar);
    removeEventListener("keydown", teclaDesce);
    removeEventListener("keyup", teclaSobe);
    desligarControlesDeToque();
    engine?.dispose();
    engine = scene = terreno = ruinas = null; carregado = false; modo = "menu"; poseAtual = "";
}

// ---------------- Joystick na tela (celular) ----------------
// Fica no JavaScript para responder a cada movimento do dedo sem ida e volta ao C#.
let joyLimpar = null;
export function ligarControlesDeToque(idJoystick, idPulo) {
    desligarControlesDeToque();
    const area = document.getElementById(idJoystick);
    const botaoPulo = document.getElementById(idPulo);
    if (!area) return;
    const pino = area.querySelector(".pino");
    let dedo = null;
    const mover = e => {
        if (e.pointerId !== dedo) return;
        const r = area.getBoundingClientRect();
        const raio = r.width / 2;
        let dx = (e.clientX - (r.left + raio)) / raio, dy = (e.clientY - (r.top + raio)) / raio;
        const d = Math.hypot(dx, dy);
        if (d > 1) { dx /= d; dy /= d; }
        joy = { x: dx, y: -dy };
        if (pino) pino.style.transform = `translate(${dx * raio * 0.55}px, ${dy * raio * 0.55}px)`;
    };
    const soltar = e => {
        if (e.pointerId !== dedo) return;
        dedo = null; joy = { x: 0, y: 0 };
        if (pino) pino.style.transform = "";
    };
    const tocar = e => { dedo = e.pointerId; area.setPointerCapture(dedo); mover(e); e.preventDefault(); };
    const pularToque = e => { e.preventDefault(); pular(); };
    area.addEventListener("pointerdown", tocar);
    area.addEventListener("pointermove", mover);
    area.addEventListener("pointerup", soltar);
    area.addEventListener("pointercancel", soltar);
    botaoPulo?.addEventListener("pointerdown", pularToque);
    joyLimpar = () => {
        area.removeEventListener("pointerdown", tocar);
        area.removeEventListener("pointermove", mover);
        area.removeEventListener("pointerup", soltar);
        area.removeEventListener("pointercancel", soltar);
        botaoPulo?.removeEventListener("pointerdown", pularToque);
        joy = { x: 0, y: 0 };
    };
}
export function desligarControlesDeToque() { joyLimpar?.(); joyLimpar = null; }
