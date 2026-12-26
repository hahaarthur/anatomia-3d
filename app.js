import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SYSTEMS, buildParts, REGION_LABELS, BODY_AREAS, AREA_OF_REGION, regionShort } from './anatomy.js';
import { prepareMuscleGeometry, applyMuscleMaterial } from './muscle-look.js';
import { createLandmarks } from './landmarks.js';
import { createQuiz } from './quiz.js';
import { createRefino } from './refino.js';
import { FICHAS, CAMPOS, territorio, pronto as fichasProntas } from './fichas.js';
const refino = createRefino(); // malha mais lisa só na peça em foco
let refinoTimer = 0;
import { computeBoundsTree, acceleratedRaycast } from 'three-mesh-bvh';
// Estrutura de busca (BVH): clique, passar do mouse e "tem osso na frente?" ficam milhares de vezes mais leves
THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;
const bvhQueue = [];
function buildBvhLater(geom) { bvhQueue.push(geom); if (bvhQueue.length === 1) setTimeout(stepBvh, 50); }
function stepBvh() { // uma malha por vez, sem travar a tela
  const g = bvhQueue.shift(); if (g && !g.boundsTree) { try { g.computeBoundsTree(); } catch (e) { console.warn('BVH', e); } }
  if (bvhQueue.length) setTimeout(stepBvh, 16);
}
import { applyOrganLook, prepareCavity, loadOrganTextures } from './organ-look.js';
import { prepareBoneCurvature, applyBoneMaterial } from './bone-look.js';
loadOrganTextures();

const $ = (s) => document.querySelector(s);
const canvas = $('#scene');
const viewport = $('.viewport');

// ---------- Cena 3D ----------
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.95;
renderer.localClippingEnabled = true; // usado para esconder o osso do outro lado no modo acidentes

const scene = new THREE.Scene();
// Iluminação de estúdio (reflexos suaves vindos de todas as direções) - dá volume real às superfícies
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
const camera = new THREE.PerspectiveCamera(38, 1, 0.01, 50);
const HOME = { pos: new THREE.Vector3(0, 1.05, 3.4), target: new THREE.Vector3(0, 0.92, 0) };
camera.position.copy(HOME.pos);

const controls = new OrbitControls(camera, canvas);
controls.target.copy(HOME.target);
controls.enableDamping = true;
controls.minDistance = 0.25;
controls.maxDistance = 7;
controls.update();

