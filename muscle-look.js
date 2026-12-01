// Visual realista dos músculos, sem texturas pesadas:
//  - fibras: estrias finas seguindo o eixo principal de cada músculo (com relevo e variação de tom)
//  - tendões: as pontas de músculos alongados ficam brancas e mais brilhantes
import * as THREE from 'three';

// Calcula, para cada vértice, a direção da fibra e o "quanto é tendão" (0..1).
// Cada pedaço conectado da malha é tratado como um músculo separado.
export function prepareMuscleGeometry(geom) {
  const P = geom.attributes.position, n = P.count;
  const I = geom.index ? geom.index.array : null;
  const parent = new Int32Array(n); for (let i = 0; i < n; i++) parent[i] = i;
  const find = (x) => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
  const unite = (a, b) => { a = find(a); b = find(b); if (a !== b) parent[a] = b; };
  if (I) for (let t = 0; t < I.length; t += 3) { unite(I[t], I[t + 1]); unite(I[t + 1], I[t + 2]); }

  const groups = new Map();
  for (let i = 0; i < n; i++) { const r = find(i); let g = groups.get(r); if (!g) groups.set(r, (g = [])); g.push(i); }

  const dir = new Float32Array(n * 3), ten = new Float32Array(n);
  for (const vs of groups.values()) {
    // média e covariância
    let mx = 0, my = 0, mz = 0;
    for (const i of vs) { mx += P.getX(i); my += P.getY(i); mz += P.getZ(i); }
    mx /= vs.length; my /= vs.length; mz /= vs.length;
    let xx = 0, xy = 0, xz = 0, yy = 0, yz = 0, zz = 0;
    for (const i of vs) { const x = P.getX(i) - mx, y = P.getY(i) - my, z = P.getZ(i) - mz; xx += x * x; xy += x * y; xz += x * z; yy += y * y; yz += y * z; zz += z * z; }
    // eixo principal (iteração de potência)
    let ax = 0.3, ay = 1, az = 0.2;
    for (let k = 0; k < 30; k++) {
      const nx = xx * ax + xy * ay + xz * az, ny = xy * ax + yy * ay + yz * az, nz = xz * ax + yz * ay + zz * az;
      const l = Math.hypot(nx, ny, nz) || 1; ax = nx / l; ay = ny / l; az = nz / l;
    }
    const l1 = (ax * (xx * ax + xy * ay + xz * az) + ay * (xy * ax + yy * ay + yz * az) + az * (xz * ax + yz * ay + zz * az)) / vs.length;
    const trace = (xx + yy + zz) / vs.length;
    const elongation = l1 / Math.max(1e-9, trace - l1); // > ~2: músculo alongado (tem tendões nas pontas)
    let tmin = Infinity, tmax = -Infinity;
    for (const i of vs) { const t = (P.getX(i) - mx) * ax + (P.getY(i) - my) * ay + (P.getZ(i) - mz) * az; tmin = Math.min(tmin, t); tmax = Math.max(tmax, t); }
    const tendonAmount = THREE.MathUtils.smoothstep(elongation, 1.5, 4);
    for (const i of vs) {
      dir[i * 3] = ax; dir[i * 3 + 1] = ay; dir[i * 3 + 2] = az;
      const t = ((P.getX(i) - mx) * ax + (P.getY(i) - my) * ay + (P.getZ(i) - mz) * az - tmin) / Math.max(1e-9, tmax - tmin);
      ten[i] = tendonAmount * THREE.MathUtils.smoothstep(Math.abs(2 * t - 1), 0.78, 0.97);
    }
  }
  geom.setAttribute('fiberDir', new THREE.BufferAttribute(dir, 3));
  geom.setAttribute('tendon', new THREE.BufferAttribute(ten, 1));
}

// Injeta o efeito de fibras/tendão no material padrão do three.js.
export function applyMuscleMaterial(material) {
  if (material.userData.muscleLook) return;
  material.userData.muscleLook = true;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 fiberDir; attribute float tendon;
        varying vec3 vFiber; varying float vTendon; varying vec3 vWPos;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vFiber = normalize(mat3(modelMatrix) * fiberDir);
        vTendon = tendon;
        vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vFiber; varying float vTendon; varying vec3 vWPos;
        float gFiberH;
        float mHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float mNoise(vec2 p) {
          vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mHash(i), mHash(i + vec2(1, 0)), f.x), mix(mHash(i + vec2(0, 1)), mHash(i + vec2(1, 1)), f.x), f.y);
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec3 fd = normalize(vFiber);
          vec3 helper = abs(fd.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
          vec3 u = normalize(cross(fd, helper)), v = cross(fd, u);
          vec2 q = vec2(dot(vWPos, u), dot(vWPos, v)) * 650.0;           // fibras a cada ~1,5 mm
          float along = dot(vWPos, fd) * 35.0;
          float warp = mNoise(vec2(along, q.x * 0.04)) * 1.6;             // fibras levemente onduladas
          float h = 0.65 * mNoise(q + warp) + 0.35 * mNoise(q * 2.7 + 13.0);
          float big = mNoise(vec2(along * 0.25, q.y * 0.03));               // manchas suaves de tom
          gFiberH = h * (1.0 - 0.75 * vTendon);
          diffuseColor.rgb *= mix(0.72, 1.1, h) * mix(0.9, 1.06, big);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.82, 0.74) * mix(0.92, 1.04, h), vTendon);
        }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.32, vTendon);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          // relevo das fibras (bump calculado na tela)
          vec3 dpdx = dFdx(-vViewPosition), dpdy = dFdy(-vViewPosition);
          float hx = dFdx(gFiberH), hy = dFdy(gFiberH);
          vec3 r1 = cross(dpdy, normal), r2 = cross(normal, dpdx);
          float det = dot(dpdx, r1);
          vec3 grad = sign(det) * (hx * r1 + hy * r2);
          normal = normalize(abs(det) * normal - grad * 0.00055);
        }`);
  };
  material.needsUpdate = true;
}
