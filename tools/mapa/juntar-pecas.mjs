// Junta as peças do mapa (KayKit Medieval Hexagon Pack, CC0) num único arquivo .glb.
// Cada peça vira um nó raiz com o nome do arquivo (ex.: "hex_grass"), usado como molde no jogo.
import { NodeIO } from '@gltf-transform/core';
import { mergeDocuments, unpartition, prune, dedup } from '@gltf-transform/functions';
import fs from 'fs'; import path from 'path';
const [pasta, saida, ...nomes] = process.argv.slice(2);
const io = new NodeIO();
const doc = await io.read(path.join(pasta, nomes[0] + '.gltf'));
doc.getRoot().listScenes()[0].listChildren().forEach(n => n.setName(path.basename(nomes[0])));
for (const nome of nomes.slice(1)) {
  const outro = await io.read(path.join(pasta, nome + '.gltf'));
  outro.getRoot().listScenes()[0].listChildren().forEach(n => n.setName(path.basename(nome)));
  const mapa = mergeDocuments(doc, outro);
  const cenaNova = mapa.get(outro.getRoot().listScenes()[0]);
  const cena = doc.getRoot().listScenes()[0];
  for (const n of cenaNova.listChildren()) cena.addChild(n);
  cenaNova.dispose();
}
await doc.transform(unpartition(), dedup(), prune());
await io.write(saida, doc);
console.log('peças', doc.getRoot().listScenes()[0].listChildren().map(n => n.getName()).join(' '));
