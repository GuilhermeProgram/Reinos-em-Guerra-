// Deixa a floresta leve para o celular: simplifica as árvores mais pesadas e
// reduz a quantidade de cópias (instâncias) de musgo, galhos e mudas.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize, quantize, simplify, weld, prune, dedup } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
await MeshoptDecoder.ready; await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const [entrada, saida, limiteVert = '15000', limiteNo = '40000'] = process.argv.slice(2);
const doc = await io.read(entrada);
await doc.transform(dequantize());

const LV = +limiteVert, LN = +limiteNo;
// Folhagem (galhos com agulhas) é feita de milhares de "cartões" pequenos.
// Simplificar destrói os cartões, então mantemos 1 a cada N cartões e aumentamos
// o tamanho de cada um para a copa continuar cheia.
const LF = +(process.argv[6] || 25000);
function reduzirCartoes(prim) {
  const pos = prim.getAttribute('POSITION'); const nv = pos.getCount();
  if (nv <= LF) return false;
  let idx = prim.getIndices()?.getArray();
  if (!idx) { idx = new Uint32Array(nv); for (let i = 0; i < nv; i++) idx[i] = i; }
  const pai = new Int32Array(nv); for (let i = 0; i < nv; i++) pai[i] = i;
  const raiz = a => { while (pai[a] !== a) { pai[a] = pai[pai[a]]; a = pai[a]; } return a; };
  for (let t = 0; t < idx.length; t += 3) { const a = raiz(idx[t]), b = raiz(idx[t+1]), c = raiz(idx[t+2]); pai[b] = a; pai[raiz(c)] = a; }
  const comp = new Map(); for (let i = 0; i < nv; i++) { const r = raiz(i); if (!comp.has(r)) comp.set(r, comp.size); }
  const f = Math.max(LF / nv, 0.05), passo = Math.round(1 / f), esc = Math.min(2.6, Math.sqrt(passo));
  // mistura a ordem para não apagar sempre o mesmo lado da árvore
  const manter = new Uint8Array(comp.size); let k = 0;
  for (let c = 0; c < comp.size; c++) { const h = (c * 2654435761) >>> 0; if (h % passo === 0) { manter[c] = 1; k++; } }
  const centro = new Float64Array(comp.size * 4); const p = [0,0,0];
  for (let i = 0; i < nv; i++) { const c = comp.get(raiz(i)); pos.getElement(i, p); centro[c*4]+=p[0]; centro[c*4+1]+=p[1]; centro[c*4+2]+=p[2]; centro[c*4+3]++; }
  const novo = new Int32Array(nv).fill(-1); let n = 0;
  for (let i = 0; i < nv; i++) if (manter[comp.get(raiz(i))]) novo[i] = n++;
  for (const sem of prim.listSemantics()) {
    const acc = prim.getAttribute(sem); const tam = acc.getElementSize(); const src = acc.getArray();
    const dst = new src.constructor(n * tam);
    for (let i = 0; i < nv; i++) { const j = novo[i]; if (j < 0) continue;
      for (let c = 0; c < tam; c++) dst[j*tam+c] = src[i*tam+c];
      if (sem === 'POSITION') { const cc = comp.get(raiz(i)); for (let c = 0; c < 3; c++) { const m = centro[cc*4+c]/centro[cc*4+3]; dst[j*3+c] = m + (src[i*3+c]-m) * esc; } }
    }
    acc.setArray(dst);
  }
  const ni = []; for (let t = 0; t < idx.length; t += 3) if (novo[idx[t]] >= 0) ni.push(novo[idx[t]], novo[idx[t+1]], novo[idx[t+2]]);
  let ia = prim.getIndices(); if (!ia) { ia = doc.createAccessor().setType('SCALAR'); prim.setIndices(ia); }
  ia.setArray(new Uint32Array(ni));
  console.log('cartões', prim.getMaterial()?.getName(), nv, '->', n, 'escala', esc.toFixed(2));
  return true;
}
const folhagem = /twig|leaf|leaves|needle/i;
for (const mesh of doc.getRoot().listMeshes())
  for (const prim of mesh.listPrimitives())
    if (folhagem.test(prim.getMaterial()?.getName() || '')) reduzirCartoes(prim);

for (const node of doc.getRoot().listNodes()) {
  const mesh = node.getMesh(); if (!mesh) continue;
  let v = 0; for (const p of mesh.listPrimitives()) v += p.getAttribute('POSITION').getCount();
  const inst = node.getExtension('EXT_mesh_gpu_instancing');
  if (!inst) continue;
  const n = inst.getAttribute('TRANSLATION').getCount();
  // árvores (com folhagem) ganham orçamento maior: são o que dá cara de floresta
  const arvore = mesh.listPrimitives().some(p => folhagem.test(p.getMaterial()?.getName() || ''));
  const maxN = Math.max(1, Math.floor((arvore ? +(process.argv[7] || 150000) : LN) / Math.max(v, 1)));
  if (n <= maxN) continue;
  // mantém uma em cada "passo" cópias, de forma espalhada
  const passo = n / maxN;
  const manter = []; for (let i = 0; i < maxN; i++) manter.push(Math.floor(i * passo));
  for (const sem of ['TRANSLATION', 'ROTATION', 'SCALE']) {
    const acc = inst.getAttribute(sem); if (!acc) continue;
    const tam = acc.getElementSize(); const src = acc.getArray(); const C = src.constructor;
    const dst = new C(manter.length * tam);
    manter.forEach((k, j) => { for (let c = 0; c < tam; c++) dst[j * tam + c] = src[k * tam + c]; });
    acc.setArray(dst);
  }
}

// simplifica primitivas muito pesadas (troncos e pedras); folhagem já foi tratada acima
const { simplifyPrimitive } = await import('@gltf-transform/functions');
for (const mesh of doc.getRoot().listMeshes())
  for (const prim of mesh.listPrimitives()) {
    if (folhagem.test(prim.getMaterial()?.getName() || '')) continue;
    const v = prim.getAttribute('POSITION').getCount();
    if (v > LV) simplifyPrimitive(prim, { simplifier: MeshoptSimplifier, ratio: Math.max(0.04, LV / v), error: 0.01, lockBorder: false });
  }
await doc.transform(prune(), dedup(), quantize());
doc.createExtension(ALL_EXTENSIONS.find(e => e.EXTENSION_NAME === 'EXT_meshopt_compression')).setRequired(true).setEncoderOptions({ method: 'filter' });
await io.write(saida, doc);
