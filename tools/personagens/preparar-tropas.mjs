// Prepara as peças das tropas (Quaternius, CC0): roupas, cabeças e equipamentos.
// Os corpos "Ultimate Modular Men" vêm em partes (cabeça, tronco, pernas, pés) com o mesmo esqueleto,
// então dá para misturar: armadura do rei com a cabeça de outro, roupa de praia virando roupa da idade da pedra...
// Aqui cada arquivo fica só com as partes usadas, com menos detalhe (as tropas são pequenas no mapa).
// Uso (da pasta onde está o @gltf-transform instalado):
//   node preparar-tropas.mjs <pasta-dos-glb-originais> <pasta-de-saida>
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, weld, simplify, quantize } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import { statSync } from 'node:fs';
import { join } from 'node:path';

const [entrada, saida] = process.argv.slice(2);
// original -> [arquivo no jogo, detalhe mantido, partes mantidas (fim do nome da malha) ou null = tudo]
const LISTA = [
  ['Beach.glb',          'roupa-pedra.glb', 0.5, ['Body', 'Legs', 'Feet', 'Head']],
  ['King.glb',           'roupa-armadura.glb', 0.5, ['Body', 'Legs', 'Feet']],
  ['Adventurer.glb',     'cabeca-barba.glb', 0.5, ['Head']],
  ['Casual2.glb',        'cabeca-curta.glb', 0.5, ['Head']],
  ['Farmer.glb',         'campones.glb', 0.5, null],
  ['Club.glb',           'taco.glb', 0.7, null],
  ['Helmet1.glb',        'elmo.glb', 0.6, null],
  ['Sword.glb',          'espada.glb', 0.7, null],
  ['Shield_Round.glb',   'escudo.glb', 0.7, null],
  ['Hammer_Small.glb',   'martelo.glb', 0.7, null],
  // eras novas: corpo de casaca (Casual2) para a Idade da Pólvora, corpo tático (Swat) para o Futuro, lança e escudo redondo da Antiguidade
  ['Casual2.glb',        'roupa-casaca.glb', 0.5, ['Body', 'Legs', 'Feet']],
  ['Swat.glb',           'roupa-swat.glb', 0.5, ['Body', 'Legs', 'Feet', 'Head']],
  ['Spear.glb',          'lanca.glb', 0.7, null],
  ['Shield_Round_2.glb', 'escudo-redondo.glb', 0.7, null],
  ['ShortSword.glb',     'gladio.glb', 0.7, null],
  ['Shield_Heater.glb',  'escudo-heater.glb', 0.7, null],
];
await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
for (const [orig, nome, razao, partes] of LISTA) {
  const doc = await io.read(join(entrada, orig));
  for (const a of doc.getRoot().listAnimations()) a.dispose();
  if (partes) for (const n of doc.getRoot().listNodes()) {
    const m = n.getMesh();
    if (m && !partes.some(p => m.getName().endsWith('_' + p))) { n.setMesh(null); n.setSkin(null); }
  }
  await doc.transform(
    weld(),
    simplify({ simplifier: MeshoptSimplifier, ratio: razao, error: 0.002 }),
    prune({ keepLeaves: true }), dedup(),
    // as partes do corpo dividem um esqueleto só no jogo: sem compactar a posição dos vértices,
    // senão cada arquivo ganharia um ajuste de escala próprio e a cabeça de um não serviria no outro
    quantize(partes || nome.startsWith('campones') ? { pattern: /^(NORMAL|TEXCOORD|JOINTS|WEIGHTS)/ } : {}),
  );
  const destino = join(saida, nome);
  await io.write(destino, doc);
  console.log(nome, Math.round(statSync(destino).size / 1024) + ' KB', doc.getRoot().listMeshes().map(m => m.getName()).join(','));
}
