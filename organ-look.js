// Visual de tecido vivo para os órgãos (sem texturas pesadas):
//  - sombra nas dobras: cada ponto mede se a superfície ali é côncava (sulco, fissura) e escurece
//  - brilho úmido fino e pontual (não um "verniz" espalhado) + leve penugem de tecido (sheen)
//  - textura orgânica com relevo e variação de tom, diferente para cada órgão
//  - luz atravessando as bordas (imitação de espalhamento sob a superfície)
import * as THREE from 'three';

// Concavidade por vértice (0 = plano/convexo, 1 = bem côncavo), suavizada pelos vizinhos.
export function prepareCavity(geom) {
  const P = geom.attributes.position, N = geom.attributes.normal, I = geom.index ? geom.index.array : null;
  const n = P.count; if (!I) return;
  const acc = new Float32Array(n), cnt = new Float32Array(n), len = new Float32Array(n);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), na = new THREE.Vector3();
  const edge = (i, j) => {
    a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, j); na.fromBufferAttribute(N, i);
    const d = b.sub(a); const l = d.length(); if (!l) return;
    acc[i] += na.dot(d) / l; cnt[i]++; len[i] += l; // vizinho acima do plano tangente = côncavo
  };
  for (let t = 0; t < I.length; t += 3) {
    const i = I[t], j = I[t + 1], k = I[t + 2];
    edge(i, j); edge(j, i); edge(j, k); edge(k, j); edge(k, i); edge(i, k);
  }
  let cav = new Float32Array(n);
  for (let i = 0; i < n; i++) cav[i] = cnt[i] ? acc[i] / cnt[i] : 0;
  for (let pass = 0; pass < 3; pass++) { // suaviza
    const s = new Float32Array(n), c = new Float32Array(n);
    for (let t = 0; t < I.length; t += 3) for (let e = 0; e < 3; e++) { const i = I[t + e], j = I[t + (e + 1) % 3]; s[i] += cav[j]; c[i]++; s[j] += cav[i]; c[j]++; }
    for (let i = 0; i < n; i++) cav[i] = (cav[i] + s[i]) / (1 + c[i]);
  }
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = THREE.MathUtils.clamp(cav[i] * 5.0, 0, 1);
  geom.setAttribute('cavity', new THREE.BufferAttribute(out, 1));
}

