// Quiz: a pessoa monta o próprio teste (temas, sistemas, tipo de pergunta ou um texto livre)
// e responde em cima do modelo 3D. No fim, vê o resultado e pode refazer só as que errou.
// Com "Ossos" marcado, entram também os acidentes ósseos (ponto marcado no osso).
import TERMOS from './quiz-termos.js';
import { FICHAS, CAMPOS, camposDe, pronto as fichasProntas } from './fichas.js';

const TEMAS = [
  ['terminologia', 'Terminologia'],
  ['cranio', 'Crânio'],
  ['ms', 'Membros superiores'],
  ['mi', 'Membros inferiores'],
  ['dorso', 'Coluna e dorso'],
  ['torax', 'Tórax'],
  ['abdome', 'Abdômen'],
  ['pelve', 'Cintura e assoalho pélvico'],
  ['cabeca', 'Cabeça e pescoço'],
  ['neuro', 'Neuroanatomia'],
];
const SISTEMAS = [['esqueleto', 'Ossos'], ['musculos', 'Músculos'], ['nervos', 'Nervos'], ['arterias', 'Artérias'], ['veias', 'Veias'], ['orgaos', 'Órgãos'], ['articulacoes', 'Ligamentos']];
const TIPOS = [['qual', 'Qual é esta estrutura?'], ['onde', 'Onde fica? (tocar no 3D)'], ['latim', 'Nome em latim'], ['ficha', 'Origem, inserção, inervação e ação'], ['caso', 'Caso clínico (tocar no 3D)']];
const T3D = ['qual', 'onde', 'latim']; // tipos que valem para qualquer estrutura (e para acidente ósseo)
const ROTULO = Object.fromEntries(CAMPOS);
const TEMPO_ESTACAO = 30; // prova prática: segundos por estação
const QTDS = [10, 20, 30];
const NEURO = /^(nervos-cranianos|nucleos-nervos-cranianos|ramos-trigemeo|ramos-facial|partes-vestibulococlear|arterias-cerebrais|seios-durais|veias-encefalo)$/;

const norm = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
// nome sem o lado ("direito/esquerdo") para não oferecer duas alternativas iguais
const base = (s) => norm(s).replace(/\b(direit[oa]s?|esquerd[oa]s?)\b/g, '').replace(/\s+/g, ' ').trim();