// As luzes andam junto com a câmera: o lado que está sendo visto fica sempre iluminado
// (antes, olhando por trás ou por baixo, o osso ficava na sombra). A luz principal vem de cima e
// de lado, meio rasante, para marcar relevos, fissuras e acidentes ósseos.
scene.add(new THREE.HemisphereLight(0xffffff, 0x2a3440, 0.3));
scene.add(camera);
const lightAim = new THREE.Object3D(); lightAim.position.set(0, 0, -1); camera.add(lightAim);
const key = new THREE.DirectionalLight(0xfff4e6, 1.9);
key.position.set(-1.1, 1.4, 0.6); key.target = lightAim; camera.add(key);
const fill = new THREE.DirectionalLight(0xdfe8ff, 0.45);
fill.position.set(1.4, -0.3, 0.8); fill.target = lightAim; camera.add(fill);
const rim = new THREE.DirectionalLight(0x9fc4ff, 0.7);
rim.position.set(0.6, 1, -1.2); rim.target = lightAim; camera.add(rim);
const floor = new THREE.Mesh(
  new THREE.CircleGeometry(0.55, 48),
  new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

// estruturas individuais (cada artéria e veia) vêm de um arquivo de dados
const extraParts = await fetch('models/parts-extra.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
const parts = buildParts(extraParts);
parts.forEach((p) => scene.add(p.group));
const sysById = Object.fromEntries(SYSTEMS.map((s) => [s.id, s]));
// profundidade de cada músculo (1 = mais superficial), calculada descascando o modelo de fora para dentro
const CAMADAS = await fetch('models/camadas.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
for (const p of parts) if (p.system === 'musculos') p.camada = CAMADAS[p.id] || 1;
const MAX_CAMADA = Math.max(1, ...Object.values(CAMADAS));
if (new URLSearchParams(location.search).has('debug')) window.__dbg = { THREE, scene, camera, controls, parts, renderer, get state() { return state; }, get quiz() { return quiz; }, openPart: (id) => openPart(parts.find((p) => p.id === id)) };

const state = {
  layers: Object.fromEntries(SYSTEMS.map((s) => [s.id, { visible: s.visible, opacity: s.opacity }])),
  selected: null,
  hovered: null,
  isolated: null,
  ghost: false, // modo foco: a estrutura escolhida inteira e o resto translúcido em volta
  tirar: 0, // camadas de músculos retiradas (0 = todas à mostra; 1 = sem a mais superficial...)
  terr: null, // território de um nervo/artéria: { de: estrutura, set: músculos que ela supre }
  mode: 'explore',
  anim: null,
};

// ---------- Modelos reais (BodyParts3D), um arquivo por camada ----------
// Cada camada só é baixada quando fica visível. As malhas substituem as formas provisórias,
// casando pelo nome (id da estrutura).
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); // modelos comprimidos (meshopt)
// camadas formadas por mais de um arquivo
const LAYER_FILES = {};
const layerLoads = {};
const layerDone = {};
let pendingLoads = 0;
const loadingEl = $('#loading');

function ensureLayer(sys) {
  if (layerLoads[sys]) return layerLoads[sys];
  pendingLoads++;
  loadingEl.hidden = false;
  const label = sysById[sys].label.toLowerCase();
  loadingEl.textContent = `Carregando ${label}…`;
  layerLoads[sys] = new Promise((resolve) => {
    const finish = (ok) => {
      layerDone[sys] = true;
      if (--pendingLoads === 0) loadingEl.hidden = true;
      applyLayers();
      paint();
      renderList();
      resolve(ok);
    };
    const files = LAYER_FILES[sys] || [sys];
    const loaded = [];
    const onFile = (gltf) => {
      loaded.push(gltf);
      if (loaded.length < files.length) return;
      {
        for (const p of parts) {
          if (p.system !== sys) continue;
          const node = loaded.map((g) => g.scene.getObjectByName(p.id)).find(Boolean);
          if (!node) continue;
          p.group.clear();
          node.removeFromParent();
          node.traverse((c) => {
            if (!c.isMesh) return;
            c.geometry.computeVertexNormals();
            buildBvhLater(c.geometry);
            if (p.system === 'musculos') { prepareMuscleGeometry(c.geometry); applyMuscleMaterial(p.material); }
            if (p.system === 'orgaos') { prepareCavity(c.geometry); applyOrganLook(p.material, p.id, p.region); }
            if (p.system === 'esqueleto') { prepareBoneCurvature(c.geometry, c.scale.x); applyBoneMaterial(p.material); }
            c.material = p.material;
            c.userData.part = p;
            if (p.system === 'pele') c.renderOrder = 2;
          });
          p.group.add(node);
          p.real = true;
        }
        finish(true);
      }
    };
    const progress = {};
    for (const f of files) {
      loader.load(
        `models/${f}.glb`,
        onFile,
        (e) => {
          if (!e.total) return;
          progress[f] = [e.loaded, e.total];
          const [l, t] = Object.values(progress).reduce((a, b) => [a[0] + b[0], a[1] + b[1]], [0, 0]);
          loadingEl.textContent = `Carregando ${label}… ${Math.round((l / t) * 100)}%`;
        },
        (err) => { console.error(err); onFile({ scene: new THREE.Group() }); }
      );
    }
  });
  return layerLoads[sys];
}

// ---------- Camadas e destaque ----------
// Modo foco: o que está em volta fica com esta opacidade (dá para ver onde a estrutura está e o que tem perto)
const GHOST_OPACITY = 0.08; // baixo porque várias camadas translúcidas se somam na frente
const focusing = () => state.ghost && !!state.selected && !state.isolated;
function applyLayers() {
  if (!state.terr && !$('#traj-ctl').hidden) { $('#traj-ctl').hidden = true; $('#btn-traj').setAttribute('aria-pressed', 'false'); } // saiu do trajeto por outro caminho
  for (const s of SYSTEMS) if (state.layers[s.id].visible || state.isolated?.system === s.id) ensureLayer(s.id);
  const T = state.isolated || state.quizSet ? null : state.terr;
  const focus = focusing();
  for (const p of parts) {
    const L = state.layers[p.system];
    const isSel = p === state.selected;
    const descascado = p.system === 'musculos' && p.camada <= state.tirar; // camada de fora retirada
    // quiz: só o conjunto escolhido para a pergunta (sem o órgão inteiro cobrindo a divisão perguntada, etc.)
    p.group.visible = state.isolated ? p === state.isolated : state.quizSet ? (state.quizSet.has(p) && !state.quizGhost?.has(p)) || isSel : T ? T.set.has(p) || p === T.de || isSel || p.system === 'esqueleto' : (L.visible && !descascado) || (focus && isSel);
    let op = state.isolated ? 1 : L.opacity;
    if (T) op = p.system === 'esqueleto' && !isSel && p !== T.de ? 0.2 : 1; // o esqueleto fica de referência, apagado
    if (focus) op = isSel ? 1 : Math.min(op, state.quizSet ? 0.2 : GHOST_OPACITY); // quiz: pouca coisa em volta, pode ser mais visível
    // quiz: nada translúcido (órgão transparente fica ilegível); o que tapa some em vez de ficar fantasma
    const changed = p.material.opacity !== op || p.material.transparent !== op < 1;
    p.material.opacity = op;
    p.material.transparent = op < 1;
    p.material.depthWrite = op >= 0.6;
    if (changed) p.material.needsUpdate = true;
  }
  $('#show-all').hidden = !state.isolated && !focus && !T;
  // peça em foco/isolada: malha lisa. Roda quando a câmera para (no celular leva um instante; assim não engasga a animação)
  const quer = [state.isolated, focus ? state.selected : null];
  clearTimeout(refinoTimer); refinoTimer = setTimeout(() => refino.focar(quer), state.anim ? 760 : 30);
}

// cor de seleção: ciano elétrico, que se destaca de músculo (vermelho), osso (marfim), nervo (amarelo) e órgãos
const SELECT_COLOR = 0x00e5ff;
const QUIZ_TINT = new THREE.Color(SELECT_COLOR);
function paint() {
  for (const p of parts) {
    const sel = p === state.selected && p !== state.lmPart; // no modo acidentes o osso fica na cor normal
    const m = p.material;
    if (m.userData.baseColor === undefined) m.userData.baseColor = m.color.getHex();
    m.color.setHex(sel ? SELECT_COLOR : m.userData.baseColor); // pinta a estrutura toda (não só soma brilho)
    m.emissive.setHex(sel ? SELECT_COLOR : p === state.hovered ? 0x2a2a2a : 0x000000);
    m.emissiveIntensity = sel ? 0.35 : 1; // o brilho da seleção pulsa no loop (tick)
    // quiz: ciano mais suave (mistura com a cor de verdade e quase sem brilho), para o relevo da estrutura aparecer
    if (sel && state.mode === 'quiz') { m.color.setHex(m.userData.baseColor).lerp(QUIZ_TINT, 0.5); m.emissive.setHex(0x0099aa); m.emissiveIntensity = 0.12; }
  }
}

function flash(p, color, ms = 800) {
  p.material.emissive.setHex(color);
  p.material.emissiveIntensity = 0.7;
  setTimeout(paint, ms);
}

const isPickable = (p) => p.group.visible && p.material.opacity >= 0.3;

// ---------- Clique / toque ----------
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
function pick(x, y) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObjects(parts.map((p) => p.group), true);
  // no modo foco, as estruturas translúcidas em volta também respondem ao toque (para explorar a vizinhança),
  // mas a escolhida tem prioridade mesmo estando atrás delas
  if (focusing()) {
    let first = null;
    for (const h of hits) {
      const p = h.object.userData.part; if (!p || !p.group.visible) continue;
      if (p === state.selected) return p;
      first ??= p;
    }
    return first;
  }
  for (const h of hits) {
    const p = h.object.userData.part;
    if (p && isPickable(p)) return p;
  }
  return null;
}

let down = null;
canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
canvas.addEventListener('pointerup', (e) => {
  if (!down) return;
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
  down = null;
  if (moved > 6) return; // foi arrasto, não clique
  const p = pick(e.clientX, e.clientY);
  if (state.mode === 'quiz') quiz.tocar(p, e);
  else select(p);
});

const tip = $('#tooltip');
let hoverQueued = null;
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse' || e.buttons) { tip.hidden = true; return; }
  hoverQueued = e;
});
canvas.addEventListener('pointerleave', () => { hoverQueued = null; state.hovered = null; tip.hidden = true; paint(); });

let lastHover = 0;
function processHover() {
  if (!hoverQueued || performance.now() - lastHover < 80) return;
  lastHover = performance.now();
  const e = hoverQueued;
  hoverQueued = null;
  const p = pick(e.clientX, e.clientY);
  if (p !== state.hovered) { state.hovered = p; paint(); }
  canvas.style.cursor = p ? 'pointer' : 'grab';
  if (p && state.mode !== 'quiz') {
    const r = viewport.getBoundingClientRect();
    tip.textContent = p.name;
    tip.style.left = `${e.clientX - r.left}px`;
    tip.style.top = `${e.clientY - r.top}px`;
    tip.hidden = false;
  } else tip.hidden = true;
}

// ---------- Seleção e ficha ----------
// focus: aproxima a câmera e liga o modo foco (resto translúcido)
function select(p, { focus = false } = {}) {
  if (state.lmPart && p !== state.lmPart) stopLandmarks();
  const saiuTerr = state.terr && !(p && (p === state.terr.de || state.terr.set.has(p)));
  if (saiuTerr) state.terr = null;
  const wasGhost = state.ghost;
  state.selected = p;
  if (!p) state.ghost = false;
  else if (focus) state.ghost = true;
  if (p) openGroupsOf(p);
  if (state.ghost || wasGhost || saiuTerr) applyLayers();
  paint();
  renderInfo();
  renderList();
  if (p && focus) focusOn(p);
}