// freq: tamanho do detalhe; amp: variação de tom; bump: relevo; coat/coatRough: brilho molhado;
// rough: aspereza; sss: luz nas bordas; tint: cor dessa luz; cav: força da sombra nas dobras;
// sheen: penugem de tecido; fat: gordura nos sulcos (cor); spots/vessels: manchas e vasinhos
const PRESETS = {
  default:    { color: null,     freq: 140, amp: 0.12, bump: 0.00040, coat: 0.30, coatRough: 0.10, rough: 0.55, sss: 0.22, tint: 0xd04030, cav: 0.55, sheen: 0.35 },
  pulmoes:    { tex: 'esponja', texScale: 14, texBump: 0.75, color: 0xb06a72, freq: 420, amp: 0.26, bump: 0.00080, coat: 0.06, coatRough: 0.25, rough: 0.72, sss: 0.22, tint: 0xd85060, cav: 0.60, sheen: 0.15, spots: 0.65 },
  bronquios:  { color: 0xd8bfb2, freq: 260, amp: 0.10, bump: 0.00040, coat: 0.25, coatRough: 0.15, rough: 0.55, sss: 0.20, tint: 0xf0a090, cav: 0.55, sheen: 0.30 },
  figado:     { tex: 'carne', texScale: 14, texBump: 0.40, texColor: 0.5, veins: 0.18, cav: 0.25, color: 0x5c1c15, freq: 260, amp: 0.08, bump: 0.00018, coat: 0.40, coatRough: 0.08, rough: 0.45, sss: 0.20, tint: 0x9a2a1c, cav: 0.55, sheen: 0.25 },
  coracao:    { tex: 'carne', texScale: 16, texBump: 0.50, texColor: 0.55, veins: 0.35, color: 0x7a1619, freq: 170, amp: 0.14, bump: 0.00050, coat: 0.40, coatRough: 0.08, rough: 0.50, sss: 0.25, tint: 0xd0302a, cav: 0.35, sheen: 0.30, fat: 0xd9b56a },
  intestinos: { tex: 'intestino', texScale: 22, texBump: 0.55, texColor: 0.55, veins: 0.35, color: 0xc27a6c, freq: 210, amp: 0.08, bump: 0.00045, coat: 0.40, coatRough: 0.08, rough: 0.50, sss: 0.30, tint: 0xe07060, cav: 0.70, sheen: 0.35 },
  estomago:   { tex: 'intestino', texScale: 16, texBump: 0.55, texColor: 0.55, veins: 0.30, color: 0xbb6f60, freq: 190, amp: 0.08, bump: 0.00050, coat: 0.40, coatRough: 0.08, rough: 0.50, sss: 0.28, tint: 0xe07060, cav: 0.60, sheen: 0.35 },
  esofago:    { tex: 'intestino', texScale: 22, texBump: 0.45, texColor: 0.45, color: 0xb46a5e, freq: 200, amp: 0.08, bump: 0.00045, coat: 0.35, coatRough: 0.10, rough: 0.50, sss: 0.25, tint: 0xd86858, cav: 0.55, sheen: 0.35 },
  encefalo:   { veins: 0.55, veinScale: 9, color: 0xc89e98, freq: 320, amp: 0.08, bump: 0.00030, coat: 0.30, coatRough: 0.12, rough: 0.55, sss: 0.25, tint: 0xe08a84, cav: 0.85, sheen: 0.35 },
  'sistema-linfatico': { color: 0xe3c98a, freq: 220, amp: 0.06, bump: 0.00020, coat: 0.45, coatRough: 0.08, rough: 0.45, sss: 0.30, tint: 0xf0d890, cav: 0.45, sheen: 0.30 },
  'o-thymus':   { tex: 'carne', texScale: 22, texBump: 0.35, texColor: 0.35, color: 0xd8a088, freq: 360, amp: 0.18, bump: 0.00055, coat: 0.30, coatRough: 0.12, rough: 0.58, sss: 0.28, tint: 0xf0b090, cav: 0.70, sheen: 0.35 },
  'o-auricle':  { color: 0xd9a892, freq: 220, amp: 0.05, bump: 0.00020, coat: 0.30, coatRough: 0.15, rough: 0.55, sss: 0.45, tint: 0xf0b8a0, cav: 0.55, sheen: 0.30 },
  'o-external-nose': { color: 0xd9a892, freq: 220, amp: 0.05, bump: 0.00020, coat: 0.30, coatRough: 0.15, rough: 0.55, sss: 0.45, tint: 0xf0b8a0, cav: 0.45, sheen: 0.30 },
  'o-pericardium': { color: 0xe6dccb, freq: 160, amp: 0.05, bump: 0.00020, coat: 0.65, coatRough: 0.06, rough: 0.40, sss: 0.20, tint: 0xf0e0d0, cav: 0.40, sheen: 0.20 },
  baco:       { tex: 'carne', texScale: 18, texBump: 0.40, texColor: 0.5, veins: 0.15, color: 0x5a1a24, freq: 260, amp: 0.08, bump: 0.00020, coat: 0.40, coatRough: 0.08, rough: 0.45, sss: 0.22, tint: 0x9a2a3a, cav: 0.50, sheen: 0.25 },
  rins:       { tex: 'carne', texScale: 18, texBump: 0.45, texColor: 0.5, color: 0x6e2723, freq: 240, amp: 0.10, bump: 0.00025, coat: 0.40, coatRough: 0.08, rough: 0.45, sss: 0.22, tint: 0xb03a2e, cav: 0.55, sheen: 0.25 },
  bexiga:     { color: 0xc89c7c, freq: 200, amp: 0.10, bump: 0.00035, coat: 0.35, coatRough: 0.10, rough: 0.50, sss: 0.28, tint: 0xe8a07a, cav: 0.50, sheen: 0.35 },
  pancreas:   { color: 0xcd9f6a, freq: 380, amp: 0.20, bump: 0.00070, coat: 0.30, coatRough: 0.12, rough: 0.60, sss: 0.25, tint: 0xe8b070, cav: 0.70, sheen: 0.40 },
  vesicula:   { color: 0x3f6a2e, freq: 200, amp: 0.10, bump: 0.00025, coat: 0.55, coatRough: 0.06, rough: 0.40, sss: 0.25, tint: 0x80b060, cav: 0.45, sheen: 0.20 },
  olhos:      { color: 0xeee8de, freq: 120, amp: 0.04, bump: 0.00010, coat: 0.90, coatRough: 0.04, rough: 0.30, sss: 0.15, tint: 0xf0c0b0, cav: 0.30, sheen: 0.10, vessels: 0.25 },
  'glandulas-endocrinas': { color: 0x9e4634, freq: 320, amp: 0.16, bump: 0.00055, coat: 0.30, coatRough: 0.12, rough: 0.55, sss: 0.25, tint: 0xd8603e, cav: 0.60, sheen: 0.35 },
  'glandulas-salivares':  { color: 0xc8936f, freq: 380, amp: 0.20, bump: 0.00070, coat: 0.30, coatRough: 0.12, rough: 0.60, sss: 0.25, tint: 0xe8a07a, cav: 0.70, sheen: 0.40 },
  boca:       { color: 0xb45a5c, freq: 420, amp: 0.16, bump: 0.00070, coat: 0.45, coatRough: 0.08, rough: 0.50, sss: 0.30, tint: 0xe07070, cav: 0.60, sheen: 0.40 },
  'faringe-laringe': { color: 0xb8706a, freq: 260, amp: 0.12, bump: 0.00045, coat: 0.40, coatRough: 0.08, rough: 0.50, sss: 0.28, tint: 0xe07a70, cav: 0.60, sheen: 0.35 },
  // sistema nervoso: substância branca mais clara, núcleos mais escuros (cinzenta), ventrículos com líquor
  'substancia-branca': { veins: 0.25, veinScale: 9, color: 0xe2d2c6, freq: 260, amp: 0.05, bump: 0.00020, coat: 0.30, coatRough: 0.12, rough: 0.55, sss: 0.22, tint: 0xf0c0b0, cav: 0.60, sheen: 0.30 },
  'nucleos-da-base':   { color: 0x9a7470, freq: 300, amp: 0.08, bump: 0.00025, coat: 0.30, coatRough: 0.12, rough: 0.55, sss: 0.25, tint: 0xd08078, cav: 0.60, sheen: 0.30 },
  'medula-espinal':    { color: 0xdccabe, freq: 240, amp: 0.05, bump: 0.00020, coat: 0.30, coatRough: 0.12, rough: 0.55, sss: 0.22, tint: 0xf0c0b0, cav: 0.55, sheen: 0.30 },
  ventriculos:         { color: 0x86a9c4, freq: 200, amp: 0.05, bump: 0.00015, coat: 0.60, coatRough: 0.06, rough: 0.40, sss: 0.30, tint: 0xa8d0f0, cav: 0.40, sheen: 0.15 },
  'aparelho-lacrimal': { color: 0xc89a8a, freq: 300, amp: 0.12, bump: 0.00040, coat: 0.40, coatRough: 0.08, rough: 0.50, sss: 0.28, tint: 0xe8a090, cav: 0.55, sheen: 0.35 },
  orelha:              { color: 0xd8c8b0, freq: 220, amp: 0.06, bump: 0.00020, coat: 0.40, coatRough: 0.10, rough: 0.50, sss: 0.20, tint: 0xf0d0b0, cav: 0.55, sheen: 0.25 },
  'cavidade-nasal':    { color: 0xc07872, freq: 300, amp: 0.12, bump: 0.00045, coat: 0.45, coatRough: 0.08, rough: 0.50, sss: 0.30, tint: 0xe07a70, cav: 0.65, sheen: 0.35 },
  'cartilagens-laringe': { color: 0xd8d6cc, freq: 160, amp: 0.05, bump: 0.00015, coat: 0.45, coatRough: 0.10, rough: 0.45, sss: 0.30, tint: 0xd8e0f0, cav: 0.45, sheen: 0.15 },
  'cartilagens-nariz':   { color: 0xd8d6cc, freq: 160, amp: 0.05, bump: 0.00015, coat: 0.45, coatRough: 0.10, rough: 0.45, sss: 0.30, tint: 0xd8e0f0, cav: 0.45, sheen: 0.15 },
  genitais:   { color: 0xb87a72, freq: 220, amp: 0.12, bump: 0.00040, coat: 0.35, coatRough: 0.10, rough: 0.50, sss: 0.28, tint: 0xe08a7a, cav: 0.55, sheen: 0.35 },
};

