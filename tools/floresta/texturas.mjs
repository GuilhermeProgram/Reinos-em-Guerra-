// Troca as texturas KTX2 (pesadas para baixar e para converter no celular) por WebP menores.
// Uso: node texturas.mjs entrada.glb saida.glb <pasta-com-png-decodificados> <tamanho-max> [tamanho-max-arvores]
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP, KHRTextureBasisu } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const [entrada, saida, pasta, max = '512', maxPlantas = max] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(entrada);
const porNome = new Map(JSON.parse((await import('fs')).readFileSync(`${pasta}/../lista.json`, 'utf8')).map(x => [x.nome, x.i]));
doc.createExtension(EXTTextureWebP).setRequired(true);
let antes = 0, depois = 0;
for (const [i, t] of doc.getRoot().listTextures().entries()) {
  antes += t.getImage().byteLength;
  const grande = /ruins|terrain|rock_moss/.test(t.getName());
  const lado = grande ? +max : +maxPlantas;
  const normal = /nor/.test(t.getName());
  const img = await sharp(`${pasta}/${porNome.get(t.getName())}.png`).resize(lado, lado, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: normal ? 88 : 80, alphaQuality: 90, effort: 5 }).toBuffer();
  t.setImage(new Uint8Array(img)).setMimeType('image/webp');
  depois += img.byteLength;
}
doc.getRoot().listExtensionsUsed().find(e => e.extensionName === 'KHR_texture_basisu')?.dispose();
await io.write(saida, doc);
console.log('texturas', (antes / 1e6).toFixed(1), 'MB ->', (depois / 1e6).toFixed(1), 'MB');