function renderInfo() {
  const p = state.selected;
  const el = $('#info');
  if (!p || state.mode === 'quiz') { el.hidden = true; return; }
  el.hidden = false;
  const sys = sysById[p.system];
  const lm = state.lmItem;
  $('#info-system').textContent = lm ? `Acidente ósseo · ${p.name}` : sys.label;
  $('#info-system').style.setProperty('--swatch', lm ? 'var(--accent)' : sys.swatch);
  $('#info-name').textContent = lm ? lm.info[0] : p.name;
  $('#info-latin').textContent = lm ? lm.info[1] : p.latin;
  $('#info-desc').textContent = lm ? lm.info[2] : p.desc;
  $('#btn-focus').textContent = !lm && focusing() ? 'Tirar foco' : 'Focar'; // liga/desliga o modo foco
  $('#btn-isolate').hidden = !!state.lmPart;
  $('#btn-isolate').textContent = state.isolated === p ? 'Mostrar tudo' : 'Isolar';
  $('#btn-landmarks').hidden = !landmarks.has(p.id);
  $('#btn-landmarks').textContent = lm ? `Voltar: ${p.name}` : state.lmPart ? 'Esconder acidentes' : 'Acidentes ósseos';
  el.classList.toggle('compact', !!state.lmPart && !lm); // com os acidentes na tela, a ficha do osso encolhe
  const bilateral = !!state.lmPart && !lm && landmarks.side !== 'all' && landmarks.hasBothSides();
  $('#btn-side').hidden = !bilateral;
  if (bilateral) $('#btn-side').textContent = landmarks.side === 'r' ? 'Ver lado esquerdo' : 'Ver lado direito';
  renderFicha(p, lm);
}

// ---------- Acidentes ósseos ----------
const landmarks = createLandmarks({
  scene, camera, viewport,
  onPick: (item) => { state.lmItem = item; renderInfo(); },
  reservedBottom: () => { // espaço ocupado pela ficha no rodapé
    const el = $('#info'); if (el.hidden) return 0;
    const v = viewport.getBoundingClientRect(), r = el.getBoundingClientRect();
    return r.top > v.top + v.height / 2 ? v.bottom - r.top + 6 : 0;
  },
});
landmarks.ready.then(renderInfo);

// ossos no centro do corpo: mostrados inteiros (sem corte nem botão de lado)
const MIDLINE_BONES = new Set(['osso-frontal', 'osso-occipital', 'osso-esfenoide', 'osso-etmoide', 'vomer', 'mandibula', 'hioide', 'dentes',
  'atlas', 'axis', 'sacro', 'coccix', 'manubrio', 'corpo-esterno', 'processo-xifoide', ...['c3', 'c4', 'c5', 'c6', 'c7'].map((v) => 'vertebra-' + v),
  ...Array.from({ length: 12 }, (_, i) => 'vertebra-t' + (i + 1)), ...Array.from({ length: 5 }, (_, i) => 'vertebra-l' + (i + 1))]);
async function startLandmarks(p) {
  state.lmPart = p; state.lmItem = null;
  state.isolated = p; applyLayers(); // osso sozinho para enxergar os pontos
  const s = MIDLINE_BONES.has(p.id) ? 'all' : 'r'; // osso do centro do corpo: inteiro, todos os pontos
  await landmarks.show(p, s);
  showSide(s);
  paint();
  renderInfo();
}

// Mostra um lado só: esconde a metade do outro lado (corte em x = 0) e enquadra o osso escolhido
function showSide(s) {
  const p = state.lmPart; if (!p) return;
  landmarks.setSide(s);
  const bilateral = s !== 'all' && landmarks.hasBothSides();
  p.material.clippingPlanes = bilateral ? [new THREE.Plane(new THREE.Vector3(s === 'r' ? -1 : 1, 0, 0), 0)] : [];
  p.material.needsUpdate = true;
  const b = landmarks.sideBox(s), c = b.getCenter(new THREE.Vector3()), size = b.getSize(new THREE.Vector3());
  const h = Math.max(size.y, size.x * 1.6);
  animateTo(c.clone().add(new THREE.Vector3(0, 0, h / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) * 1.25)), c);
  renderInfo();
}
$('#btn-side').addEventListener('click', () => showSide(landmarks.side === 'r' ? 'l' : 'r'));
function clearClipping(p) { if (p && p.material.clippingPlanes?.length) { p.material.clippingPlanes = []; p.material.needsUpdate = true; } }
{
}
function stopLandmarks() {
  if (!state.lmPart) return;
  clearClipping(state.lmPart);
  landmarks.hide();
  if (state.isolated === state.lmPart) state.isolated = null;
  state.lmPart = null; state.lmItem = null;
  applyLayers();
  paint();
}
$('#btn-landmarks').addEventListener('click', () => {
  const p = state.selected; if (!p) return;
  if (state.lmItem) { landmarks.select(null); state.lmItem = null; renderInfo(); return; } // volta para a ficha do osso
  if (state.lmPart) stopLandmarks(); else startLandmarks(p);
  renderInfo();
});

function revealPart(p) {
  const L = state.layers[p.system];
  if (!L.visible || L.opacity < 0.3) {
    L.visible = true;
    if (L.opacity < 0.3) L.opacity = 1;
    renderLayers();
    applyLayers();
  }
}

// ---------- Câmera ----------
function focusOn(p) {
  const was = p.group.visible;
  p.group.visible = true;
  const box = new THREE.Box3().setFromObject(p.group);
  p.group.visible = was;
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3()).length();
  const dir = camera.position.clone().sub(controls.target).normalize();
  const dist = THREE.MathUtils.clamp(size * 1.5 + 0.15, 0.3, 4); // estruturas pequenas: chega bem perto
  animateTo(center.clone().add(dir.multiplyScalar(dist)), center);
}

// enquadra a região da estrutura (para "onde fica?": mostra a vizinhança, sem entregar o lugar exato)
function frameRegion(p) {
  const box = new THREE.Box3();
  for (const q of parts) if (q.region === p.region && q.system === p.system && q.real) box.expandByObject(q.group);
  if (box.isEmpty()) box.setFromObject(p.group);
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3()).length();
  const dir = camera.position.clone().sub(controls.target).normalize();
  animateTo(center.clone().add(dir.multiplyScalar(THREE.MathUtils.clamp(size * 1.2 + 0.25, 0.45, 4))), center);
}

// ---------- Câmera do quiz ----------
// caixa de cada estrutura (os modelos não se mexem: calcula uma vez, depois de carregados)
function boxOf(p) {
  if (p._box) return p._box;
  const was = p.group.visible; p.group.visible = true;
  const b = new THREE.Box3().setFromObject(p.group); p.group.visible = was;
  if (!b.isEmpty() && p.real) p._box = b;
  return b;
}
// Escolhe de que lado olhar: testa direções em volta (e uma de cima) e fica com a que enxerga mais
// pontos da estrutura sem nada visível na frente. Empate: prefere a frente.
const DIRS = [[0, 0, 1], [0.7, 0, 0.7], [-0.7, 0, 0.7], [1, 0, 0], [-1, 0, 0], [0.7, 0, -0.7], [-0.7, 0, -0.7], [0, 0, -1], [0, 0.8, 0.6]]
  .map((d) => new THREE.Vector3(...d).add(new THREE.Vector3(0, 0.18, 0)).normalize());
