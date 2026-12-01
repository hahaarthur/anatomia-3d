import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SYSTEMS, buildParts, REGION_LABELS } from './anatomy.js';
import { prepareMuscleGeometry, applyMuscleMaterial } from './muscle-look.js';
import { createLandmarks } from './landmarks.js';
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

scene.add(new THREE.HemisphereLight(0xffffff, 0x2a3440, 0.35));
const key = new THREE.DirectionalLight(0xfff4e6, 1.6);
key.position.set(2, 3, 2.5);
scene.add(key);
const rim = new THREE.DirectionalLight(0x9fc4ff, 0.8);
rim.position.set(-2, 1.5, -2.5);
scene.add(rim);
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

const state = {
  layers: Object.fromEntries(SYSTEMS.map((s) => [s.id, { visible: s.visible, opacity: s.opacity }])),
  selected: null,
  hovered: null,
  isolated: null,
  mode: 'explore',
  quiz: { target: null, hits: 0, total: 0, misses: 0, locked: false },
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
function applyLayers() {
  for (const s of SYSTEMS) if (state.layers[s.id].visible || state.isolated?.system === s.id) ensureLayer(s.id);
  for (const p of parts) {
    const L = state.layers[p.system];
    p.group.visible = state.isolated ? p === state.isolated : L.visible;
    const op = state.isolated ? 1 : L.opacity;
    p.material.opacity = op;
    p.material.transparent = op < 1;
    p.material.depthWrite = op >= 0.6;
    p.material.needsUpdate = true;
  }
  $('#show-all').hidden = !state.isolated;
}

// cor de seleção: ciano elétrico, que se destaca de músculo (vermelho), osso (marfim), nervo (amarelo) e órgãos
const SELECT_COLOR = 0x00e5ff;
function paint() {
  for (const p of parts) {
    const sel = p === state.selected && p !== state.lmPart; // no modo acidentes o osso fica na cor normal
    const m = p.material;
    if (m.userData.baseColor === undefined) m.userData.baseColor = m.color.getHex();
    m.color.setHex(sel ? SELECT_COLOR : m.userData.baseColor); // pinta a estrutura toda (não só soma brilho)
    m.emissive.setHex(sel ? SELECT_COLOR : p === state.hovered ? 0x2a2a2a : 0x000000);
    m.emissiveIntensity = sel ? 0.35 : 1; // o brilho da seleção pulsa no loop (tick)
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
  for (const h of ray.intersectObjects(parts.map((p) => p.group), true)) {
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
  if (state.mode === 'quiz') quizAnswer(p);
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
function select(p, { focus = false } = {}) {
  if (state.lmPart && p !== state.lmPart) stopLandmarks();
  state.selected = p;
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
  $('#btn-isolate').hidden = !!state.lmPart;
  $('#btn-isolate').textContent = state.isolated === p ? 'Mostrar tudo' : 'Isolar';
  $('#btn-landmarks').hidden = !landmarks.has(p.id);
  $('#btn-landmarks').textContent = lm ? `Voltar: ${p.name}` : state.lmPart ? 'Esconder acidentes' : 'Acidentes ósseos';
  el.classList.toggle('compact', !!state.lmPart && !lm); // com os acidentes na tela, a ficha do osso encolhe
  const bilateral = !!state.lmPart && !lm && landmarks.side !== 'all' && landmarks.hasBothSides();
  $('#btn-side').hidden = !bilateral;
  if (bilateral) $('#btn-side').textContent = landmarks.side === 'r' ? 'Ver lado esquerdo' : 'Ver lado direito';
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
  const dist = THREE.MathUtils.clamp(size * 1.6 + 0.35, 0.45, 4);
  animateTo(center.clone().add(dir.multiplyScalar(dist)), center);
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
      if (state.mode === 'quiz' && !state.quiz.target) nextQuestion();
    });
    range.addEventListener('input', () => {
      L.opacity = +range.value;
      if (!L.visible) { L.visible = true; cb.checked = true; }
      applyLayers();
    });
    wrap.appendChild(row);
  }
}

// ---------- Painel: lista e busca ----------
const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
function matches() {
  const q = norm($('#search').value.trim());
  return parts.filter((p) => !q || norm(`${p.name} ${p.latin}`).includes(q));
}

function renderList() {
  const ul = $('#list');
  ul.innerHTML = '';
  const list = matches();
  $('#count').textContent = list.length;
  for (const s of SYSTEMS) {
      // camada ainda não baixada: lista tudo; depois de baixada, só o que tem modelo
    const items = list.filter((p) => p.system === s.id && (p.group.children.length || !layerDone[s.id]));
    if (!items.length) continue;
    const h = document.createElement('li');
    h.className = 'list-group';
    h.textContent = s.label;
    ul.appendChild(h);
    // subtítulos por região (ex.: "Artérias do abdome") quando a estrutura tem região
    const sorted = items.some((p) => p.region)
      ? [...items].sort((a, b) => (REGION_LABELS[a.region] || '').localeCompare(REGION_LABELS[b.region] || '', 'pt') || a.name.localeCompare(b.name, 'pt'))
      : items;
    let lastRegion = null;
    for (const p of sorted) {
      if (p.region && p.region !== lastRegion) {
        lastRegion = p.region;
        const sh = document.createElement('li');
        sh.className = 'list-subgroup';
        sh.textContent = REGION_LABELS[p.region] || p.region;
        ul.appendChild(sh);
      }
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'list-item' + (p === state.selected ? ' selected' : '');
      b.innerHTML = `<span class="swatch" style="--swatch:${s.swatch}"></span><span class="li-name"></span><span class="li-latin"></span>`;
      b.querySelector('.li-name').textContent = p.name;
      b.querySelector('.li-latin').textContent = p.latin;
      b.addEventListener('click', () => { openPart(p); closeSheet(); });
      li.appendChild(b);
      ul.appendChild(li);
    }
  }
}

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
  } else if (state.selected) focusOn(state.selected);
});
$('#btn-isolate').addEventListener('click', () => {
  const p = state.selected;
  if (!p) return;
  state.isolated = state.isolated === p ? null : p;
  applyLayers();
  renderInfo();
  if (state.isolated) focusOn(p);
});
$('#show-all').addEventListener('click', () => { state.isolated = null; applyLayers(); renderInfo(); });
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

