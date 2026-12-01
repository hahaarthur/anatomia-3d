// Ferramenta de desenvolvimento: calcula a camada (profundidade) de cada músculo, descascando de fora para dentro.
// Para cada músculo, sai um raio de vários pontos da superfície, na direção da normal (para fora).
// O ponto está "à mostra" se o raio não encontra, em até 5 cm, outro músculo ainda não descascado, osso ou órgão.
// Camada 1 = músculos com boa parte da superfície à mostra; tira esses e repete.
import { MeshBVH } from 'three-mesh-bvh';

export async function calcularCamadas({ THREE, parts }, { maxCamadas = 8, limiar = 0.12, alcance = 0.05, pontos = 260, log = console.log } = {}) {
  const musc = parts.filter((p) => p.system === 'musculos');
  const fixos = parts.filter((p) => p.system === 'esqueleto' || p.system === 'orgaos');
  // junta todas as malhas (no espaço do mundo) numa só, guardando de quem é cada triângulo
  const pos = [], dono = []; // dono: índice da peça (músculos primeiro) ou -1 para osso/órgão
  const amostras = new Map(); // peça -> [{p, n}]
  const v = new THREE.Vector3(), nrm = new THREE.Vector3(), nm = new THREE.Matrix3();
  const addMesh = (mesh, owner, sample) => {
    mesh.updateWorldMatrix(true, false);
    const g = mesh.geometry, P = g.attributes.position, N = g.attributes.normal, idx = g.index, M = mesh.matrixWorld;
    const tri = idx ? idx.count / 3 : P.count / 3;
    for (let t = 0; t < tri; t++) {
      for (let k = 0; k < 3; k++) { const i = idx ? idx.getX(3 * t + k) : 3 * t + k; v.fromBufferAttribute(P, i).applyMatrix4(M); pos.push(v.x, v.y, v.z); }
      dono.push(owner);
    }
    if (sample && N) {
      nm.getNormalMatrix(M);
      const step = Math.max(1, Math.floor(P.count / sample));
      const list = amostras.get(owner) || [];
      for (let i = 0; i < P.count; i += step) list.push({ p: v.fromBufferAttribute(P, i).applyMatrix4(M).clone(), n: nrm.fromBufferAttribute(N, i).applyMatrix3(nm).normalize().clone() });
      amostras.set(owner, list);
    }
  };
  musc.forEach((p, i) => p.group.traverse((o) => { if (o.isMesh && p.real) addMesh(o, i, pontos); }));
  for (const p of fixos) p.group.traverse((o) => { if (o.isMesh && p.real) addMesh(o, -1, 0); });
  const geom = new THREE.BufferGeometry(); geom.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  log(`triângulos: ${dono.length}`);
  const bvh = new MeshBVH(geom, { maxLeafTris: 10 });
  // o BVH reordena os triângulos: pegar o dono pelo índice original guardado no atributo
  const ray = new THREE.Ray();
  const camada = new Int16Array(musc.length).fill(0); // 0 = ainda não descascado
  const ativo = (o) => o === -1 || camada[o] === 0;
  // mapa triângulo (depois do BVH) -> dono: o BVH guarda a ordem nova no index; reconstruímos pelo 1º vértice
  const ownerByTri = (() => { // MeshBVH com geometria sem index cria um index; as posições não mudam de lugar
    const ix = geom.index; const out = new Int32Array(ix.count / 3);
    for (let t = 0; t < out.length; t++) out[t] = dono[Math.floor(ix.getX(3 * t) / 3)];
    return out;
  })();
  for (let c = 1; c <= maxCamadas; c++) {
    const exp = [];
    for (let i = 0; i < musc.length; i++) {
      if (camada[i] || !amostras.has(i)) continue;
      const am = amostras.get(i); let livre = 0;
      for (const { p, n } of am) {
        ray.origin.copy(p).addScaledVector(n, 0.0008); ray.direction.copy(n);
        const hits = bvh.raycast(ray, THREE.DoubleSide, 0, alcance);
        if (!hits.some((h) => { const o = ownerByTri[h.faceIndex]; return o !== i && ativo(o); })) livre++;
      }
      exp.push([i, livre / am.length]);
    }
    if (!exp.length) break;
    let esta = exp.filter(([, e]) => e >= limiar);
    if (!esta.length) { exp.sort((a, b) => b[1] - a[1]); esta = exp.slice(0, Math.max(1, Math.ceil(exp.length * 0.25))); }
    if (c === maxCamadas) esta = exp; // o que sobrar vai para a última
    for (const [i] of esta) camada[i] = c;
    log(`camada ${c}: ${esta.length} músculos (restam ${exp.length - esta.length})`);
    await new Promise((r) => setTimeout(r, 0));
  }
  const out = {};
  musc.forEach((p, i) => { if (camada[i]) out[p.id] = camada[i]; });
  return out;
}