function bestView(pontos, alvo) {
  const occ = parts.filter((q) => q.group.visible && q !== alvo && q.material.opacity >= 0.3).map((q) => q.group);
  const rc = new THREE.Raycaster(); rc.firstHitOnly = true;
  let best = DIRS[0], bestScore = -1;
  DIRS.forEach((d, i) => {
    let score = 0;
    for (const pt of pontos) {
      rc.set(pt.clone().addScaledVector(d, 2), d.clone().negate()); rc.far = 1.997;
      if (!rc.intersectObjects(occ, true).length) score++;
    }
    score += (i === 0 ? 0.6 : 0) + d.z * 0.3; // empate: de frente
    if (score > bestScore) { bestScore = score; best = d; }
  });
  return best.clone();
}
// pontos da superfície da estrutura (até ~400)
function surfacePoints(p) {
  const out = [];
  p.group.updateWorldMatrix(true, true);
  p.group.traverse((m) => {
    if (!m.isMesh || !m.geometry?.attributes?.position) return;
    const pos = m.geometry.attributes.position, step = Math.max(1, Math.floor(pos.count / 400));
    for (let i = 0; i < pos.count; i += step) out.push(new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld));
  });
  return out.length ? out : [boxOf(p).getCenter(new THREE.Vector3())];
}
// Estruturas pares costumam ser uma peça só com os dois lados (os dois pisiformes, os dois bíceps...).
// Para enquadrar, usa só o lado direito do corpo (x < 0) quando a peça tem as duas metades separadas.
// Guarda só o resultado (par ou não, e a caixa do lado direito), não os pontos.
function lado(p) {
  if (p._lado) return p._lado;
  const b = boxOf(p);
  let paired = false, box = b;
  if (b.min.x < -0.03 && b.max.x > 0.03) {
    const pts = surfacePoints(p);
    paired = !pts.some((v) => Math.abs(v.x) < 0.012);
    if (paired) box = new THREE.Box3().setFromPoints(pts.filter((v) => v.x < 0));
  }
  const r = { paired, box };
  if (p.real && !b.isEmpty()) p._lado = r;
  return r;
}
const isPaired = (p) => lado(p).paired;
const boxLado = (p) => lado(p).box;
function sidePoints(p) { const pts = surfacePoints(p); return isPaired(p) ? pts.filter((v) => v.x < 0) : pts; }
const samplePoints = (p, n = 10) => [...sidePoints(p)].sort(() => Math.random() - 0.5).slice(0, n);
// enquadra uma esfera (centro, raio) na área livre acima do cartão do quiz, olhando de "dir"
function fitSphere(center, radius, dir) {
  const bar = $('#quizbar'), H = viewport.clientHeight, W = viewport.clientWidth;
  const livre = bar.hidden ? H : Math.max(H * 0.35, H - bar.offsetHeight - 14);
  const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const dist = THREE.MathUtils.clamp(radius / Math.min(t * (livre / H), t * (W / H)), controls.minDistance + 0.02, 4);
  animateTo(center.clone().addScaledVector(dir.clone().normalize(), dist), center.clone());
}
// quiz: mostra a estrutura com um pouco de contexto ('qual') ou a região em volta dela ('onde'), pelo melhor lado
function frameQuiz(p, modo = 'qual') {
  const b = boxLado(p), c = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length() / 2;
  const dir = bestView(samplePoints(p), p);
  if (modo === 'qual') return fitSphere(c, Math.max(r * 1.6, 0.05), dir);
  const reg = new THREE.Box3();
  for (const q of parts) if (q.region === p.region && q.system === p.system && q.real && q.group.visible) reg.union(boxLado(q));
  if (reg.isEmpty()) reg.copy(b);
  if (isPaired(p)) reg.max.x = Math.min(reg.max.x, 0.02); // estrutura par: só o lado direito
  // a região, mas sem deixar a estrutura perguntada fora da tela
  const rc = reg.getCenter(new THREE.Vector3()), rr = Math.min(reg.getSize(new THREE.Vector3()).length() / 2, 0.45);
  fitSphere(rc, Math.max(rr, c.distanceTo(rc) + r, 0.14), dir);
}

function animateTo(pos, target) {
  state.anim = { p0: camera.position.clone(), p1: pos, t0: controls.target.clone(), t1: target, start: performance.now(), dur: 700 };
}
controls.addEventListener('start', () => { state.anim = null; });

// ---------- Painel: camadas ----------
function renderLayers() {
  const wrap = $('#layers');
  wrap.innerHTML = '';
  for (const s of SYSTEMS) {
    const L = state.layers[s.id];
    const row = document.createElement('div');
    row.className = 'layer';
    row.innerHTML = `
      <label class="layer-toggle">
        <input type="checkbox" ${L.visible ? 'checked' : ''}>
        <span class="swatch" style="--swatch:${s.swatch}"></span>
        <span>${s.label}</span>
      </label>
      <input type="range" min="0.1" max="1" step="0.05" value="${L.opacity}" aria-label="Opacidade: ${s.label}">`;
    const [cb, range] = row.querySelectorAll('input');
    cb.addEventListener('change', () => {
      L.visible = cb.checked;
      state.isolated = null;
      applyLayers();
      renderInfo();
    });
    range.addEventListener('input', () => {
      L.opacity = +range.value;
      if (!L.visible) { L.visible = true; cb.checked = true; }
      applyLayers();
    });
    wrap.appendChild(row);
    if (s.id === 'musculos' && MAX_CAMADA > 1) wrap.appendChild(camadasRow(cb));
  }
}

// Camadas dos músculos: tira as de fora, uma por vez, para ver as de baixo
const TXT_CAMADA = (k) => (k === 0 ? 'Todas as camadas' : k >= MAX_CAMADA - 1 ? 'Só os mais profundos' : `Sem ${k === 1 ? 'a camada de fora' : `as ${k} camadas de fora`}`);
function camadasRow(cbMusculos) {
  const row = document.createElement('div');
  row.className = 'layer-sub';
  row.innerHTML = `
    <div class="ls-head"><span>Camadas dos músculos</span><span class="ls-txt"></span></div>
    <div class="ls-ctrl">
      <button type="button" class="ls-btn" data-d="-1" aria-label="Voltar uma camada (mais externa)">−</button>
      <input type="range" min="0" max="${MAX_CAMADA - 1}" step="1" value="${state.tirar}" aria-label="Camadas de músculos retiradas">
      <button type="button" class="ls-btn" data-d="1" aria-label="Tirar a camada de fora (mais interna)">+</button>
    </div>`;
  const range = row.querySelector('input'), txt = row.querySelector('.ls-txt');
  const set = (k) => {
    state.tirar = Math.max(0, Math.min(MAX_CAMADA - 1, k));
    range.value = state.tirar; txt.textContent = TXT_CAMADA(state.tirar);
    for (const b of row.querySelectorAll('.ls-btn')) b.disabled = (+b.dataset.d < 0 && state.tirar === 0) || (+b.dataset.d > 0 && state.tirar === MAX_CAMADA - 1);
    if (state.tirar && !state.layers.musculos.visible) { state.layers.musculos.visible = true; cbMusculos.checked = true; }
    state.isolated = null;
    applyLayers(); renderInfo();
  };
  range.addEventListener('input', () => set(+range.value));
  for (const b of row.querySelectorAll('.ls-btn')) b.addEventListener('click', () => set(state.tirar + +b.dataset.d));
  txt.textContent = TXT_CAMADA(state.tirar);
  row.querySelector('[data-d="-1"]').disabled = state.tirar === 0;
  return row;
}

// ---------- Painel: lista e busca ----------
const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
function matches() {
  const q = norm($('#search').value.trim());
  return parts.filter((p) => !q || norm(`${p.name} ${p.latin}`).includes(q));
}

// Lista em árvore recolhível: camada › área do corpo › região › estruturas.
// Fica aberto só o que a pessoa abriu (lembrado no aparelho); na busca, abre tudo o que achou.
const AREA_LABEL = Object.fromEntries([...BODY_AREAS, ['outras', 'Outras']]);
const AREA_ORDER = [...BODY_AREAS.map(([id]) => id), 'outras'];
const areaOf = (p) => (p.region ? AREA_OF_REGION[p.region] || 'varias' : 'outras');
const keysOf = (p) => [p.system, `${p.system}/${areaOf(p)}`, `${p.system}/${areaOf(p)}/${p.region || ''}`];
const openGroups = (() => { try { return new Set(JSON.parse(localStorage.getItem('lista-aberta') || '[]')); } catch { return new Set(); } })();
const saveOpen = () => { try { localStorage.setItem('lista-aberta', JSON.stringify([...openGroups])); } catch { /* sem armazenamento */ } };
function openGroupsOf(p) { for (const k of keysOf(p)) openGroups.add(k); saveOpen(); }

