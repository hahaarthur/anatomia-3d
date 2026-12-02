// Refino na hora: quando uma estrutura entra em foco (Focar, Isolar, pergunta do quiz), só ela ganha uma malha
// mais lisa (subdivisão de Loop). O resto do corpo continua com a malha leve, para o celular ficar fluido.
// Guarda poucas peças refinadas na memória; ao sair do foco, a peça volta para a malha normal.
import * as THREE from 'three';
import { prepareBoneCurvature } from './bone-look.js';

const MAX_TRIS = 220000; // teto por peça depois do refino
const CACHE = 6;

// Loop: vértices novos no meio das arestas (3/8, 3/8, 1/8, 1/8) e os antigos na média de Loop.
// Aresta de borda/não-manifold: ponto médio, e os vértices dela não se mexem (a borda não encolhe).
// extras: outros atributos por vértice ({ arr, size }), como a direção da fibra do músculo; os vértices novos
// recebem a média das pontas da aresta (sem eles o shader do músculo fica preto).
function loop(pos, idx, extras = []) {
  const nv = pos.length / 3, edges = new Map(), ek = (a, b) => (a < b ? a * 4194304 + b : b * 4194304 + a);
  for (let t = 0; t < idx.length; t += 3) for (let k = 0; k < 3; k++) {
    const a = idx[t + k], b = idx[t + (k + 1) % 3], o = idx[t + (k + 2) % 3], key = ek(a, b);
    const e = edges.get(key); if (e) e.push(o); else { const l = [o]; l.a = a; l.b = b; edges.set(key, l); }
  }
  const np = new Float32Array((nv + edges.size) * 3), sum = new Float64Array(nv * 3), deg = new Uint16Array(nv), bad = new Uint8Array(nv);
  let n = nv; const eid = new Map();
  for (const [key, opp] of edges) {
    const a = opp.a, b = opp.b, id = n++; eid.set(key, id);
    for (let k = 0; k < 3; k++) {
      np[id * 3 + k] = opp.length === 2
        ? 0.375 * (pos[a * 3 + k] + pos[b * 3 + k]) + 0.125 * (pos[opp[0] * 3 + k] + pos[opp[1] * 3 + k])
        : 0.5 * (pos[a * 3 + k] + pos[b * 3 + k]);
      sum[a * 3 + k] += pos[b * 3 + k]; sum[b * 3 + k] += pos[a * 3 + k];
    }
    deg[a]++; deg[b]++;
    if (opp.length !== 2) { bad[a] = 1; bad[b] = 1; }
  }
  for (let i = 0; i < nv; i++) {
    const m = deg[i], beta = m === 3 ? 3 / 16 : 3 / (8 * m);
    for (let k = 0; k < 3; k++) np[i * 3 + k] = bad[i] || m < 3 ? pos[i * 3 + k] : (1 - m * beta) * pos[i * 3 + k] + beta * sum[i * 3 + k];
  }
  const total = nv + edges.size;
  const novos = extras.map(({ arr, size }) => {
    const out = new Float32Array(total * size); out.set(arr.subarray(0, nv * size));
    for (const [key, opp] of edges) {
      const id = eid.get(key), a = opp.a, b = opp.b;
      for (let k = 0; k < size; k++) out[id * size + k] = 0.5 * (arr[a * size + k] + arr[b * size + k]);
    }
    return { arr: out, size };
  });
  const ni = new Uint32Array(idx.length * 4);
  for (let t = 0, o = 0; t < idx.length; t += 3) {
    const a = idx[t], b = idx[t + 1], c = idx[t + 2];
    const ab = eid.get(ek(a, b)), bc = eid.get(ek(b, c)), ca = eid.get(ek(c, a));
    ni[o++] = a; ni[o++] = ab; ni[o++] = ca; ni[o++] = ab; ni[o++] = b; ni[o++] = bc;
    ni[o++] = ca; ni[o++] = bc; ni[o++] = c; ni[o++] = ab; ni[o++] = bc; ni[o++] = ca;
  }
  return { pos: np, idx: ni, extras: novos };
}

function refinarGeo(geo) {
  if (!geo.index) return null;
  const P = geo.attributes.position;
  let pos = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) { pos[i * 3] = P.getX(i); pos[i * 3 + 1] = P.getY(i); pos[i * 3 + 2] = P.getZ(i); }
  let idx = Uint32Array.from(geo.index.array);
  const nomes = Object.keys(geo.attributes).filter((k) => k !== 'position' && k !== 'normal');
  let extras = nomes.map((k) => {
    const A = geo.attributes[k], arr = new Float32Array(A.count * A.itemSize);
    for (let i = 0; i < A.count; i++) for (let c = 0; c < A.itemSize; c++) arr[i * A.itemSize + c] = A.getComponent(i, c);
    return { arr, size: A.itemSize };
  });
  let tris = idx.length / 3, niveis = 0;
  while (niveis < 2 && tris * 4 <= MAX_TRIS) { ({ pos, idx, extras } = loop(pos, idx, extras)); tris *= 4; niveis++; }
  if (!niveis) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  nomes.forEach((k, i) => g.setAttribute(k, new THREE.BufferAttribute(extras[i].arr, extras[i].size)));
  g.computeVertexNormals();
  // osso: recalcula a curvatura na malha fina (sulcos e cristas mais nítidos); mais passes cobrem a mesma área
  if (geo.attributes.curv) prepareBoneCurvature(g, geo.userData.curvEscala, 3 * (1 << niveis));
  g.computeBoundingSphere(); g.computeBoundingBox();
  if (g.computeBoundsTree) g.computeBoundsTree(); // toque/raio continuam rápidos
  return g;
}

export function createRefino() {
  const refinadas = new Map(); // part -> [{ mesh, base, fina }]
  const ativas = new Set();
  function aplicar(p) {
    let lista = refinadas.get(p);
    if (!lista) {
      lista = [];
      p.group.traverse((m) => {
        if (!m.isMesh) return;
        const fina = refinarGeo(m.geometry);
        if (fina) lista.push({ mesh: m, base: m.geometry, fina });
      });
      refinadas.set(p, lista);
      // cache: descarta as mais antigas que não estão em uso
      for (const [q, l] of refinadas) {
        if (refinadas.size <= CACHE) break;
        if (ativas.has(q) || q === p) continue;
        for (const x of l) { x.mesh.geometry = x.base; x.fina.disposeBoundsTree?.(); x.fina.dispose(); }
        refinadas.delete(q);
      }
    } else { refinadas.delete(p); refinadas.set(p, lista); } // mais recente
    for (const x of lista) x.mesh.geometry = x.fina;
  }
  function voltar(p) {
    for (const x of refinadas.get(p) || []) x.mesh.geometry = x.base;
  }
  // deixa refinadas exatamente as peças pedidas (as outras voltam para a malha leve)
  function focar(lista) {
    const quer = new Set(lista.filter((p) => p && p.real));
    for (const p of [...ativas]) if (!quer.has(p)) { voltar(p); ativas.delete(p); }
    for (const p of quer) if (!ativas.has(p)) { aplicar(p); ativas.add(p); }
  }
  return { focar };
}