const f = (x) => x.toFixed(6);
const rgb = (hex) => { const c = new THREE.Color(hex); return `vec3(${f(c.r)}, ${f(c.g)}, ${f(c.b)})`; };

// Texturas reais (CC0), aplicadas por projeção nos 3 eixos (os modelos não têm mapa UV)
const TEXTURES = {};
export function loadOrganTextures() {
  const loader = new THREE.TextureLoader();
  const load = (url) => { const t = loader.load(url); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
  // luminância média da textura de cor (para usar só a variação, não a cor dela)
  const avgOf = (tex, holder) => { const img = tex.image; const c = document.createElement('canvas'); c.width = c.height = 16;
    const g = c.getContext('2d'); g.drawImage(img, 0, 0, 16, 16); const d = g.getImageData(0, 0, 16, 16).data; let s = 0;
    for (let i = 0; i < d.length; i += 4) s += (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255; holder.value = s / 256; };
  const set = (name, withColor) => {
    const T = { normal: load(`textures/${name}-normal.jpg`), height: load(`textures/${name}-altura.jpg`), avg: { value: 0.5 } };
    if (withColor) { T.color = loader.load(`textures/${name}-cor.jpg`, (t) => avgOf(t, T.avg)); T.color.wrapS = T.color.wrapT = THREE.RepeatWrapping; T.color.colorSpace = THREE.SRGBColorSpace; }
    TEXTURES[name] = T;
  };
  set('esponja', false);   // ambientCG Sponge001 (CC0)
  set('intestino', true);  // TextureCan Others 0001 (CC0)
  set('carne', true);      // TextureCan Food 0012 (CC0)
  TEXTURES.veias = { height: load('textures/veias-altura.jpg') }; // TextureCan Plants 0007 (CC0)
}

// estruturas separadas (órgãos da cabeça e sistema nervoso) usam o visual da sua região
const REGION_LOOK = {
  'lobo-frontal': 'encefalo', 'lobo-parietal': 'encefalo', 'lobo-temporal': 'encefalo', 'lobo-occipital': 'encefalo',
  insula: 'encefalo', 'sistema-limbico': 'encefalo', diencefalo: 'encefalo', 'tronco-encefalico': 'encefalo', cerebelo: 'encefalo',
};
export function applyOrganLook(material, id, region) {
  if (material.userData.organLook) return;
  material.userData.organLook = true;
  const key = PRESETS[id] ? id : PRESETS[region] ? region : REGION_LOOK[region];
  const p = { ...PRESETS.default, ...(PRESETS[key] || {}) };
  const tex = p.tex && TEXTURES[p.tex];
  if (p.color != null) material.color.setHex(p.color);
  material.userData.baseColor = material.color.getHex(); // cor que a seleção devolve ao desmarcar
  // Tecido vivo reflete pouca luz: fosco, com só um leve toque úmido (antes parecia plástico)
  material.roughness = Math.min(0.85, p.rough + 0.2);
  material.envMapIntensity = 0.22;
  if ('specularIntensity' in material) material.specularIntensity = 0.35; // reflexo base bem menor que o de plástico
  if ('clearcoat' in material) {
    material.clearcoat = p.coat * 0.2; material.clearcoatRoughness = Math.max(0.4, p.coatRough);
    material.sheen = p.sheen * 0.6; material.sheenRoughness = 0.6;
    material.sheenColor = new THREE.Color(p.tint); // penugem na cor do tecido (sem clarear)
  }

  material.onBeforeCompile = (shader) => {
    const useColor = !!(tex && tex.color && p.texColor), veins = p.veins && TEXTURES.veias;
    if (tex) { shader.uniforms.tN = { value: tex.normal }; shader.uniforms.tH = { value: tex.height }; }
    if (useColor) { shader.uniforms.tC = { value: tex.color }; shader.uniforms.tCAvg = tex.avg; }
    if (veins) shader.uniforms.tV = { value: TEXTURES.veias.height };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float cavity;\nvarying vec3 vOrgPos;\nvarying vec3 vWN;\nvarying float vCav;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOrgPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWN = normalize(mat3(modelMatrix) * objectNormal);\nvCav = cavity;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vOrgPos; varying vec3 vWN; varying float vCav;
        float gOrgH;
        vec3 triW(vec3 n) { vec3 w = pow(abs(n), vec3(4.0)); return w / (w.x + w.y + w.z); }
        vec3 triT(sampler2D t, vec3 p, vec3 n, float s) { vec3 w = triW(n);
          return texture2D(t, p.zy * s).rgb * w.x + texture2D(t, p.xz * s).rgb * w.y + texture2D(t, p.xy * s).rgb * w.z; }
        ${useColor ? 'uniform sampler2D tC; uniform float tCAvg;' : ''}
        ${veins ? 'uniform sampler2D tV;' : ''}
        ${tex ? `
        uniform sampler2D tN; uniform sampler2D tH;
        float triH(vec3 p, vec3 n) { vec3 w = triW(n); float s = ${f(p.texScale)};
          return texture2D(tH, p.zy * s).r * w.x + texture2D(tH, p.xz * s).r * w.y + texture2D(tH, p.xy * s).r * w.z; }
        vec3 triN(vec3 p, vec3 n) { vec3 w = triW(n); float s = ${f(p.texScale)};
          vec3 tx = texture2D(tN, p.zy * s).xyz * 2.0 - 1.0, ty = texture2D(tN, p.xz * s).xyz * 2.0 - 1.0, tz = texture2D(tN, p.xy * s).xyz * 2.0 - 1.0;
          tx = vec3(tx.xy + n.zy, abs(tx.z) * n.x); ty = vec3(ty.xy + n.xz, abs(ty.z) * n.y); tz = vec3(tz.xy + n.xy, abs(tz.z) * n.z);
          return normalize(tx.zyx * w.x + ty.xzy * w.y + tz.xyz * w.z); }` : ''}
        float oHash(vec3 q) { q = fract(q * 0.3183099 + 0.1); q *= 17.0; return fract(q.x * q.y * q.z * (q.x + q.y + q.z)); }
        float oNoise(vec3 x) {
          vec3 i = floor(x), g = fract(x); g = g * g * (3.0 - 2.0 * g);
          return mix(mix(mix(oHash(i), oHash(i + vec3(1,0,0)), g.x), mix(oHash(i + vec3(0,1,0)), oHash(i + vec3(1,1,0)), g.x), g.y),
                     mix(mix(oHash(i + vec3(0,0,1)), oHash(i + vec3(1,0,1)), g.x), mix(oHash(i + vec3(0,1,1)), oHash(i + vec3(1,1,1)), g.x), g.y), g.z);
        }
        float oFbm(vec3 x) { return 0.5 * oNoise(x) + 0.25 * oNoise(x * 2.03) + 0.125 * oNoise(x * 4.01) + 0.0625 * oNoise(x * 8.07); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec3 q = vOrgPos * ${f(p.freq)};
          float n = oFbm(q);
          ${tex ? `n = mix(n, triH(vOrgPos, normalize(vWN)), 0.8); // relevo real da textura` : ''}
          float big = oFbm(vOrgPos * ${f(p.freq * 0.12)} + 7.0);
          gOrgH = n;
          vec3 col = diffuseColor.rgb * mix(${f(1 - p.amp)}, ${f(1 + p.amp)}, n) * mix(0.95, 1.04, big);
          ${p.spots ? `float sp = smoothstep(0.62, 0.8, oNoise(q * 0.5 + 3.0)); col = mix(col, col * vec3(0.45, 0.38, 0.42), sp * ${f(p.spots)});` : ''}
          ${useColor ? `{ // variação de cor da textura real (só o claro/escuro, não a cor dela)
            float lum = dot(triT(tC, vOrgPos, normalize(vWN), ${f(p.texScale)}), vec3(0.299, 0.587, 0.114)) / max(tCAvg, 0.05);
            col *= mix(1.0, clamp(lum, 0.45, 1.7), ${f(p.texColor)});
          }` : ''}
          ${veins ? `{ // vasinhos (padrão real de nervuras)
            float vh = triT(tV, vOrgPos, normalize(vWN), ${f(p.veinScale || 7)}).r;
            col = mix(col, col * vec3(0.55, 0.12, 0.14), smoothstep(0.58, 0.85, vh) * ${f(p.veins)});
          }` : ''}
          ${p.vessels ? `float vl = 1.0 - smoothstep(0.0, 0.03, abs(oFbm(vOrgPos * ${f(p.freq * 0.25)}) - 0.47)); col = mix(col, vec3(0.42, 0.05, 0.07), vl * ${f(p.vessels)});` : ''}
          float cav = clamp(vCav, 0.0, 1.0);
          ${p.fat ? `col = mix(col, ${rgb(p.fat)} * mix(0.9, 1.05, n), smoothstep(0.15, 0.55, cav));` : `col *= mix(1.0, ${f(1 - p.cav)}, cav); col = mix(col, col * vec3(0.85, 0.6, 0.6), cav * 0.5);`}
          diffuseColor.rgb = col;
        }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec3 dpdx = dFdx(-vViewPosition), dpdy = dFdy(-vViewPosition);
          float hx = dFdx(gOrgH), hy = dFdy(gOrgH);
          vec3 r1 = cross(dpdy, normal), r2 = cross(normal, dpdx);
          float det = dot(dpdx, r1);
          normal = normalize(abs(det) * normal - sign(det) * (hx * r1 + hy * r2) * ${f(tex ? p.bump * 0.3 : p.bump)});
          ${tex ? `{ // relevo da textura real (projeção nos 3 eixos)
            vec3 tn = normalize((viewMatrix * vec4(triN(vOrgPos, normalize(vWN)), 0.0)).xyz);
            if (dot(tn, normal) < 0.0) tn = -tn;
            normal = normalize(mix(normal, tn, ${f(p.texBump)}));
          }` : ''}
        }`)
      .replace('#include <dithering_fragment>', `
        {
          float rim = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 2.5);
          gl_FragColor.rgb += ${rgb(p.tint)} * rim * ${f(p.sss)} * (1.0 - 0.7 * clamp(vCav, 0.0, 1.0));
        }
        #include <dithering_fragment>`);
  };
  material.needsUpdate = true;
}