function renderList() {
  const ul = $('#list');
  ul.innerHTML = '';
  const list = matches();
  const searching = !!$('#search').value.trim();
  $('#count').textContent = list.length;
  const head = (key, level, label, n, swatch) => {
    const open = searching || openGroups.has(key);
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `tree-head lvl-${level}` + (open ? ' open' : '');
    b.setAttribute('aria-expanded', open);
    b.innerHTML = `<span class="caret" aria-hidden="true"></span>${swatch ? `<span class="swatch" style="--swatch:${swatch}"></span>` : ''}<span class="th-label"></span><span class="th-count">${n}</span>`;
    b.querySelector('.th-label').textContent = label;
    b.addEventListener('click', () => {
      if (searching) return;
      if (openGroups.has(key)) openGroups.delete(key); else openGroups.add(key);
      saveOpen(); renderList();
    });
    li.appendChild(b); ul.appendChild(li);
    return open;
  };
  const item = (p, s, level) => {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `list-item lvl-${level}` + (p === state.selected ? ' selected' : '');
    b.innerHTML = `<span class="swatch" style="--swatch:${s.swatch}"></span><span class="li-name"></span><span class="li-latin"></span>`;
    b.querySelector('.li-name').textContent = p.name;
    b.querySelector('.li-latin').textContent = p.latin;
    b.addEventListener('click', () => { openPart(p); closeSheet(); });
    li.appendChild(b); ul.appendChild(li);
  };
  const byName = (a, b) => a.name.localeCompare(b.name, 'pt', { numeric: true });
  for (const s of SYSTEMS) {
    // camada ainda não baixada: lista tudo; depois de baixada, só o que tem modelo
    const items = list.filter((p) => p.system === s.id && (p.group.children.length || !layerDone[s.id]));
    if (!items.length) continue;
    if (!head(s.id, 0, s.label, items.length, s.swatch)) continue;
    for (const area of AREA_ORDER) {
      const inArea = items.filter((p) => areaOf(p) === area);
      if (!inArea.length) continue;
      if (!head(`${s.id}/${area}`, 1, AREA_LABEL[area], inArea.length)) continue;
      const regions = [...new Set(inArea.map((p) => p.region || ''))]
        .sort((a, b) => regionShort(REGION_LABELS[a] || '').localeCompare(regionShort(REGION_LABELS[b] || ''), 'pt'));
      if (regions.length === 1) { inArea.sort(byName).forEach((p) => item(p, s, 2)); continue; } // região única: sem mais um nível
      for (const r of regions) {
        const inReg = inArea.filter((p) => (p.region || '') === r);
        if (!head(`${s.id}/${area}/${r}`, 2, regionShort(REGION_LABELS[r] || r || 'Outras'), inReg.length)) continue;
        inReg.sort(byName).forEach((p) => item(p, s, 3));
      }
    }
  }
  if (state.selected !== lastScrolled) { // rola até a estrutura escolhida só quando a escolha muda
    lastScrolled = state.selected;
    ul.querySelector('.list-item.selected')?.scrollIntoView({ block: 'nearest' });
  }
}
let lastScrolled = null;

async function openPart(p) {
  if (state.isolated && state.isolated !== p) { state.isolated = null; applyLayers(); }
  revealPart(p);
  await ensureLayer(p.system); // espera a camada baixar antes de focar
  if (p.group.children.length) select(p, { focus: true });
}

$('#search').addEventListener('input', renderList);
$('#search').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && state.mode === 'explore') {
    const first = matches()[0];
    if (first) { openPart(first); e.target.blur(); }
  }
});

// ---------- Botões ----------
$('#info-close').addEventListener('click', () => select(null));
$('#btn-focus').addEventListener('click', () => {
  if (state.lmItem) { // aproxima do acidente ósseo
    const a = state.lmItem.anchor, dir = camera.position.clone().sub(controls.target).normalize();
    animateTo(a.clone().add(dir.multiplyScalar(0.18)), a.clone());
  } else if (focusing()) { // já em foco: volta à vista normal (resto opaco), mantendo a estrutura escolhida e a câmera
    state.ghost = false; applyLayers(); renderInfo();
  } else if (state.selected) {
    if (!state.lmPart) { state.ghost = true; applyLayers(); }
    focusOn(state.selected);
    renderInfo();
  }
});
$('#btn-isolate').addEventListener('click', () => {
  const p = state.selected;
  if (!p) return;
  state.isolated = state.isolated === p ? null : p;
  applyLayers();
  renderInfo();
  if (state.isolated) focusOn(p);
});
$('#show-all').addEventListener('click', () => { state.isolated = null; state.ghost = false; state.terr = null; applyLayers(); renderInfo(); });
$('#reset-view').addEventListener('click', () => animateTo(HOME.pos.clone(), HOME.target.clone()));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && state.mode === 'explore') select(null); });

const panel = $('#panel');
$('#sheet-toggle').addEventListener('click', () => {
  const open = panel.classList.toggle('open');
  $('#sheet-toggle').setAttribute('aria-expanded', open);
});
function closeSheet() {
  panel.classList.remove('open');
  $('#sheet-toggle').setAttribute('aria-expanded', 'false');
}

// ---------- Ficha de estudo, território e corte ----------
const partById = Object.fromEntries(parts.map((p) => [p.id, p]));
const escH = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const territorioDe = (p) => territorio(p.id).map((id) => partById[id]).filter(Boolean);
fichasProntas.then(() => renderInfo());
// origem/inserção/inervação/ação do músculo, a clínica e atalhos para o nervo e a artéria dele
function renderFicha(p, lm) {
  const det = $('#info-ficha'), f = !lm && !state.lmPart && FICHAS[p.id], terr = lm || state.lmPart ? [] : territorioDe(p);
  $('#btn-terr').hidden = !terr.length;
  $('#btn-terr').textContent = state.terr?.de === p ? 'Sair do território' : `Território (${terr.length})`;
  if (!f) { det.hidden = true; return; }
  const linhas = CAMPOS.filter(([k]) => f[k]).map(([k, r]) => `<dt>${r}</dt><dd>${escH(f[k])}</dd>`).join('');
  const liga = [...new Set([...(f.nn || []), ...(f.vv || [])])].map((id) => partById[id]).filter(Boolean)
    .map((q) => `<button type="button" class="ficha-liga" data-ir="${escH(q.id)}"><i style="background:${sysById[q.system].swatch}"></i>${escH(q.name)}</button>`).join('');
  const html = (linhas ? `<dl>${linhas}</dl>` : '') + (f.s ? `<p><b>Sensibilidade:</b> ${escH(f.s)}</p>` : '')
    + (f.c ? `<p class="ficha-clin"><b>Na clínica:</b> ${escH(f.c)}</p>` : '') + (liga ? `<div class="ficha-ligas">${liga}</div>` : '');
  det.hidden = !html;
  $('#info-ficha-corpo').innerHTML = html;
  det.querySelector('summary').textContent = linhas ? 'Ficha de estudo' : 'Na clínica';
}
{ // a ficha lembra se estava aberta
  const det = $('#info-ficha');
  try { det.open = localStorage.getItem('ficha-aberta') !== '0'; } catch { det.open = true; }
  det.addEventListener('toggle', () => { try { localStorage.setItem('ficha-aberta', det.open ? '1' : '0'); } catch { /* sem armazenamento */ } });
  det.addEventListener('click', (e) => { const b = e.target.closest('[data-ir]'); if (b && partById[b.dataset.ir]) openPart(partById[b.dataset.ir]); });
}
// mostra só o nervo (ou artéria) e os músculos que ele supre, com o esqueleto apagado de referência
async function verTerritorio(p) {
  if (state.terr?.de === p) { state.terr = null; applyLayers(); renderInfo(); return; }
  const lista = territorioDe(p); if (!lista.length) return;
  await Promise.all([ensureLayer('musculos'), ensureLayer(p.system), ensureLayer('esqueleto')]);
  if (state.selected !== p) return; // a pessoa já foi para outra estrutura enquanto baixava
  stopLandmarks();
  state.isolated = null; state.ghost = false; state.terr = { de: p, set: new Set(lista) };
  applyLayers(); paint(); renderInfo();
  const box = new THREE.Box3(); for (const q of [p, ...lista]) if (q.real) box.union(boxOf(q));
  if (!box.isEmpty()) fitSphere(box.getCenter(new THREE.Vector3()), Math.max(box.getSize(new THREE.Vector3()).length() / 2, 0.12), camera.position.clone().sub(controls.target));
}
$('#btn-terr').addEventListener('click', () => { if (state.selected) verTerritorio(state.selected); });