export function createQuiz(app) {
  const { parts, state, AREA_OF_REGION, el, landmarks, THREE } = app;
  const area = (p) => AREA_OF_REGION[p.region];
  const noTema = {
    cranio: (p) => p.system === 'esqueleto' && area(p) === 'cabeca' || p.region === 'suturas',
    ms: (p) => area(p) === 'membro-superior',
    mi: (p) => area(p) === 'membro-inferior' && p.region !== 'cintura-pelvica',
    dorso: (p) => area(p) === 'dorso',
    torax: (p) => area(p) === 'torax',
    abdome: (p) => area(p) === 'abdome',
    pelve: (p) => area(p) === 'pelve' || p.region === 'cintura-pelvica',
    cabeca: (p) => area(p) === 'cabeca',
    neuro: (p) => area(p) === 'encefalo' || NEURO.test(p.region || ''),
  };
  const salvo = (() => { try { return JSON.parse(localStorage.getItem('quiz-config')) || {}; } catch { return {}; } })();
  const cfg = {
    temas: new Set(salvo.temas ?? ['cranio', 'ms']),
    sistemas: new Set(salvo.sistemas ?? ['esqueleto', 'musculos', 'nervos', 'arterias', 'veias', 'orgaos']),
    tipos: new Set(salvo.tipos ?? ['qual', 'onde']),
    texto: salvo.texto ?? '',
    qtd: salvo.qtd ?? 10,
    pratica: !!salvo.pratica, // prova prática: tempo por estação e resposta escrita
  };
  const guardar = () => { try { localStorage.setItem('quiz-config', JSON.stringify({ temas: [...cfg.temas], sistemas: [...cfg.sistemas], tipos: [...cfg.tipos], texto: cfg.texto, qtd: cfg.qtd, pratica: cfg.pratica })); } catch {} };

  let run = null; // { perguntas, i, acertos, erros, atual, travado, tentativas }
  let camadasAntes = null;
  let acidOk = false; landmarks.ready.then(() => { acidOk = true; if (!el.setup.hidden) contar(); });
  fichasProntas.then(() => { if (!el.setup.hidden) contar(); });
  // tipos de pergunta (dos escolhidos) que servem para a estrutura: ficha só para quem tem ficha, caso só para quem tem caso
  const tiposDe = (p) => [...cfg.tipos].filter((t) => (t === 'ficha' ? camposDe(p.id).length : t === 'caso' ? !!FICHAS[p.id]?.q : true));

  const termosTexto = () => cfg.texto.split(/[,;]/).map((t) => norm(t.trim())).filter(Boolean);
  // estruturas que entram, pelas escolhas
  function pool() {
    const termos = termosTexto();
    return parts.filter((p) => {
      if (!cfg.sistemas.has(p.system)) return false;
      const porTexto = termos.length && termos.some((t) => norm(`${p.name} ${p.latin || ''}`).includes(t));
      const porTema = [...cfg.temas].some((t) => noTema[t]?.(p));
      return porTexto || porTema;
    });
  }
  // acidentes de um osso, um lado só (direito ou da linha média), sem repetir nome
  function acidentesDe(p, lado = null) {
    const vistos = new Set(), out = [];
    const todos = landmarks.entries(p.id);
    const l = lado || (todos.some((x) => x.side === 'r') ? 'r' : 'l');
    for (const lm of todos) {
      if (lm.side !== l && lm.side !== 'm') continue;
      if (!lm.info?.[0] || vistos.has(lm.key)) continue;
      vistos.add(lm.key); out.push(lm);
    }
    return out;
  }
  // acidentes ósseos que entram: dos ossos escolhidos pelos temas, ou cujo nome bate com o texto digitado
  function poolAcidentes() {
    if (!acidOk || !cfg.sistemas.has('esqueleto')) return [];
    const termos = termosTexto(), out = [];
    for (const p of parts) {
      if (p.system !== 'esqueleto' || p.real === false) continue;
      const lista = acidentesDe(p); if (!lista.length) continue;
      const porTema = [...cfg.temas].some((t) => noTema[t]?.(p));
      const ossoNoTexto = termos.length && termos.some((t) => norm(`${p.name} ${p.latin || ''}`).includes(t));
      for (const lm of lista) {
        const noTexto = termos.length && termos.some((t) => norm(`${lm.info[0]} ${lm.info[1] || ''}`).includes(t));
        if (porTema || ossoNoTexto || noTexto) out.push({ bone: p, lm });
      }
    }
    return out;
  }

  // ---------- tela de montar ----------
  function montar() {
    const box = el.setup;
    const chip = (grupo, id, label, on) => `<button type="button" class="qz-chip${on ? ' on' : ''}" data-g="${grupo}" data-id="${id}" aria-pressed="${on}"><span class="qz-check" aria-hidden="true"></span>${esc(label)}</button>`;
    box.innerHTML = `
      <div class="qz-card">
        <h2>Monte seu quiz</h2>
        <p class="qz-label">Temas</p>
        <div class="qz-chips">${TEMAS.map(([id, l]) => chip('temas', id, l, cfg.temas.has(id))).join('')}</div>
        <label class="qz-texto"><span>+ digite o que você quer testar</span>
          <input type="search" placeholder="Ex.: coração, rim, trocânter (separe por vírgula)" value="${esc(cfg.texto)}" autocomplete="off"></label>
        <p class="qz-label">Sistemas</p>
        <div class="qz-chips">${SISTEMAS.map(([id, l]) => chip('sistemas', id, l, cfg.sistemas.has(id))).join('')}</div>
        <p class="qz-label">Tipo de pergunta</p>
        <div class="qz-chips">${TIPOS.map(([id, l]) => chip('tipos', id, l, cfg.tipos.has(id))).join('')}</div>
        <p class="qz-label">Modo</p>
        <div class="qz-chips">${chip('pratica', 'on', 'Prova prática: 30 s por estação, escrevendo o nome', cfg.pratica)}</div>
        <p class="qz-label">Quantas perguntas</p>
        <div class="qz-chips">${QTDS.map((n) => `<button type="button" class="qz-chip qz-n${cfg.qtd === n ? ' on' : ''}" data-g="qtd" data-id="${n}">${n}</button>`).join('')}</div>
        <p class="qz-conta" aria-live="polite"></p>
        <button type="button" class="btn qz-go">Começar</button>
      </div>`;
    box.querySelector('.qz-texto input').addEventListener('input', (e) => { cfg.texto = e.target.value; guardar(); contar(); });
    box.onclick = (e) => {
      const b = e.target.closest('.qz-chip'); if (b) {
        if (b.dataset.g === 'qtd') { cfg.qtd = +b.dataset.id; for (const c of box.querySelectorAll('.qz-n')) c.classList.toggle('on', c === b); }
        else if (b.dataset.g === 'pratica') { cfg.pratica = !cfg.pratica; b.classList.toggle('on', cfg.pratica); b.setAttribute('aria-pressed', cfg.pratica); }
        else { const s = cfg[b.dataset.g]; s.has(b.dataset.id) ? s.delete(b.dataset.id) : s.add(b.dataset.id); b.classList.toggle('on'); b.setAttribute('aria-pressed', b.classList.contains('on')); }
        guardar(); contar(); return;
      }
      if (e.target.closest('.qz-go')) comecar();
    };
    contar();
  }
  function contar() {
    const conta = el.setup.querySelector('.qz-conta'); if (!conta) return;
    const pr = cfg.pratica, tem3 = pr || T3D.some((t) => cfg.tipos.has(t));
    const n = pool().filter((p) => pr || tiposDe(p).length).length, a = tem3 ? poolAcidentes().length : 0, termos = !pr && cfg.temas.has('terminologia');
    const temTipo3D = pr || cfg.tipos.size > 0;
    const ok = ((n + a) > 0 && temTipo3D) || termos;
    const partes = [];
    if (n) partes.push(`${n} estrutura${n === 1 ? '' : 's'}`);
    if (a) partes.push(`${a} acidente${a === 1 ? '' : 's'} ósseo${a === 1 ? '' : 's'}`);
    if (termos) partes.push(`${TERMOS.length} perguntas de terminologia`);
    conta.textContent = !ok
      ? ((n + a) && !temTipo3D ? 'Escolha pelo menos um tipo de pergunta.' : 'Nada escolhido ainda: marque um tema, um sistema ou digite algo.')
      : partes.join(' + ');
    el.setup.querySelector('.qz-go').disabled = !ok;
  }

  // ---------- perguntas ----------
  function gerar(qtd, so = null) {
    if (so) return so.map((q) => ({ ...q })); // refazer as erradas
    const pr = cfg.pratica;
    const P = shuffle(pool().filter((p) => p.real !== false && (pr || tiposDe(p).length)));
    const tipos = pr ? ['qual'] : [...cfg.tipos].filter((t) => T3D.includes(t)); // os que servem para acidente ósseo
    const A = tipos.length ? shuffle(poolAcidentes()) : [];
    const out = [];
    const termos = !pr && cfg.temas.has('terminologia') ? shuffle(TERMOS) : [];
    const n3D = P.length + A.length;
    // mistura: proporção de terminologia pelo tamanho do que foi escolhido
    const nTerm = !termos.length ? 0 : !n3D ? qtd : Math.round(qtd * Math.min(0.5, termos.length / (termos.length + n3D)) + 0.5);
    for (let k = 0; k < nTerm && k < termos.length; k++) out.push({ tipo: 'termo', ...termos[k] });
    // acidentes ósseos: cerca de metade do que sobra quando há ossos (ou tudo, se só eles entraram)
    const resto = qtd - out.length;
    const nAcid = !A.length || !tipos.length ? 0 : !P.length ? resto : Math.min(A.length, Math.round(resto * (P.some((p) => p.system === 'esqueleto') ? 0.5 : 0.35)));
    for (let k = 0; k < nAcid; k++) {
      const { bone, lm } = A[k % A.length];
      let tipo = tipos[(Math.random() * tipos.length) | 0];
      if (tipo === 'latim' && !lm.info[1]) tipo = 'qual';
      out.push({ tipo, acid: true, bone: bone.id, key: lm.key, side: lm.side, escrita: pr });
    }
    let i = 0;
    while (out.length < qtd && P.length) {
      const p = P[i % P.length]; i++;
      const ts = pr ? ['qual'] : tiposDe(p);
      let tipo = ts[(Math.random() * ts.length) | 0];
      if (tipo === 'latim' && !p.latin) tipo = ts.find((t) => t !== 'latim') || 'qual';
      const campos = tipo === 'ficha' ? camposDe(p.id) : null;
      out.push({ tipo, id: p.id, campo: campos?.[(Math.random() * campos.length) | 0], escrita: pr });
      if (i > qtd * 3) break;
    }
    return shuffle(out).slice(0, qtd);
  }
  function escolher(certa, lista) {
    const escolhidas = [];
    for (const nome of lista) {
      if (escolhidas.length >= 3) break;
      if (base(nome) !== base(certa) && !escolhidas.some((x) => base(x) === base(nome))) escolhidas.push(nome);
    }
    return shuffle([certa, ...escolhidas]);
  }
  function alternativas(p, campo) {
    // sem quem contém a estrutura (ex.: "Fígado" numa pergunta de segmento hepático: também estaria "certo")
    const bp = p.real ? app.boxOf(p) : null;
    const todos = parts.filter((q) => q !== p && q[campo] && q.system === p.system && !(bp && q.real && app.boxOf(q).containsBox(bp)));
    const perto = todos.filter((q) => q.region === p.region), mesmaArea = todos.filter((q) => area(q) === area(p));
    return escolher(p[campo], [...shuffle(perto), ...shuffle(mesmaArea), ...shuffle(todos)].map((q) => q[campo]));
  }
  // alternativas de acidente: primeiro do mesmo osso, depois de ossos da mesma região
  function alternativasAcid(bone, lm, i) {
    const doOsso = acidentesDe(bone).filter((x) => x.key !== lm.key);
    const vizinhos = parts.filter((q) => q !== bone && q.system === 'esqueleto' && q.region === bone.region).flatMap((q) => acidentesDe(q));
    const outros = parts.filter((q) => q.system === 'esqueleto' && area(q) === area(bone) && q !== bone).flatMap((q) => acidentesDe(q));
    return escolher(lm.info[i], [...shuffle(doOsso), ...shuffle(vizinhos), ...shuffle(outros)].map((x) => x.info[i]).filter(Boolean));
  }

  async function comecar(refazer = null) {
    await landmarks.ready;
    if (!refazer) { // os modelos dos sistemas escolhidos precisam estar baixados para entrarem no sorteio
      const go = el.setup.querySelector('.qz-go'); if (go) { go.disabled = true; go.textContent = 'Carregando modelos…'; }
      await Promise.all([...cfg.sistemas].map((s) => app.ensureLayer(s)));
      if (go) { go.disabled = false; go.textContent = 'Começar'; }
    }
    const lista = gerar(cfg.qtd, refazer);
    if (!lista.length) return;
    // guarda como estavam as camadas para devolver no fim
    camadasAntes ??= { layers: JSON.parse(JSON.stringify(state.layers)), tirar: state.tirar };
    run = { perguntas: lista, i: -1, acertos: 0, erros: [], atual: null, travado: false, tentativas: 0 };
    el.setup.hidden = true; el.result.hidden = true; el.bar.hidden = false;
    // baixa os modelos que vão ser usados
    const precisa = new Set(lista.filter((q) => q.id).map((q) => parts.find((p) => p.id === q.id)?.system).filter(Boolean));
    precisa.add('esqueleto');
    el.prompt.textContent = 'Carregando modelos…'; el.opts.innerHTML = ''; el.feedback.textContent = '';
    await Promise.all([...precisa].map((s) => app.ensureLayer(s)));
    proxima();
  }

  // O que aparece na pergunta: só a estrutura e o que importa em volta dela.
  // - tira quem "embrulha" a estrutura (ex.: o fígado inteiro por cima dos segmentos hepáticos)
  // - "qual": só a vizinhança (perto), o resto do corpo sai da frente
  function conjunto(p, sistemas, modo) {
    const bp = app.boxLado(p), c = bp.getCenter(new THREE.Vector3()); // estrutura par: a vizinhança do lado direito
    const vol = (b) => { const s = b.getSize(new THREE.Vector3()); return Math.max(s.x * s.y * s.z, 1e-9); };
    const vp = vol(bp), r = bp.getSize(new THREE.Vector3()).length() / 2;
    const perto = Math.max(0.12, r * 3);
    const set = new Set([p]);
    // "qual": de contexto, só as estruturas da mesma região e do mesmo sistema (os outros brônquios, os outros
    // segmentos do fígado...). Região com pouca coisa: as do mesmo sistema que estão perto.
    if (modo === 'qual') {
      const mesmas = parts.filter((q) => q !== p && q.real && q.system === p.system && q.region === p.region && !(q.system === 'musculos' && q.camada <= state.tirar));
      const lista = mesmas.length >= 2 ? mesmas : parts.filter((q) => q !== p && q.real && q.system === p.system && app.boxLado(q).distanceToPoint(c) < perto);
      for (const q of lista) {
        const bq = app.boxLado(q);
        if (bq.containsBox(bp) && vol(bq) > vp * 3) continue; // quem embrulha a estrutura
        set.add(q);
      }
      return set;
    }
    for (const q of parts) {
      if (q === p || !q.real || !sistemas.includes(q.system)) continue;
      if (q.system === 'musculos' && q.camada <= state.tirar) continue;
      const bq = app.boxLado(q);
      if (q.system === p.system && bq.containsBox(bp) && vol(bq) > vp * 3) continue;
      if (modo === 'qual' && bq.distanceToPoint(c) > perto) continue;
      set.add(q);
    }
    return set;
  }
  // "onde": o que é de outra região e fica em cima da região perguntada (pulmão por cima dos brônquios,
  // costelas por cima do pulmão...) fica translúcido; as estruturas da região continuam normais para tocar
  function tapando(p, set) {
    const reg = new THREE.Box3();
    for (const q of set) if (q.region === p.region && q.system === p.system) reg.union(app.boxLado(q));
    reg.expandByScalar(0.01);
    const out = new Set();
    for (const q of set) if (q !== p && !(q.region === p.region && q.system === p.system) && app.boxLado(q).intersectsBox(reg)) out.add(q);
    return out;
  }

  // "qual": tira o que fica entre a câmera (onde ela vai parar) e a estrutura. O resto da vizinhança
  // continua translúcido em volta, para dar a noção de onde ela está.
  function tirarDaFrente(p) {
    const cam = state.anim?.p1; if (!cam || !state.quizSet) return;
    const pts = [...app.samplePoints(p, 14), app.boxLado(p).getCenter(new THREE.Vector3())];
    const rc = new THREE.Raycaster(); rc.firstHitOnly = true;
    for (const q of [...state.quizSet]) {
      if (q === p) continue;
      if (app.boxLado(q).containsPoint(cam)) { state.quizSet.delete(q); continue; }
      for (const pt of pts) {
        const d = cam.distanceTo(pt);
        rc.set(cam, pt.clone().sub(cam).normalize()); rc.far = d - 0.003;
        if (rc.intersectObject(q.group, true).length) { state.quizSet.delete(q); break; }
      }
    }
  }

  function mostrarSistemas(sistemas, tirar = 0) {
    for (const k of Object.keys(state.layers)) state.layers[k].visible = sistemas.includes(k), state.layers[k].opacity = 1;
    state.tirar = tirar;
  }
  let cortado = null;
  function limpar() {
    pararRelogio();
    landmarks.hide();
    if (cortado) { cortado.material.clippingPlanes = []; cortado.material.needsUpdate = true; cortado = null; }
    state.selected = null; state.ghost = false; state.isolated = null; state.quizSet = null; state.quizGhost = null;
  }

  async function proxima() {
    run.i++; run.tentativas = 0; run.travado = false;
    el.feedback.textContent = ''; el.feedback.className = 'quiz-feedback';
    el.skip.textContent = 'Pular';
    limpar();
    if (run.i >= run.perguntas.length) return resultado();
    const q = run.perguntas[run.i];
    el.prog.textContent = `${run.i + 1} de ${run.perguntas.length}`;
    if (q.tipo === 'termo') {
      run.atual = { ...q };
      mostrarSistemas(['esqueleto']); app.applyLayers(); app.paint();
      el.prompt.textContent = q.p;
      opcoes(shuffle([q.r, ...q.e]), q.r);
      return;
    }
    if (q.acid) return perguntaAcidente(q);
    const p = parts.find((x) => x.id === q.id);
    run.atual = { ...q, part: p, nome: p.name, latim: p.latin };
    const sist = p.system === 'esqueleto' ? ['esqueleto'] : [p.system, 'esqueleto'];
    el.opts.classList.toggle('longas', q.tipo === 'ficha');
    if (q.tipo === 'onde' || q.tipo === 'caso') {
      // músculo: tira as camadas de cima para ele ficar à mostra
      mostrarSistemas(sist, p.system === 'musculos' ? Math.max(0, (p.camada || 1) - 1) : 0);
      state.quizSet = conjunto(p, sist, 'onde');
      state.quizGhost = tapando(p, state.quizSet);
      if (q.tipo === 'caso') { el.prompt.innerHTML = '<span></span> <strong>Toque na estrutura.</strong>'; el.prompt.querySelector('span').textContent = FICHAS[p.id].q; }
      else { el.prompt.innerHTML = 'Toque em: <strong></strong>'; el.prompt.querySelector('strong').textContent = p.name; }
      el.opts.innerHTML = '';
      app.applyLayers(); app.paint();
      app.frameQuiz(p, 'onde');
      return;
    }
    // qual / latim: a estrutura destacada; em volta, só a vizinhança (opaca)
    mostrarSistemas(sist);
    state.quizSet = conjunto(p, sist, 'qual');
    if (q.escrita) { el.prompt.textContent = 'Qual é a estrutura destacada?'; escrever(p.name, p.latin); }
    else if (q.tipo === 'ficha') {
      const certa = run.atual.certa = FICHAS[p.id][q.campo];
      el.prompt.innerHTML = `${ROTULO[q.campo]} de: <strong></strong>`; el.prompt.querySelector('strong').textContent = p.name;
      opcoes(alternativasFicha(p, q.campo), certa);
    }
    else if (q.tipo === 'qual') { el.prompt.textContent = 'Qual é a estrutura destacada?'; opcoes(alternativas(p, 'name'), p.name); }
    else { el.prompt.innerHTML = 'Nome em latim de: <strong></strong>'; el.prompt.querySelector('strong').textContent = p.name; opcoes(alternativas(p, 'latin'), p.latin); }
    state.selected = p; state.ghost = false;
    app.applyLayers(); app.paint();
    app.frameQuiz(p, 'qual'); // escolhe o lado com a vizinhança ainda opaca (o que menos tapa a estrutura)
    tirarDaFrente(p);
    app.applyLayers(); // vizinhança continua opaca: o que tapava a estrutura já saiu do conjunto
  }

  async function perguntaAcidente(q) {
    const bone = parts.find((x) => x.id === q.bone);
    const lista = acidentesDe(bone, q.side === 'm' ? null : q.side);
    const lm = lista.find((x) => x.key === q.key) || landmarks.entries(bone.id).find((x) => x.key === q.key);
    const nome = lm.info[0], latim = lm.info[1];
    run.atual = { ...q, part: bone, lm, nome, latim, osso: bone.name };
    const meu = run;
    // o osso sozinho, inteiro, na cor normal
    mostrarSistemas(['esqueleto']);
    state.isolated = bone; app.applyLayers(); app.paint();
    // osso par feito numa peça só (os dois lados): corta o outro lado
    const todos = landmarks.entries(bone.id);
    if (lm.side !== 'm' && todos.some((x) => x.side === 'r') && todos.some((x) => x.side === 'l')) {
      bone.material.clippingPlanes = [new THREE.Plane(new THREE.Vector3(lm.side === 'r' ? -1 : 1, 0, 0), 0)];
      bone.material.needsUpdate = true; cortado = bone;
    }
    const onde = q.tipo === 'onde';
    if (onde) { el.prompt.innerHTML = 'Toque no ponto: <strong></strong> <small></small>'; el.prompt.querySelector('strong').textContent = nome; }
    else if (q.tipo === 'qual') { el.prompt.innerHTML = 'Qual acidente ósseo está marcado? <small></small>'; }
    else { el.prompt.innerHTML = 'Nome em latim de: <strong></strong> <small></small>'; el.prompt.querySelector('strong').textContent = nome; }
    el.prompt.querySelector('small').textContent = `(${bone.name})`;
    if (onde) el.opts.innerHTML = '';
    else if (q.escrita) escrever(nome, latim);
    else opcoes(alternativasAcid(bone, lm, q.tipo === 'qual' ? 0 : 1), q.tipo === 'qual' ? nome : latim);
    const alvo = await landmarks.quizShow(bone, onde ? lista : [lm], lm, q.tipo);
    if (run !== meu || run.atual?.lm !== lm || !alvo) return;
    // câmera: de frente para a superfície do osso no ponto ("onde": um pouco de lado, para não entregar)
    const n = alvo.normal ? alvo.normal.clone() : new THREE.Vector3(0, 0, 1);
    if (onde) {
      const ax = Math.abs(n.x) > Math.abs(n.z) ? new THREE.Vector3(Math.sign(n.x), 0, 0) : new THREE.Vector3(0, 0, Math.sign(n.z) || 1);
      n.add(ax).normalize();
      const b = new THREE.Box3(); for (const x of lista) b.expandByPoint(new THREE.Vector3(...x.anchor));
      const c = b.getCenter(new THREE.Vector3());
      app.fitSphere(c, Math.max(b.getSize(new THREE.Vector3()).length() / 2 * 1.15, c.distanceTo(alvo.anchor) + 0.02, 0.05), n);
    } else {
      // na direção da superfície, puxada para o lado (frente/trás/lateral) mais próximo: o osso fica reconhecível
      const ax = Math.abs(n.x) > Math.abs(n.z) ? new THREE.Vector3(Math.sign(n.x), 0, 0) : new THREE.Vector3(0, 0, Math.sign(n.z) || 1);
      n.multiplyScalar(0.7).addScaledVector(ax, 0.55).add(new THREE.Vector3(0, 0.1, 0)).normalize();
      // osso pequeno: ele inteiro; osso comprido: boa parte dele, para dar para saber onde é
      // (pelos pontos daquele lado: alguns ossos pares são uma peça só com os dois lados)
      const b = new THREE.Box3(); for (const x of lista) b.expandByPoint(new THREE.Vector3(...x.anchor));
      const r = b.getSize(new THREE.Vector3()).length() / 2;
      const c = r < 0.16 ? b.getCenter(new THREE.Vector3()) : alvo.anchor.clone().lerp(b.getCenter(new THREE.Vector3()), 0.35);
      app.fitSphere(c, Math.max(Math.min(r * 1.05, 0.17), c.distanceTo(alvo.anchor) + 0.01, 0.022), n);
    }
  }

  // alternativas de ficha: o mesmo campo de outros músculos, primeiro os da mesma região
  function alternativasFicha(p, campo) {
    const todos = parts.filter((q) => q !== p && q.system === p.system && FICHAS[q.id]?.[campo]);
    const perto = todos.filter((q) => q.region === p.region), mesmaArea = todos.filter((q) => area(q) === area(p));
    return escolher(FICHAS[p.id][campo], [...shuffle(perto), ...shuffle(mesmaArea), ...shuffle(todos)].map((q) => FICHAS[q.id][campo]));
  }

  // ---------- prova prática: resposta escrita, com tempo ----------
  let relogio = null, avanca = null;
  function pararRelogio() { clearInterval(relogio); clearTimeout(avanca); relogio = avanca = null; }
  const lev = (a, b) => { // distância de edição (para perdoar erro de digitação)
    let ant = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) { const at = [i]; for (let j = 1; j <= b.length; j++) at[j] = Math.min(ant[j] + 1, at[j - 1] + 1, ant[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); ant = at; }
    return ant[b.length];
  };
  // sem o tipo da estrutura ("músculo", "osso"...), artigos e pontuação; palavras em ordem alfabética
  const limpa = (s) => base(s).replace(/[^a-z0-9 ]/g, ' ').split(' ').filter((w) => w && !/^(musculos?|ossos?|nervos?|arterias?|veias?|ligamentos?|o|a|os|as|de|do|da|dos|das|e)$/.test(w)).sort().join(' ');
  function confere(dada, ...certas) {
    const a = limpa(dada); if (!a) return false;
    return certas.filter(Boolean).some((c) => { const b = limpa(c); return b && (a === b || lev(a, b) <= (b.length >= 12 ? 2 : b.length >= 6 ? 1 : 0)); });
  }
  function escrever(certa, latim) {
    el.opts.onclick = null;
    el.opts.innerHTML = '<form class="qz-escrita"><input type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Escreva o nome" aria-label="Nome da estrutura"><button class="btn">Responder</button></form>';
    const f = el.opts.querySelector('form'), inp = f.querySelector('input'), meu = run, a = run.atual;
    a.certa = certa;
    const fechar = () => { pararRelogio(); run.travado = true; inp.disabled = true; f.querySelector('button').disabled = true; a.dada = inp.value.trim(); };
    f.onsubmit = (e) => {
      e.preventDefault();
      if (run !== meu || run.atual !== a || run.travado || !inp.value.trim()) return;
      fechar(); registrar(confere(inp.value, certa, latim), certa); el.skip.focus();
    };
    if (matchMedia('(pointer: fine)').matches) inp.focus(); // no celular o teclado taparia o modelo antes de a pessoa olhar
    const fim = Date.now() + TEMPO_ESTACAO * 1000, base0 = el.prog.textContent;
    const bate = () => {
      if (run !== meu || run.atual !== a) return pararRelogio();
      const s = Math.max(0, Math.ceil((fim - Date.now()) / 1000));
      el.prog.textContent = `${base0} · ${s} s`;
      if (s > 0) return;
      fechar(); registrar(false, certa); el.feedback.textContent = `Tempo! Resposta: ${certa}`;
      avanca = setTimeout(() => { if (run === meu && run.atual === a) proxima(); }, 3500); // como na bancada: a fila anda
    };
    relogio = setInterval(bate, 250); bate();
  }

  function opcoes(lista, certa) {
    el.opts.innerHTML = lista.map((t) => `<button type="button" class="qz-opt">${esc(t)}</button>`).join('');
    el.opts.onclick = (e) => {
      const b = e.target.closest('.qz-opt'); if (!b || run.travado) return;
      run.travado = true;
      const ok = b.textContent === certa;
      for (const o of el.opts.querySelectorAll('.qz-opt')) { o.disabled = true; if (o.textContent === certa) o.classList.add('certa'); }
      if (!ok) b.classList.add('errada');
      registrar(ok, certa);
    };
  }

  function registrar(ok, certa) {
    const a = run.atual;
    if (ok) run.acertos++;
    else {
      const texto = a.tipo === 'termo' ? `${a.p} → ${a.r}` : a.tipo === 'latim' ? `${a.nome} → ${a.latim}` : a.tipo === 'ficha' ? `${a.nome}: ${ROTULO[a.campo].toLowerCase()} → ${certa}`
        : a.tipo === 'caso' ? `${a.nome} (caso clínico)` : a.dada ? `${a.nome} (você escreveu: ${a.dada})` : a.nome;
      run.erros.push({ q: { tipo: a.tipo, id: a.id, p: a.p, r: a.r, e: a.e, acid: a.acid, bone: a.bone, key: a.key, side: a.side, campo: a.campo, escrita: a.escrita }, texto: a.acid ? `${texto} (${a.osso})` : texto });
    }
    el.feedback.textContent = ok ? 'Isso!' : `Resposta: ${certa}`;
    el.feedback.className = `quiz-feedback ${ok ? 'ok' : 'err'}`;
    if (a.tipo === 'caso') { // a explicação do caso
      el.opts.innerHTML = '<p class="qz-nota"><b></b> <span></span></p>';
      el.opts.querySelector('b').textContent = `${a.nome}:`; el.opts.querySelector('span').textContent = FICHAS[a.id]?.c || '';
    }
    el.skip.textContent = run.i + 1 >= run.perguntas.length ? 'Ver resultado' : 'Próxima';
    run.travado = 'esperando';
  }

  // toque no 3D (perguntas "onde fica")
  function tocar(p, ev) {
    if (!run || !run.atual || !['onde', 'caso'].includes(run.atual.tipo) || run.travado) return;
    const a = run.atual;
    if (a.acid) {
      const lm = ev && landmarks.quizPick(ev.clientX, ev.clientY);
      if (!lm) { el.feedback.textContent = 'Toque em um dos pontos laranja.'; el.feedback.className = 'quiz-feedback'; return; }
      if (lm.key === a.lm.key) {
        landmarks.quizMark(lm, true); run.travado = true;
        if (run.tentativas === 0) registrar(true); else { registrar(false, a.nome); el.feedback.textContent = `Achou na ${run.tentativas + 1}ª tentativa.`; }
        return;
      }
      run.tentativas++;
      landmarks.quizMark(lm, false);
      el.feedback.textContent = `Esse é: ${lm.info[0]}. Tente de novo.`; el.feedback.className = 'quiz-feedback err';
      if (run.tentativas >= 3) revelar();
      return;
    }
    if (!p) return;
    const alvo = a.part;
    if (p === alvo || base(p.name) === base(alvo.name)) {
      app.flash(p, 0x22c55e); run.travado = true;
      if (run.tentativas === 0) { registrar(true); } else { registrar(false, alvo.name); el.feedback.textContent = `Achou na ${run.tentativas + 1}ª tentativa.`; }
      return;
    }
    run.tentativas++;
    app.flash(p, 0xef4444, 600);
    el.feedback.textContent = `Esse é: ${p.name}. Tente de novo.`; el.feedback.className = 'quiz-feedback err';
    if (run.tentativas >= 3) revelar();
  }
  function revelar() {
    const a = run.atual;
    run.travado = true;
    if (a.acid) landmarks.quizMark(a.lm, true);
    else { state.selected = a.part; app.paint(); app.frameQuiz(a.part, 'qual'); }
    registrar(false, a.nome);
  }

  function pular() {
    if (!run) return;
    if (run.travado === 'esperando') return proxima();
    if (run.travado) return;
    if (['onde', 'caso'].includes(run.atual.tipo)) return revelar();
    // múltipla escolha: mostra a certa e conta como erro
    const a = run.atual;
    pararRelogio();
    for (const x of el.opts.querySelectorAll('.qz-escrita input, .qz-escrita button')) x.disabled = true;
    const certa = a.certa ?? (a.tipo === 'termo' ? a.r : a.tipo === 'latim' ? a.latim : a.nome);
    run.travado = true;
    for (const o of el.opts.querySelectorAll('.qz-opt')) { o.disabled = true; if (o.textContent === certa) o.classList.add('certa'); }
    registrar(false, certa);
  }

  function resultado() {
    el.bar.hidden = true;
    limpar(); app.applyLayers(); app.paint();
    const n = run.perguntas.length, pct = Math.round((run.acertos / n) * 100);
    el.result.hidden = false;
    el.result.innerHTML = `
      <div class="qz-card">
        <h2>${pct >= 80 ? 'Mandou bem!' : pct >= 50 ? 'Bom treino!' : 'Vamos treinar mais?'}</h2>
        <p class="qz-placar"><strong>${run.acertos}</strong> de ${n} certas <span>(${pct}%)</span></p>
        ${run.erros.length ? `<p class="qz-label">Para revisar</p><ul class="qz-erros">${run.erros.map((e) => `<li>${esc(e.texto)}</li>`).join('')}</ul>` : '<p class="qz-label">Nenhum erro. 👏</p>'}
        <div class="qz-acoes">
          ${run.erros.length ? '<button type="button" class="btn" data-a="erradas">Refazer as erradas</button>' : ''}
          <button type="button" class="btn ${run.erros.length ? 'ghost' : ''}" data-a="de-novo">Novo quiz igual</button>
          <button type="button" class="btn ghost" data-a="montar">Mudar temas</button>
        </div>
      </div>`;
    el.result.onclick = (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
      if (a === 'erradas') comecar(run.erros.map((x) => x.q));
      else if (a === 'de-novo') comecar();
      else abrirMontar();
    };
  }

  function abrirMontar() {
    run = null;
    el.bar.hidden = true; el.result.hidden = true; el.setup.hidden = false;
    limpar(); app.applyLayers(); app.paint();
    montar();
  }

  el.skip.addEventListener('click', pular);
  el.exit.addEventListener('click', abrirMontar);

  return {
    abrir() { abrirMontar(); },
    fechar() {
      run = null; el.bar.hidden = el.setup.hidden = el.result.hidden = true;
      limpar();
      if (camadasAntes) { Object.assign(state.layers, camadasAntes.layers); state.tirar = camadasAntes.tirar; camadasAntes = null; }
    },
    tocar,
  };
}
