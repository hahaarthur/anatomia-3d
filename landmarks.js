// Acidentes ósseos no estilo dos atlas: ponto no osso + linha fina + nome em colunas dos dois lados.
// Mostra o lado do corpo que está de frente para a câmera; nomes de pontos escondidos atrás do osso ficam apagados.
import * as THREE from 'three';

const SVGNS = 'http://www.w3.org/2000/svg';
const getJson = (url) => fetch(url).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));

export function createLandmarks({ scene, camera, viewport, onPick, reservedBottom = () => 0 }) {
  // landmarks.json: posições por osso (atribuídas por proximidade)
  // landmarks-info.json: { chave: [osso correto, nome, latim, descrição] } — o osso daqui é o que vale
  let data = null;
  // landmarks-extra.json: [{ bone, key, side, anchor, tip }] — marcações propagadas para os ossos equivalentes
  // (cada vértebra, costela, metacarpal...) e acidentes novos; o osso vem no próprio item
  const loading = Promise.all([getJson('models/landmarks.json'), getJson('models/landmarks-info.json'), getJson('models/landmarks-extra.json')]).then(([pos, info, extra]) => {
    data = {};
    for (const list of Object.values(pos)) for (const lm of list) {
      const i = info[lm.key]; if (!i || !i[0]) continue;
      (data[i[0]] ??= []).push({ ...lm, info: i.slice(1) });
    }
    for (const lm of Array.isArray(extra) ? extra : []) {
      const i = info[lm.key]; if (!i || !i[1]) continue;
      const list = (data[lm.bone] ??= []);
      // correção ("fix"): a marcação original apontava para fora do osso; troca o ponto
      const orig = lm.fix && list.find((l) => l.key === lm.key && l.side === lm.side);
      if (orig) orig.anchor = lm.anchor; else if (!lm.fix) list.push({ ...lm, info: i.slice(1) });
    }
    // O modelo é simétrico (metade espelhada): marcação que só existe de um lado ganha a cópia espelhada no outro
    let mirrored = 0;
    for (const list of Object.values(data)) {
      const have = new Set(list.map((l) => `${l.key}|${l.side}`));
      for (const l of [...list]) {
        if (l.side === 'm') continue;
        const other = l.side === 'r' ? 'l' : 'r';
        if (have.has(`${l.key}|${other}`)) continue;
        list.push({ ...l, side: other, mirrored: true, anchor: [-l.anchor[0], l.anchor[1], l.anchor[2]], tip: [-l.tip[0], l.tip[1], l.tip[2]] });
        have.add(`${l.key}|${other}`); mirrored++;
      }
    }
    console.info(`acidentes ósseos: ${mirrored} marcações espelhadas para completar o outro lado`);
  });
  const group = new THREE.Group(); scene.add(group);
  const layer = document.createElement('div'); layer.className = 'lm-layer'; viewport.appendChild(layer);
  const svg = document.createElementNS(SVGNS, 'svg'); svg.setAttribute('class', 'lm-lines'); layer.appendChild(svg);
  const markerGeo = new THREE.SphereGeometry(0.0018, 16, 12);
  const markerMat = new THREE.MeshBasicMaterial({ color: 0xff7a1a });
  const markerHot = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const ray = new THREE.Raycaster();
  let items = [], bonePart = null, side = 'r', active = null, lastCheck = 0;

  const has = (partId) => !!(data && data[partId] && data[partId].length);

  async function show(part, startSide = 'r') {
    await loading;
    hide();
    if (!has(part.id)) return false;
    bonePart = part;
    side = startSide;
    for (const lm of data[part.id]) {
      const info = lm.info;
      const anchor = new THREE.Vector3(...lm.anchor);
      const marker = new THREE.Mesh(markerGeo, markerMat); marker.position.copy(anchor);
      const el = document.createElement('button');
      el.type = 'button'; el.className = 'lm-label'; el.textContent = info[0];
      const line = document.createElementNS(SVGNS, 'polyline'); svg.appendChild(line);
      const item = { lm, info, anchor, marker, el, line, hidden: false, sx: 0, sy: 0 };
      el.addEventListener('click', (e) => { e.stopPropagation(); select(item); });
      group.add(marker); layer.appendChild(el);
      items.push(item);
    }
    computeNormals(part);
    return true;
  }

  // Para cada ponto, a direção da superfície do osso ali (vértice mais próximo). Calculado uma vez:
  // depois, "está atrás do osso?" vira uma conta instantânea, sem disparar raios contra a malha inteira.
  function computeNormals(part) {
    const best = items.map(() => ({ d: Infinity, n: new THREE.Vector3(0, 0, 1) }));
    const p = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3();
    part.group.traverse((m) => {
      if (!m.isMesh) return;
      if (!m.geometry.boundsTree && m.geometry.computeBoundsTree) m.geometry.computeBoundsTree(); // teste "tem osso na frente?" leve
      m.updateMatrixWorld(true); nm.getNormalMatrix(m.matrixWorld);
      const P = m.geometry.attributes.position, N = m.geometry.attributes.normal; if (!N) return;
      const step = P.count > 120000 ? 3 : 1;
      for (let i = 0; i < P.count; i += step) {
        p.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld);
        for (let k = 0; k < items.length; k++) {
          const d = p.distanceToSquared(items[k].anchor);
          if (d < best[k].d) { best[k].d = d; best[k].n.copy(n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize()); }
        }
      }
    });
    items.forEach((it, k) => { it.normal = best[k].n; });
  }

  const hasBothSides = () => items.some((i) => i.lm.side === 'r') && items.some((i) => i.lm.side === 'l');
  function setSide(s) { side = s; }

  function hide() {
    for (const it of items) { group.remove(it.marker); it.el?.remove(); it.line?.remove(); }
    items = []; bonePart = null; active = null;
    quiz = null; ring.remove();
  }

  // ---------- quiz: um ponto sem nome (ou vários, para tocar no certo) ----------
  let quiz = null;
  const ring = document.createElementNS(SVGNS, 'circle'); ring.setAttribute('class', 'lm-ring'); ring.setAttribute('r', '14');
  const quizGeo = new THREE.SphereGeometry(0.0032, 16, 12);
  // desenhados por cima (o ponto não afunda no osso alisado); pontos do lado de trás já somem pela normal
  const quizHot = new THREE.MeshBasicMaterial({ color: 0x00e5ff, depthTest: false });
  const quizOk = new THREE.MeshBasicMaterial({ color: 0x22c55e, depthTest: false });
  const quizBad = new THREE.MeshBasicMaterial({ color: 0xef4444, depthTest: false });
  const quizDot = new THREE.MeshBasicMaterial({ color: 0xff7a1a, depthTest: false });
  const entries = (partId) => (data && data[partId]) || [];
  // modo 'qual'/'latim': só o ponto perguntado, com um anel; 'onde': todos os pontos daquele lado, para tocar
  async function quizShow(part, lista, alvo, modo) {
    await loading;
    hide();
    bonePart = part; side = 'all';
    for (const lm of lista) {
      const anchor = new THREE.Vector3(...lm.anchor);
      const marker = new THREE.Mesh(quizGeo, lm === alvo && modo !== 'onde' ? quizHot : quizDot); marker.position.copy(anchor); marker.renderOrder = 10;
      group.add(marker);
      items.push({ lm, info: lm.info, anchor, marker, sx: 0, sy: 0 });
    }
    computeNormals(part);
    quiz = { alvo: items.find((i) => i.lm === alvo), modo };
    if (modo !== 'onde') svg.appendChild(ring);
    return quiz.alvo;
  }
  // depois de responder: pinta o certo de verde (e o tocado errado de vermelho)
  function quizMark(lm, ok) {
    const it = items.find((i) => i.lm === lm); if (!it) return;
    it.marker.material = ok ? quizOk : quizBad;
    if (ok && quiz) { quiz.modo = 'revelado'; quiz.alvo = it; svg.appendChild(ring); }
  }
  // toque na tela: o ponto mais perto (até ~28 px), virado para a câmera
  function quizPick(clientX, clientY) {
    const r = viewport.getBoundingClientRect(), x = clientX - r.left, y = clientY - r.top;
    let best = null, bd = 28;
    for (const it of items) {
      if (!it.marker.visible) continue;
      const d = Math.hypot(it.sx - x, it.sy - y);
      if (d < bd) { bd = d; best = it; }
    }
    return best?.lm || null;
  }
  function updateQuiz() {
    const W = viewport.clientWidth, H = viewport.clientHeight;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    for (const it of items) {
      const facing = !it.normal || it.normal.dot(v.copy(camera.position).sub(it.anchor).normalize()) > -0.15;
      v.copy(it.anchor).project(camera);
      it.sx = ((v.x + 1) / 2) * W; it.sy = ((1 - v.y) / 2) * H;
      it.marker.visible = facing;
      it.marker.scale.setScalar(THREE.MathUtils.clamp(it.anchor.distanceTo(camera.position) * 2.4, 0.25, 1.6)); // mesmo tamanho na tela
    }
    const a = quiz.alvo;
    if (a && ring.parentNode) {
      ring.setAttribute('cx', a.sx); ring.setAttribute('cy', a.sy);
      ring.style.display = a.marker.visible ? '' : 'none';
    }
  }

  function select(item) {
    if (active) { active.marker.material = markerMat; active.el.classList.remove('active'); active.line.classList.remove('active'); }
    active = item;
    if (item) { item.marker.material = markerHot; item.el.classList.add('active'); item.line.classList.add('active'); onPick(item); }
  }

  // caixa dos pontos de um lado (para a câmera enquadrar um osso só)
  function sideBox(s = 'r') {
    const b = new THREE.Box3();
    for (const it of items) if (s === 'all' || it.lm.side === s || it.lm.side === 'm') b.expandByPoint(it.anchor);
    if (b.isEmpty()) for (const it of items) b.expandByPoint(it.anchor);
    return b;
  }

  const v = new THREE.Vector3();
  function update(now) {
    if (!items.length) return;
    if (quiz) return updateQuiz();
    // o lado fica travado (troca só pelo botão); 'all' = osso da linha média, mostra tudo
    if (side !== 'all' && !items.some((i) => i.lm.side === side)) side = items.some((i) => i.lm.side === 'r') ? 'r' : 'l';
    const check = now - lastCheck > 120; if (check) lastCheck = now;
    ray.firstHitOnly = side === 'all'; // com um lado cortado, precisa ignorar batidas no lado escondido
    const onHiddenSide = (p) => (side === 'r' && p.x > 0.002) || (side === 'l' && p.x < -0.002);
    const W = viewport.clientWidth, H = viewport.clientHeight;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);

    const vis = [];
    for (const it of items) {
      const onSide = side === 'all' || it.lm.side === side || it.lm.side === 'm'; // linha média aparece sempre
      it.marker.visible = onSide;
      if (!onSide) { it.el.style.display = 'none'; it.line.style.display = 'none'; continue; }
      // ponto escondido? 1) a face do osso ali está de costas para a câmera; 2) tem osso na frente (raio com BVH, leve)
      const facingAway = it.normal ? it.normal.dot(v.copy(camera.position).sub(it.anchor).normalize()) < -0.08 : false;
      if (check && bonePart && !facingAway) {
        const d = it.anchor.distanceTo(camera.position);
        ray.set(camera.position, v.copy(it.anchor).sub(camera.position).normalize());
        ray.far = d;
        const hit = ray.intersectObject(bonePart.group, true).find((h) => !onHiddenSide(h.point));
        it.blocked = !!hit && hit.distance < d - 0.004;
      }
      it.hidden = facingAway || !!it.blocked;
      v.copy(it.anchor).project(camera);
      it.sx = ((v.x + 1) / 2) * W; it.sy = ((1 - v.y) / 2) * H;
      // escondido atrás do osso ou fora da tela: some (gire ou aproxime para ver)
      const off = v.z > 1 || it.sx < 0 || it.sx > W || it.sy < 0 || it.sy > H;
      it.marker.visible = !it.hidden && !off;
      if (it.hidden || off) { it.el.style.display = 'none'; it.line.style.display = 'none'; continue; }
      vis.push(it);
    }
    if (!vis.length) return;

    // colunas: esquerda e direita do osso na tela
    const xs = vis.map((i) => i.sx), minX = Math.min(...xs), maxX = Math.max(...xs), cx = (minX + maxX) / 2;
    const gap = 26, rowH = 19;
    const cols = { L: vis.filter((i) => i.sx < cx).sort((a, b) => a.sy - b.sy), R: vis.filter((i) => i.sx >= cx).sort((a, b) => a.sy - b.sy) };
    const top = 10, bottom = H - 12 - reservedBottom(), capacity = Math.max(1, Math.floor((bottom - top) / rowH) + 1);
    for (const [k, all] of Object.entries(cols)) {
      // só o que cabe na coluna: prioriza pontos perto do centro da tela (dar zoom revela os da região)
      let list = all;
      if (all.length > capacity) {
        const keep = new Set([...all].sort((a, b) => Math.hypot(a.sx - W / 2, a.sy - H / 2) - Math.hypot(b.sx - W / 2, b.sy - H / 2)).slice(0, capacity));
        for (const it of all) if (!keep.has(it) && it !== active) { it.el.style.display = 'none'; it.line.style.display = 'none'; }
        list = all.filter((it) => keep.has(it) || it === active);
      }
      // distribui as linhas sem sobrepor (empurra para baixo, depois para cima se passar do fim)
      const ys = list.map((i) => Math.max(top, i.sy));
      for (let i = 1; i < ys.length; i++) ys[i] = Math.max(ys[i], ys[i - 1] + rowH);
      if (ys.length && ys[ys.length - 1] > bottom) { ys[ys.length - 1] = bottom; for (let i = ys.length - 2; i >= 0; i--) ys[i] = Math.min(ys[i], ys[i + 1] - rowH); }
      const colX = k === 'L' ? minX - gap : maxX + gap;
      list.forEach((it, i) => {
        it.el.style.display = ''; it.line.style.display = '';
        it.el.classList.toggle('left', k === 'L'); it.el.classList.toggle('right', k === 'R');
        const w = it.el.offsetWidth; // não deixa o nome sair da tela
        const x = k === 'L' ? Math.max(colX, w + 6) : Math.min(colX, W - w - 6);
        it.el.style.left = `${x}px`; it.el.style.top = `${ys[i]}px`;
        it.el.classList.toggle('behind', it.hidden);
        it.line.setAttribute('points', `${it.sx},${it.sy} ${x + (k === 'L' ? 2 : -2)},${ys[i]}`);
        it.line.classList.toggle('behind', it.hidden);
      });
    }
  }

  return { ready: loading, has, show, hide, update, select, sideBox, setSide, hasBothSides, entries, quizShow, quizMark, quizPick, get side() { return side; }, get active() { return active; } };
}