// Corte: um plano (axial, coronal ou sagital) que esconde tudo que está de um lado dele
const corte = { eixo: null, plano: new THREE.Plane(), lim: null };
const EIXO = { axial: 'y', coronal: 'z', sagital: 'x' };
// altura do corte (fração do corpo, dos pés à cabeça) -> região e busca de exames normais
const ALTURAS = [[0.88, 'cabeça', 'normal brain'], [0.81, 'pescoço', 'normal neck CT'], [0.67, 'tórax', 'normal chest CT'], [0.56, 'abdome', 'normal abdomen CT'], [0.46, 'pelve', 'normal pelvis'], [0.26, 'coxa e joelho', 'normal knee MRI'], [0, 'perna e pé', 'normal ankle MRI']];
function ligarCorte(eixo) {
  corte.eixo = eixo;
  $('#corte-ctl').hidden = !eixo;
  $('#btn-corte').setAttribute('aria-pressed', !!eixo); $('#btn-corte').classList.toggle('ligado', !!eixo);
  for (const b of document.querySelectorAll('[data-eixo]')) { b.classList.toggle('on', b.dataset.eixo === eixo); b.setAttribute('aria-pressed', b.dataset.eixo === eixo); }
  if (!eixo) { renderer.clippingPlanes = []; mostrarExame(null); return; }
  if (!corte.lim) { // tamanho do corpo, pelo esqueleto já carregado
    const b = new THREE.Box3(); for (const p of parts) if (p.system === 'esqueleto' && p.real) b.union(boxOf(p));
    if (!b.isEmpty()) corte.lim = b.expandByScalar(0.03);
  }
  const lim = corte.lim || new THREE.Box3(new THREE.Vector3(-0.5, 0, -0.2), new THREE.Vector3(0.5, 1.8, 0.2));
  const a = EIXO[eixo], k = $('#corte-pos').value / 1000;
  corte.plano.normal.set(a === 'x' ? -1 : 0, a === 'y' ? -1 : 0, a === 'z' ? -1 : 0);
  corte.plano.constant = lim.min[a] + (lim.max[a] - lim.min[a]) * k; // fica visível o que está abaixo / atrás / à direita do plano
  // no corte axial, um atalho para exames reais (TC e RM) da mesma altura do corpo, num acervo aberto de radiologia
  const ex = $('#corte-exames'), faixa = eixo === 'axial' && ALTURAS.find(([min]) => k >= min);
  ex.hidden = !faixa;
  if (faixa) { ex.textContent = `Ver TC e RM reais: ${faixa[1]}`; ex.href = `https://radiopaedia.org/search?lang=us&scope=cases&q=${encodeURIComponent(faixa[2])}`; }
  mostrarExame(eixo === 'axial' ? k : null);
  renderer.clippingPlanes = [corte.plano];
}
// Exames reais na altura do corte axial: cortes de TC (corpo) e RM (cabeça) do Visible Human Project, reduzidos em exames/.
// O número de cada corte é a posição em mm ao longo do corpo (1012 no topo da cabeça, 2893 nos pés).
const EX = {
  ct: [1020, 1040, 1060, 1080, 1100, 1120, 1140, 1160, 1180, 1201, 1219, 1240, 1261, 1279, 1300, 1321, 1339, 1360, 1381, 1399, 1420, 1441, 1460, 1481, 1500, 1521, 1539, 1560, 1581, 1599, 1620, 1641, 1659, 1680, 1701, 1719, 1740, 1761, 1779, 1800, 1821, 1839, 1861, 1879, 1900, 1921, 1939, 1958, 1978, 1998, 2018, 2038, 2058, 2078, 2098, 2118, 2138, 2158, 2178, 2198, 2218, 2238, 2258, 2688, 2713, 2738, 2763, 2788, 2813, 2838, 2863, 2888],
  rm: Array.from({ length: 17 }, (_, i) => 1005 + i * 10),
};
let exameTipo = 'ct';
// altura no modelo (m) -> posição do corte no acervo (mm): topo da cabeça, C7, T4, T12, L4, cabeça do fêmur, joelho, tornozelo, planta do pé
const MARCOS = [[1.73, 1012], [1.44, 1285], [1.37, 1390], [1.13, 1560], [1.0, 1715], [0.86, 1880], [0.435, 2330], [0.06, 2800], [-0.03, 2893]];
function mostrarExame(k) {
  const fig = $('#corte-exame');
  if (k == null) { fig.hidden = true; return; }
  // o modelo e o corpo fotografado têm proporções diferentes: a altura é casada por pontos de referência
  const y = (corte.lim ? corte.lim.min.y + (corte.lim.max.y - corte.lim.min.y) * k : k * 1.7), j = Math.max(1, MARCOS.findIndex(([a]) => y >= a)), [y0, m0] = MARCOS[j - 1], [y1, m1] = MARCOS[j] || MARCOS[j - 1];
  const mm = y0 === y1 ? m0 : m0 + ((y - y0) / (y1 - y0)) * (m1 - m0), perto = (l) => l.reduce((a, b) => (Math.abs(b - mm) < Math.abs(a - mm) ? b : a));
  const temRm = Math.abs(perto(EX.rm) - mm) <= 12, tipo = exameTipo === 'rm' && temRm ? 'rm' : 'ct', n = perto(EX[tipo]);
  fig.hidden = Math.abs(n - mm) > 30; // entre a coxa e o joelho o acervo não tem TC
  for (const b of fig.querySelectorAll('[data-exame]')) { b.classList.toggle('on', b.dataset.exame === tipo); b.hidden = b.dataset.exame === 'rm' && !temRm; }
  const src = `exames/${tipo}-${n}.jpg`, img = fig.querySelector('img');
  if (!fig.hidden && !img.src.endsWith(src)) img.src = src;
}
$('#corte-exame').addEventListener('click', (e) => { const b = e.target.closest('[data-exame]'); if (b) { exameTipo = b.dataset.exame; ligarCorte(corte.eixo); } });
$('#btn-corte').addEventListener('click', () => ligarCorte(corte.eixo ? null : 'axial'));
// Trajetos: uma rede inteira (plexo braquial, polígono de Willis) mostrada sozinha, na ordem do caminho, com o que cada parte faz
const TRAJETOS = {
  plexo: { nome: 'Plexo braquial', sistema: 'nervos', dica: 'Raízes, troncos, divisões, fascículos e ramos terminais (C5 a T1). Toque numa parte para destacar.', passos: [
    ['Raízes', 'n-roots-of-brachial-plexus', 'Ramos anteriores de C5 a T1, entre os escalenos anterior e médio.'],
    ['Troncos', 'n-superior-trunk-of-brachial-plexus', 'C5 e C6. Lesão alta (Erb): braço aduzido e rodado para dentro, "gorjeta de garçom".'],
    ['Troncos', 'n-middle-trunk-of-brachial-plexus', 'Só C7.'],
    ['Troncos', 'n-inferior-trunk-of-brachial-plexus', 'C8 e T1. Lesão baixa (Klumpke): mão em garra, pode vir com Horner.'],
    ['Ramos dos troncos', 'n-suprascapular-nerve', 'Do tronco superior: supraespinal e infraespinal.'],
    ['Ramos dos troncos', 'n-subclavian-nerve', 'Do tronco superior: músculo subclávio.'],
    ['Divisões', 'n-anterior-division-of-superior-trunk-of-brachial-plexus', 'Com a anterior do tronco médio forma o fascículo lateral.'],
    ['Divisões', 'n-anterior-division-of-middle-trunk-of-brachial-plexus', 'Vai para o fascículo lateral.'],
    ['Divisões', 'n-anterior-division-of-inferior-trunk-of-brachial-plexus', 'Continua como fascículo medial.'],
    ['Divisões', 'n-posterior-division-of-superior-trunk-of-brachial-plexus', 'As três divisões posteriores formam o fascículo posterior.'],
    ['Divisões', 'n-posterior-division-of-middle-trunk-of-brachial-plexus', 'Vai para o fascículo posterior.'],
    ['Divisões', 'n-posterior-division-of-inferior-trunk-of-brachial-plexus', 'Vai para o fascículo posterior.'],
    ['Fascículos', 'n-lateral-cord-of-brachial-plexus', 'Lateral à artéria axilar. Dá o peitoral lateral, o musculocutâneo e a raiz lateral do mediano.'],
    ['Fascículos', 'n-medial-cord-of-brachial-plexus', 'Medial à artéria axilar. Dá o peitoral medial, os cutâneos mediais, o ulnar e a raiz medial do mediano.'],
    ['Fascículos', 'n-posterior-cord-of-brachial-plexus', 'Atrás da artéria axilar. Dá os subescapulares, o toracodorsal, o axilar e o radial.'],
    ['Ramos dos fascículos', 'n-lateral-pectoral-nerve', 'Peitoral maior.'],
    ['Ramos dos fascículos', 'n-medial-pectoral-nerve', 'Peitoral menor e maior.'],
    ['Ramos dos fascículos', 'n-medial-brachial-cutaneous-nerve', 'Pele da face medial do braço.'],
    ['Ramos dos fascículos', 'n-medial-antebrachial-cutaneous-nerve', 'Pele da face medial do antebraço.'],
    ['Ramos dos fascículos', 'n-superior-subscapular-nerve', 'Subescapular.'],
    ['Ramos dos fascículos', 'n-thoracodorsal-nerve', 'Latíssimo do dorso.'],
    ['Ramos dos fascículos', 'n-inferior-subscapular-nerve', 'Subescapular e redondo maior.'],
    ['Ramos terminais', 'n-musculocutaneous-nerve', 'C5 a C7. Fura o coracobraquial; flexores do braço (bíceps, braquial).'],
    ['Ramos terminais', 'n-median-nerve', 'C6 a T1. Flexores do antebraço e eminência tenar; túnel do carpo.'],
    ['Ramos terminais', 'n-ulnar-nerve', 'C8 e T1. Passa atrás do epicôndilo medial; intrínsecos da mão, garra ulnar.'],
    ['Ramos terminais', 'n-axillary-nerve', 'C5 e C6. Contorna o colo cirúrgico do úmero; deltoide e redondo menor.'],
    ['Ramos terminais', 'n-radial-nerve', 'C5 a T1. Sulco do nervo radial; todos os extensores, mão caída.'],
  ] },
  willis: { nome: 'Polígono de Willis', sistema: 'arterias', dica: 'Anel na base do cérebro que une as carótidas internas ao sistema vertebrobasilar. Toque numa parte para destacar.', passos: [
    ['Chegada posterior', 'a-vertebral-artery', 'Sobe pelos forames transversários e entra pelo forame magno. As duas se unem na basilar.'],
    ['Chegada posterior', 'a-posterior-inferior-cerebellar-artery', 'Ramo da vertebral. Oclusão: síndrome bulbar lateral (Wallenberg).'],
    ['Chegada posterior', 'a-basilar-artery', 'Sobe na frente da ponte e termina nas duas cerebrais posteriores.'],
    ['Chegada posterior', 'a-anterior-inferior-cerebellar-artery', 'Ramo da basilar para o cerebelo e a ponte lateral.'],
    ['Chegada posterior', 'a-superior-cerebellar-artery', 'Último ramo antes da bifurcação; o nervo oculomotor passa entre ela e a cerebral posterior.'],
    ['Chegada anterior', 'a-internal-carotid-artery', 'Entra pelo canal carótico e termina em cerebral anterior e cerebral média.'],
    ['O anel', 'a-posterior-cerebral-artery', 'Lobo occipital. Oclusão: hemianopsia homônima contralateral.'],
    ['O anel', 'a-posterior-communicating-artery', 'Une a carótida interna à cerebral posterior. Aneurisma aqui comprime o nervo oculomotor.'],
    ['O anel', 'a-anterior-cerebral-artery', 'Face medial do hemisfério. Oclusão: fraqueza maior na perna contralateral.'],
    ['O anel', 'a-anterior-communicating-artery', 'Une as duas cerebrais anteriores. Local mais comum de aneurisma sacular.'],
    ['Saída lateral', 'a-middle-cerebral-artery-m1-segment', 'Não faz parte do anel. Oclusão: fraqueza em face e braço contralaterais e afasia no hemisfério dominante.'],
  ] },
};
const traj = { qual: null };
async function verTrajeto(qual) {
  const t = TRAJETOS[qual], ctl = $('#traj-ctl');
  traj.qual = qual || null; ctl.hidden = !t; $('#btn-traj').setAttribute('aria-pressed', String(!!t));
  if (!t) { if (state.terr && !state.terr.de) { state.terr = null; applyLayers(); renderInfo(); } return; }
  if (corte.eixo) ligarCorte(corte.eixo);
  ctl.querySelector('.qz-chips').innerHTML = Object.entries(TRAJETOS).map(([k, x]) => `<button type="button" class="qz-chip qz-n${k === qual ? ' on' : ''}" data-traj="${k}">${x.nome}</button>`).join('');
  ctl.querySelector('.traj-dica').textContent = t.dica;
  stopLandmarks(); select(null);
  state.isolated = null; state.ghost = false; state.terr = { de: null, set: new Set() };
  ctl.hidden = false; $('#btn-traj').setAttribute('aria-pressed', 'true');
  await Promise.all([ensureLayer(t.sistema), ensureLayer('esqueleto')]);
  if (traj.qual !== qual || !state.terr) return;
  const acha = (id) => parts.find((p) => p.id === id), ps = t.passos.map(([, id]) => acha(id)).filter((p) => p?.real);
  let grupo = '';
  ctl.querySelector('.traj-lista').innerHTML = t.passos.map(([g, id, nota]) => { const p = acha(id); if (!p?.real) return ''; const cab = g !== grupo ? `<li class="traj-grupo">${g}</li>` : ''; grupo = g; return `${cab}<li><button type="button" data-passo="${id}"><strong>${p.name}</strong><span>${nota}</span></button></li>`; }).join('');
  state.terr = { de: null, set: new Set(ps) };
  applyLayers(); paint(); renderInfo();
  const box = new THREE.Box3(); for (const p of ps) box.union(boxOf(p));
  if (!box.isEmpty()) fitSphere(box.getCenter(new THREE.Vector3()), Math.max(box.getSize(new THREE.Vector3()).length() / 2, 0.08), camera.position.clone().sub(controls.target));
}
$('#btn-traj').addEventListener('click', () => verTrajeto($('#traj-ctl').hidden ? 'plexo' : null));
$('#traj-ctl').addEventListener('click', (e) => {
  const c = e.target.closest('[data-traj]'), b = e.target.closest('[data-passo]');
  if (c) return verTrajeto(c.dataset.traj);
  if (!b) return;
  const p = parts.find((x) => x.id === b.dataset.passo); if (!p) return;
  for (const x of $('#traj-ctl').querySelectorAll('[data-passo]')) x.classList.toggle('on', x === b);
  select(p);
});
$('#btn-derm').addEventListener('click', () => import('./dermatomos.js').then((m) => m.abrirDermatomos()));
$('#corte-ctl').addEventListener('click', (e) => { const b = e.target.closest('[data-eixo]'); if (b) ligarCorte(b.dataset.eixo); });
$('#corte-pos').addEventListener('input', () => ligarCorte(corte.eixo));

