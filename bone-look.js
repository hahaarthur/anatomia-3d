// Visual dos ossos, sem texturas pesadas:
//  - curvatura por vértice: sulcos, fossas e forames ficam mais escuros; cristas, tubérculos e bordas, um pouco mais claros
//    (é isso que faz os acidentes ósseos "aparecerem", como num osso real iluminado)
//  - superfície levemente porosa/irregular e variação suave de tom (osso não é plástico liso)
import * as THREE from 'three';

// Curvatura média aproximada (1/metro) por vértice: + côncavo (sulco), - convexo (crista).
// passes: quantas vezes suaviza pelos vizinhos (malha mais fina precisa de mais passes para a mesma área).
// escala: tamanho de 1 unidade da malha em metros (as malhas compactadas vêm com escala no objeto).
export function prepareBoneCurvature(geom, escala = 1, passes = 3) {
  geom.userData.curvEscala = escala;
  const P = geom.attributes.position.array, N = geom.attributes.normal.array, I = geom.index ? geom.index.array : null;
  if (!I) return;
  const n = P.length / 3;
  const acc = new Float32Array(n), cnt = new Float32Array(n);
  const edge = (i, j) => {
    const dx = P[j * 3] - P[i * 3], dy = P[j * 3 + 1] - P[i * 3 + 1], dz = P[j * 3 + 2] - P[i * 3 + 2];
    const l2 = dx * dx + dy * dy + dz * dz; if (!l2) return;
    acc[i] += (2 * (N[i * 3] * dx + N[i * 3 + 1] * dy + N[i * 3 + 2] * dz)) / l2; cnt[i]++;
  };
  for (let t = 0; t < I.length; t += 3) {
    const i = I[t], j = I[t + 1], k = I[t + 2];
    edge(i, j); edge(j, i); edge(j, k); edge(k, j); edge(k, i); edge(i, k);
  }
  let cur = new Float32Array(n);
  for (let i = 0; i < n; i++) cur[i] = cnt[i] ? acc[i] / cnt[i] / escala : 0;
  const s = new Float32Array(n), c = new Float32Array(n);
  for (let pass = 0; pass < passes; pass++) {
    s.fill(0); c.fill(0);
    for (let t = 0; t < I.length; t += 3) for (let e = 0; e < 3; e++) {
      const i = I[t + e], j = I[t + (e + 1) % 3]; s[i] += cur[j]; c[i]++; s[j] += cur[i]; c[j]++;
    }
    for (let i = 0; i < n; i++) cur[i] = (cur[i] + s[i]) / (1 + c[i]);
  }
  geom.setAttribute('curv', new THREE.BufferAttribute(cur, 1));
}

export function applyBoneMaterial(material) {
  if (material.userData.boneLook) return;
  material.userData.boneLook = true;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float curv;\nvarying float vCurv;\nvarying vec3 vBPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCurv = curv;\nvBPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying float vCurv; varying vec3 vBPos;
        float gBoneH;
        float bHash(vec3 q) { q = fract(q * 0.3183099 + 0.1); q *= 17.0; return fract(q.x * q.y * q.z * (q.x + q.y + q.z)); }
        float bNoise(vec3 x) {
          vec3 i = floor(x), g = fract(x); g = g * g * (3.0 - 2.0 * g);
          return mix(mix(mix(bHash(i), bHash(i + vec3(1,0,0)), g.x), mix(bHash(i + vec3(0,1,0)), bHash(i + vec3(1,1,0)), g.x), g.y),
                     mix(mix(bHash(i + vec3(0,0,1)), bHash(i + vec3(1,0,1)), g.x), mix(bHash(i + vec3(0,1,1)), bHash(i + vec3(1,1,1)), g.x), g.y), g.z);
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          float cav = smoothstep(15.0, 220.0, vCurv);      // sulco, fossa, forame
          float ridge = smoothstep(60.0, 450.0, -vCurv);    // crista, tubérculo, borda
          float fine = bNoise(vBPos * 900.0) * 0.6 + bNoise(vBPos * 2300.0) * 0.4; // poros finos
          float big = bNoise(vBPos * 60.0);                                      // manchas suaves
          gBoneH = fine;
          vec3 col = diffuseColor.rgb * mix(0.93, 1.05, big) * mix(0.95, 1.03, fine);
          col *= mix(1.0, 0.5, cav);
          col = mix(col, col * vec3(0.92, 0.8, 0.66), cav * 0.6);  // fundo do sulco mais amarronzado
          col = mix(col, min(col * 1.18 + 0.03, vec3(1.0)), ridge * 0.8);
          diffuseColor.rgb = col;
        }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + 0.18 * smoothstep(15.0, 220.0, vCurv), 0.0, 1.0);`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        reflectedLight.indirectDiffuse *= mix(1.0, 0.45, smoothstep(15.0, 220.0, vCurv));
        reflectedLight.indirectSpecular *= mix(1.0, 0.3, smoothstep(15.0, 220.0, vCurv));`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec3 dpdx = dFdx(-vViewPosition), dpdy = dFdy(-vViewPosition);
          float hx = dFdx(gBoneH), hy = dFdy(gBoneH);
          vec3 r1 = cross(dpdy, normal), r2 = cross(normal, dpdx);
          float det = dot(dpdx, r1);
          normal = normalize(abs(det) * normal - sign(det) * (hx * r1 + hy * r2) * 0.00012);
        }`);
  };
  material.needsUpdate = true;
}
