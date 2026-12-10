// Deixa um personagem KayKit (CC0) leve para o jogo: só as armas que ele usa e só as animações necessárias.
// Uso: node personagem.mjs entrada.glb saida.glb "1H_Sword,Round_Shield"
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, resample } from '@gltf-transform/functions';
const [entrada, saida, manterItens] = process.argv.slice(2);
const ANIMACOES = new Set(['Idle', 'Walking_A', '1H_Melee_Attack_Chop', 'Hit_A', 'Death_A']);
const ITENS = /(Sword|Shield|Axe|Staff|Wand|Crossbow|Dagger|Spellbook|Mug)/i;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(entrada);
const manter = new Set(manterItens.split(','));
for (const n of doc.getRoot().listNodes())
  if (n.getMesh() && ITENS.test(n.getName()) && !manter.has(n.getName())) n.dispose();
for (const a of doc.getRoot().listAnimations()) if (!ANIMACOES.has(a.getName())) {
  for (const s of a.listSamplers()) s.dispose(); // os dados soltos saem no prune
  for (const c of a.listChannels()) c.dispose();
  a.dispose();
}
await doc.transform(resample(), prune(), dedup()); // resample: tira quadros-chave repetidos
await io.write(saida, doc);
console.log('animações:', doc.getRoot().listAnimations().map(a => a.getName()).join(', '));
