// Prepara os modelos das tropas (Quaternius, CC0): corpos adultos e os equipamentos.
// Tira detalhe que não aparece no mapa (as tropas ficam pequenas) e compacta os números.
// Uso (da pasta onde está o @gltf-transform instalado):
//   node preparar-tropas.mjs <pasta-dos-glb-originais> <pasta-de-saida>
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, weld, simplify, quantize } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const [entrada, saida] = process.argv.slice(2);
// arquivo original -> nome no jogo e quanto detalhe manter
const LISTA = {
  'Adventurer.glb':    ['soldado.glb', 0.5],
  'Farmer.glb':        ['campones.glb', 0.5],
  'Helmet1.glb':       ['elmo.glb', 0.6],
  'SwordW.glb':        ['espada.glb', 0.7],
  'Shield_Heater.glb': ['escudo.glb', 0.7],
  'Hammer_Small.glb':  ['martelo.glb', 0.7],
};
await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
for (const [orig, [nome, razao]] of Object.entries(LISTA)) {
  const doc = await io.read(join(entrada, orig));
  for (const a of doc.getRoot().listAnimations()) a.dispose();
  await doc.transform(
    weld(),
    simplify({ simplifier: MeshoptSimplifier, ratio: razao, error: 0.002 }),
    prune(), dedup(),
    quantize(),
  );
  const destino = join(saida, nome);
  await io.write(destino, doc);
  console.log(nome, Math.round(statSync(destino).size / 1024) + ' KB');
}
