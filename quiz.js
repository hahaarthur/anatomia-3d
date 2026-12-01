// Quiz: a pessoa monta o próprio teste (temas, sistemas, tipo de pergunta ou um texto livre)
// e responde em cima do modelo 3D. No fim, vê o resultado e pode refazer só as que errou.
import TERMOS from './quiz-termos.js';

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
const TIPOS = [['qual', 'Qual é esta estrutura?'], ['onde', 'Onde fica? (tocar no 3D)'], ['latim', 'Nome em latim']];
const QTDS = [10, 20, 30];
const NEURO = /^(nervos-cranianos|nucleos-nervos-cranianos|ramos-trigemeo|ramos-facial|partes-vestibulococlear|arterias-cerebrais|seios-durais|veias-encefalo)$/;

const norm = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
// nome sem o lado ("direito/esquerdo") para não oferecer duas alternativas iguais
const base = (s) => norm(s).replace(/\b(direit[oa]s?|esquerd[oa]s?)\b/g, '').replace(/\s+/g, ' ').trim();

export function createQuiz(app) {
  const { parts, state, AREA_OF_REGION, el } = app;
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
  };
  const guardar = () => { try { localStorage.setItem('quiz-config', JSON.stringify({ temas: [...cfg.temas], sistemas: [...cfg.sistemas], tipos: [...cfg.tipos], texto: cfg.texto, qtd: cfg.qtd })); } catch {} };

  let run = null; // { perguntas, i, acertos, erros, atual, travado, tentativas }
  let camadasAntes = null;

  // estruturas que entram, pelas escolhas
  function pool() {
    const termos = cfg.texto.split(/[,;]/).map((t) => norm(t.trim())).filter(Boolean);
    return parts.filter((p) => {
      if (!cfg.sistemas.has(p.system)) return false;
      const porTexto = termos.length && termos.some((t) => norm(`${p.name} ${p.latin || ''}`).includes(t));
      const porTema = [...cfg.temas].some((t) => noTema[t]?.(p));
      return porTexto || porTema;
    });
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
          <input type="search" placeholder="Ex.: coração, rim, nervo vago (separe por vírgula)" value="${esc(cfg.texto)}" autocomplete="off"></label>
        <p class="qz-label">Sistemas</p>
        <div class="qz-chips">${SISTEMAS.map(([id, l]) => chip('sistemas', id, l, cfg.sistemas.has(id))).join('')}</div>
        <p class="qz-label">Tipo de pergunta</p>
        <div class="qz-chips">${TIPOS.map(([id, l]) => chip('tipos', id, l, cfg.tipos.has(id))).join('')}</div>
        <p class="qz-label">Quantas perguntas</p>
        <div class="qz-chips">${QTDS.map((n) => `<button type="button" class="qz-chip qz-n${cfg.qtd === n ? ' on' : ''}" data-g="qtd" data-id="${n}">${n}</button>`).join('')}</div>
        <p class="qz-conta" aria-live="polite"></p>
        <button type="button" class="btn qz-go">Começar</button>
      </div>`;
    box.querySelector('.qz-texto input').addEventListener('input', (e) => { cfg.texto = e.target.value; guardar(); contar(); });
    box.onclick = (e) => {
      const b = e.target.closest('.qz-chip'); if (b) {
        if (b.dataset.g === 'qtd') { cfg.qtd = +b.dataset.id; for (const c of box.querySelectorAll('.qz-n')) c.classList.toggle('on', c === b); }
        else { const s = cfg[b.dataset.g]; s.has(b.dataset.id) ? s.delete(b.dataset.id) : s.add(b.dataset.id); b.classList.toggle('on'); b.setAttribute('aria-pressed', b.classList.contains('on')); }
        guardar(); contar(); return;
      }
      if (e.target.closest('.qz-go')) comecar();
    };
    contar();
  }
  function contar() {
    const n = pool().length, termos = cfg.temas.has('terminologia');
    const temTipo3D = cfg.tipos.size > 0;
    const ok = (n > 0 && temTipo3D) || termos;
    el.setup.querySelector('.qz-conta').textContent = !ok
      ? (n && !temTipo3D ? 'Escolha pelo menos um tipo de pergunta.' : 'Nada escolhido ainda: marque um tema, um sistema ou digite algo.')
      : `${n} estrutura${n === 1 ? '' : 's'}${termos ? ` + ${TERMOS.length} perguntas de terminologia` : ''}`;
    el.setup.querySelector('.qz-go').disabled = !ok;
  }

  // ---------- perguntas ----------
  function gerar(qtd, so = null) {
    const P = shuffle(pool().filter((p) => p.real !== false));
    const tipos = [...cfg.tipos];
    const out = [];
    if (so) return so.map((q) => ({ ...q })); // refazer as erradas
    const termos = cfg.temas.has('terminologia') ? shuffle(TERMOS) : [];
    // mistura: proporção de terminologia pelo tamanho do que foi escolhido
    const nTerm = !termos.length ? 0 : !P.length || !tipos.length ? qtd : Math.round(qtd * Math.min(0.5, termos.length / (termos.length + P.length)) + 0.5);
    for (let k = 0; k < nTerm && k < termos.length; k++) out.push({ tipo: 'termo', ...termos[k] });
    let i = 0;
    while (out.length < qtd && P.length && tipos.length) {
      const p = P[i % P.length]; i++;
      let tipo = tipos[(Math.random() * tipos.length) | 0];
      if (tipo === 'latim' && !p.latin) tipo = 'qual';
      out.push({ tipo, id: p.id });
      if (i > qtd * 3) break;
    }
    return shuffle(out).slice(0, qtd);
  }
  function alternativas(p, campo) {
    const todos = parts.filter((q) => q !== p && q[campo] && q.system === p.system && base(q[campo]) !== base(p[campo]));
    const perto = todos.filter((q) => q.region === p.region), mesmaArea = todos.filter((q) => area(q) === area(p));
    const escolhidas = [];
    for (const lista of [shuffle(perto), shuffle(mesmaArea), shuffle(todos)]) for (const q of lista) {
      if (escolhidas.length >= 3) break;
      if (!escolhidas.some((x) => base(x) === base(q[campo]))) escolhidas.push(q[campo]);
    }
    return shuffle([p[campo], ...escolhidas]);
  }

  async function comecar(refazer = null) {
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

  function mostrarSistemas(sistemas, tirar = 0) {
    for (const k of Object.keys(state.layers)) state.layers[k].visible = sistemas.includes(k), state.layers[k].opacity = 1;
    state.tirar = tirar;
  }

  function proxima() {
    run.i++; run.tentativas = 0; run.travado = false;
    el.feedback.textContent = ''; el.feedback.className = 'quiz-feedback';
    el.skip.textContent = 'Pular';
    if (run.i >= run.perguntas.length) return resultado();
    const q = run.perguntas[run.i];
    const p = q.id ? parts.find((x) => x.id === q.id) : null;
    run.atual = { ...q, part: p };
    el.prog.textContent = `${run.i + 1} de ${run.perguntas.length}`;
    state.selected = null; state.ghost = false; state.isolated = null;
    if (q.tipo === 'termo') {
      mostrarSistemas(['esqueleto']); app.applyLayers(); app.paint();
      el.prompt.textContent = q.p;
      opcoes(shuffle([q.r, ...q.e]), q.r);
      return;
    }
    const sist = p.system === 'esqueleto' ? ['esqueleto'] : [p.system, 'esqueleto'];
    if (q.tipo === 'onde') {
      // músculo: tira as camadas de cima para ele ficar à mostra
      mostrarSistemas(sist, p.system === 'musculos' ? Math.max(0, (p.camada || 1) - 1) : 0);
      app.applyLayers(); app.paint();
      app.frameRegion(p);
      el.prompt.innerHTML = 'Toque em: <strong></strong>';
      el.prompt.querySelector('strong').textContent = p.name;
      el.opts.innerHTML = '';
      return;
    }
    // qual / latim: a estrutura fica destacada e o resto translúcido em volta
    mostrarSistemas(sist);
    state.selected = p; state.ghost = true;
    app.applyLayers(); app.paint(); app.focusOn(p);
    if (q.tipo === 'qual') { el.prompt.textContent = 'Qual é a estrutura destacada?'; opcoes(alternativas(p, 'name'), p.name); }
    else { el.prompt.innerHTML = 'Nome em latim de: <strong></strong>'; el.prompt.querySelector('strong').textContent = p.name; opcoes(alternativas(p, 'latin'), p.latin); }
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
    else run.erros.push({ q: { tipo: a.tipo, id: a.id, p: a.p, r: a.r, e: a.e }, texto: a.tipo === 'termo' ? `${a.p} → ${a.r}` : a.tipo === 'latim' ? `${a.part.name} → ${a.part.latin}` : a.part.name });
    el.feedback.textContent = ok ? 'Isso!' : `Resposta: ${certa}`;
    el.feedback.className = `quiz-feedback ${ok ? 'ok' : 'err'}`;
    el.skip.textContent = run.i + 1 >= run.perguntas.length ? 'Ver resultado' : 'Próxima';
    run.travado = 'esperando';
  }

  // toque no 3D (perguntas "onde fica")
  function tocar(p) {
    if (!run || !run.atual || run.atual.tipo !== 'onde' || run.travado || !p) return;
    const alvo = run.atual.part;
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
    const alvo = run.atual.part;
    run.travado = true;
    state.selected = alvo; app.paint(); app.focusOn(alvo);
    registrar(false, alvo.name);
  }

  function pular() {
    if (!run) return;
    if (run.travado === 'esperando') return proxima();
    if (run.travado) return;
    if (run.atual.tipo === 'onde') return revelar();
    // múltipla escolha: mostra a certa e conta como erro
    const certa = run.atual.tipo === 'termo' ? run.atual.r : run.atual.tipo === 'latim' ? run.atual.part.latin : run.atual.part.name;
    run.travado = true;
    for (const o of el.opts.querySelectorAll('.qz-opt')) { o.disabled = true; if (o.textContent === certa) o.classList.add('certa'); }
    registrar(false, certa);
  }

  function resultado() {
    el.bar.hidden = true;
    state.selected = null; state.ghost = false; app.applyLayers(); app.paint();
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
    state.selected = null; state.ghost = false;
    montar();
  }

  el.skip.addEventListener('click', pular);
  el.exit.addEventListener('click', abrirMontar);

  return {
    abrir() { abrirMontar(); },
    fechar() {
      run = null; el.bar.hidden = el.setup.hidden = el.result.hidden = true;
      if (camadasAntes) { Object.assign(state.layers, camadasAntes.layers); state.tirar = camadasAntes.tirar; camadasAntes = null; }
    },
    tocar,
  };
}
