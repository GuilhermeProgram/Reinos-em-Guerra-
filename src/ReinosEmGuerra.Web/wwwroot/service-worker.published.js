// Caution! Be sure you understand the caveats before publishing an application with
// offline support. See https://aka.ms/blazor-offline-considerations

self.importScripts('./service-worker-assets.js');
// Versão nova assume na hora (sem esperar o jogador fechar todas as abas do jogo)
self.addEventListener('install', event => event.waitUntil(onInstall(event).then(() => self.skipWaiting())));
self.addEventListener('activate', event => event.waitUntil(onActivate(event).then(() => self.clients.claim())));
self.addEventListener('fetch', event => event.respondWith(onFetch(event)));

const cacheNamePrefix = 'offline-cache-';
const cacheName = `${cacheNamePrefix}${self.assetsManifest.version}`;
const offlineAssetsInclude = [ /\.dll$/, /\.pdb$/, /\.wasm/, /\.html/, /\.js$/, /\.json$/, /\.css$/, /\.woff$/, /\.png$/, /\.jpe?g$/, /\.gif$/, /\.ico$/, /\.blat$/, /\.dat$/, /\.webmanifest$/ ];
// Motor 3D, modelos e céu são grandes: ficam no cache normal do navegador, não no pacote offline.
const offlineAssetsExclude = [ /^service-worker\.js$/, /^lib\/babylon\//, /^modelos\//, /^ceu\// ];

// Replace with your base path if you are hosting on a subfolder. Ensure there is a trailing '/'.
const base = "/";
const baseUrl = new URL(base, self.origin);
const manifestUrlList = self.assetsManifest.assets.map(asset => new URL(asset.url, baseUrl).href);

async function onInstall(event) {
    console.info('Service worker: Install');

    // Fetch and cache all matching items from the assets manifest
    const assetsRequests = self.assetsManifest.assets
        .filter(asset => offlineAssetsInclude.some(pattern => pattern.test(asset.url)))
        .filter(asset => !offlineAssetsExclude.some(pattern => pattern.test(asset.url)))
        .map(asset => new Request(asset.url, { integrity: asset.hash, cache: 'no-cache' }));
    await caches.open(cacheName).then(cache => cache.addAll(assetsRequests));
}

async function onActivate(event) {
    console.info('Service worker: Activate');

    // Delete unused caches
    const cacheKeys = await caches.keys();
    await Promise.all(cacheKeys
        .filter(key => key.startsWith(cacheNamePrefix) && key !== cacheName)
        .map(key => caches.delete(key)));
}

// Rede primeiro: com internet, o jogo sempre abre na versão mais nova (antes o cache respondia na hora com a
// versão antiga e só depois o aplicativo recarregava, o que aparecia como "piscada" no menu).
// O cache fica só como reserva: sem internet, ou se a rede demorar mais que o limite, usa o que foi guardado.
const limiteDaRedeMs = 4000;

async function onFetch(event) {
    if (event.request.method !== 'GET') return fetch(event.request);

    // Pedidos de página (navegação) são atendidos com index.html, a não ser que sejam um arquivo do pacote.
    const shouldServeIndexHtml = event.request.mode === 'navigate'
        && !manifestUrlList.some(url => url === event.request.url);
    const request = shouldServeIndexHtml ? 'index.html' : event.request;

    const cache = await caches.open(cacheName);
    const guardado = await cache.match(request);
    // O que não está no pacote offline (imagens, modelos 3D, motor 3D...) sempre pergunta ao servidor se mudou
    // (cache:'no-cache' = revalida; se não mudou, o servidor responde 304 e o arquivo local é reaproveitado).
    // Antes seguia o cache normal do navegador, que no GitHub Pages guarda 10 minutos: imagens e texturas antigas
    // apareciam junto com a versão nova do jogo.
    if (!guardado) {
        const mesmaOrigem = new URL(event.request.url).origin === self.location.origin;
        return mesmaOrigem && !event.request.headers.has('range')
            ? fetch(event.request, { cache: 'no-cache' })
            : fetch(event.request);
    }

    try {
        const resposta = await Promise.race([
            fetch(event.request, { cache: 'no-cache' }),
            new Promise((_, falhou) => setTimeout(() => falhou(new Error('rede lenta')), limiteDaRedeMs)),
        ]);
        if (resposta.ok) {
            cache.put(request, resposta.clone()); // a próxima visita sem internet já abre esta versão
            return resposta;
        }
    } catch { /* sem rede: usa o cache */ }
    return guardado;
}