// ---------- Quiz ----------
function setMode(m) {
  state.mode = m;
  document.body.dataset.mode = m;
  $('#mode-explore').classList.toggle('active', m === 'explore');
  $('#mode-quiz').classList.toggle('active', m === 'quiz');
  $('#quizbar').hidden = m !== 'quiz';
  tip.hidden = true;
  state.selected = null;
  paint();
  renderInfo();
  if (m === 'quiz') {
    state.quiz = { target: null, hits: 0, total: 0, misses: 0, locked: false };
    nextQuestion();
  }
}
$('#mode-explore').addEventListener('click', () => setMode('explore'));
$('#mode-quiz').addEventListener('click', () => setMode('quiz'));

function quizPool() {
  return parts.filter((p) => p.system !== 'pele' && isPickable(p));
}

function feedback(text, kind = '') {
  const el = $('#quiz-feedback');
  el.textContent = text;
  el.className = `quiz-feedback ${kind}`;
}

function updateScore() {
  const q = state.quiz;
  $('#quiz-score').textContent = `Acertos de primeira: ${q.hits}/${q.total}`;
}

function nextQuestion() {
  const q = state.quiz;
  const pool = quizPool();
  feedback('');
  if (!pool.length) {
    q.target = null;
    $('#quiz-prompt').textContent = 'Ative Esqueleto, Músculos ou Órgãos para jogar.';
    updateScore();
    return;
  }
  let t;
  do { t = pool[Math.floor(Math.random() * pool.length)]; } while (pool.length > 1 && t === q.target);
  q.target = t;
  q.misses = 0;
  $('#quiz-prompt').innerHTML = 'Toque em: <strong></strong>';
  $('#quiz-prompt strong').textContent = t.name;
  updateScore();
}

function lockNext(ms = 900) {
  state.quiz.locked = true;
  setTimeout(() => {
    state.quiz.locked = false;
    if (state.mode === 'quiz') nextQuestion();
  }, ms);
}

function quizAnswer(p) {
  const q = state.quiz;
  if (!q.target || q.locked || !p) return;
  if (p === q.target) {
    q.total++;
    if (q.misses === 0) q.hits++;
    feedback(`Isso! ${p.name}.`, 'ok');
    flash(p, 0x22c55e);
    lockNext();
  } else {
    q.misses++;
    feedback(`Esse é: ${p.name}. Tente de novo.`, 'err');
    flash(p, 0xef4444, 600);
    if (q.misses >= 3) revealAnswer();
  }
  updateScore();
}

function revealAnswer() {
  const q = state.quiz;
  q.total++;
  feedback(`Era este: ${q.target.name}.`, 'err');
  flash(q.target, 0xff6a00, 1500);
  focusOn(q.target);
  lockNext(1700);
}

$('#quiz-skip').addEventListener('click', () => {
  if (state.quiz.target && !state.quiz.locked) { revealAnswer(); updateScore(); }
});

// ---------- Loop ----------
function resize() {
  const w = viewport.clientWidth, h = viewport.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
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
  processHover();
  controls.update();
  landmarks.update(now);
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