// ---------- Abas ----------
const quiz = createQuiz({
  parts, state, AREA_OF_REGION, ensureLayer, applyLayers: () => { applyLayers(); renderLayers(); }, paint, focusOn, frameRegion, flash,
  frameQuiz, fitSphere, boxOf, boxLado, samplePoints, landmarks, THREE,
  el: { setup: $('#quiz-setup'), result: $('#quiz-result'), bar: $('#quizbar'), prompt: $('#quiz-prompt'), opts: $('#quiz-opts'),
    feedback: $('#quiz-feedback'), prog: $('#quiz-prog'), skip: $('#quiz-skip'), exit: $('#quiz-exit') },
});
let pecasMod = null;
document.addEventListener('keydown', (e) => { if (state.mode === 'pecas' && pecasMod?.teclaPecas(e)) e.preventDefault(); });

// Estudar: resumo, questões, simulado e flashcards (só carrega quando a aba é aberta)
let estudoMod = null;
const sem3D = (m) => m === 'pecas' || m === 'estudar'; // telas próprias, com o 3D escondido e parado
const estudoCtx = {
  parts, areas: BODY_AREAS, areaDe: (p) => AREA_OF_REGION[p.region],
  regiaoDe: (p) => (REGION_LABELS[p.region] ? regionShort(REGION_LABELS[p.region]) : 'Geral'),
  sistemas: SYSTEMS.filter((s) => parts.some((p) => p.system === s.id)).map((s) => [s.id, s.label || s.name]),
  verNo3D(id) { const p = parts.find((x) => x.id === id); if (p) { setMode("explore"); openPart(p); } },
  avisar(t) { document.querySelector('.es-aviso')?.remove(); const d = document.createElement('div'); d.className = 'es-aviso'; d.setAttribute('role', 'status'); d.textContent = t; document.body.append(d); setTimeout(() => d.remove(), 6000); },
};
document.addEventListener('keydown', (e) => { if (state.mode === 'estudar' && estudoMod?.teclaEstudo(e)) e.preventDefault(); });

