// Separa as animações que o jogo usa da Universal Animation Library (Quaternius, CC0).
// Fica só o esqueleto e as animações (sem o boneco), para serem passadas às tropas no navegador.
// Uso: node preparar-animacoes.mjs AnimationLibrary_Godot_Standard.gltf animacoes.glb
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, resample, quantize } from '@gltf-transform/functions';
const [entrada, saida] = process.argv.slice(2);
const USADAS = new Set(['Idle_Loop', 'Walk_Loop', 'Sword_Idle', 'Sword_Attack', 'Fixing_Kneeling', 'Interact',
  'Punch_Jab', 'Hit_Chest', 'Death01', 'A_TPose']);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(entrada);
const raiz = doc.getRoot();
for (const a of raiz.listAnimations()) if (!USADAS.has(a.getName())) {
  for (const s of a.listSamplers()) s.dispose();
  for (const c of a.listChannels()) c.dispose();
  a.dispose();
}
// tira o boneco: o que importa são os ossos e o movimento deles
for (const n of raiz.listNodes()) { if (n.getMesh()) n.setMesh(null); n.setSkin(null); }
for (const m of raiz.listMeshes()) m.dispose();
for (const s of raiz.listSkins()) s.dispose();
await doc.transform(resample(), prune({ keepLeaves: true }), dedup());
await io.write(saida, doc);
console.log('animações:', raiz.listAnimations().map(a => a.getName()).join(', '));