// ---------- Quiz ----------
function setMode(m) {
  state.mode = m;
  document.body.dataset.mode = m;
  for (const b of document.querySelectorAll('.tab')) {
    const on = b.dataset.mode === m;
    b.classList.toggle('active', on);
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  }
  if (m !== 'quiz') { quiz.fechar(); renderLayers(); }
  controls.minDistance = m === 'quiz' ? 0.05 : 0.25; // quiz: chega perto dos ossos pequenos (falanges, ossículos)
  // Peças reais: tela própria, o 3D fica escondido
  $('#pecas').hidden = m !== 'pecas';
  $('#estudo').hidden = m !== 'estudar';
  viewport.hidden = panel.hidden = sem3D(m);
  $('.search').style.visibility = sem3D(m) ? 'hidden' : '';
  closeSheet();
  if (m === 'pecas') import('./pecas.js').then((P) => { pecasMod = P; P.abrirPecas($('#pecas')); });
  if (m === 'estudar') import('./estudo.js').then((E) => { estudoMod = E; E.abrirEstudo($('#estudo'), estudoCtx); });
  tip.hidden = true;
  state.selected = null;
  state.ghost = false;
  state.terr = null;
  if (m !== 'explore') ligarCorte(null);
  applyLayers();
  paint();
  renderInfo();
  if (m === 'quiz') quiz.abrir();
}
for (const b of document.querySelectorAll('.tab')) b.addEventListener('click', () => { if (b.dataset.mode !== state.mode) setMode(b.dataset.mode); });

// ---------- Loop ----------
function resize() {
  const w = viewport.clientWidth, h = viewport.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.clearViewOffset(); // o quiz recoloca o deslocamento com o tamanho novo
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(viewport);

function tick(now) {
  const a = state.anim;
  if (a) {
    let k = Math.min(1, (now - a.start) / a.dur);
    k = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    camera.position.lerpVectors(a.p0, a.p1, k);
    controls.target.lerpVectors(a.t0, a.t1, k);
    if (k >= 1) state.anim = null;
  }
  if (sem3D(state.mode)) { requestAnimationFrame(tick); return; } // 3D escondido: não desenha
  processHover();
  controls.update();
  landmarks.update(now);
  // no quiz, o cartão da pergunta cobre a parte de baixo: a imagem sobe para o centro da área livre
  const bar = $('#quizbar'), w = viewport.clientWidth, h = viewport.clientHeight;
  const off = state.mode === 'quiz' && !bar.hidden ? Math.round((bar.offsetHeight + 14) / 2) : 0;
  if (off !== (camera.view?.enabled ? camera.view.offsetY : 0) && w && h) {
    if (off) camera.setViewOffset(w, h, 0, off, w, h); else camera.clearViewOffset();
  }
  const s = state.selected; // seleção pulsando (fica fácil de achar)
  if (s && s !== state.lmPart && s.material.emissive.getHex() === SELECT_COLOR) s.material.emissiveIntensity = 0.3 + 0.2 * Math.sin(now / 170);
  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}

renderLayers();
applyLayers();
renderList();
resize();
requestAnimationFrame(tick);

$('.note').innerHTML = 'Modelos: <a href="https://github.com/LluisV/Z-Anatomy" target="_blank" rel="noopener">Z-Anatomy</a> (CC BY-SA 4.0), baseado no <a href="https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html" target="_blank" rel="noopener">BodyParts3D © DBCLS</a> (CC BY 4.0)';

// ---------- PWA ----------
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

// convite de turma por link (?turma=CODIGO): abre direto na aba Estudar

if (new URLSearchParams(location.search).has('turma')) setTimeout(() => setMode('estudar'), 0);
