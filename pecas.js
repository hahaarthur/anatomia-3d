// Aba "Peças reais": fotos de dissecções da Bassett Collection (Stanford, CC BY-SA 4.0),
// com o esquema numerado original e a legenda traduzida.
const REGIOES = [
  ['cabeca-pescoco', 'Cabeça e pescoço'], ['membro-superior', 'Membro superior'], ['torax', 'Tórax'], ['abdome', 'Abdome'],
  ['pelve', 'Pelve e períneo'], ['membro-inferior', 'Membro inferior'], ['dorso', 'Dorso'],
];
const LICENCA = 'https://creativecommons.org/licenses/by-sa/4.0/deed.pt-br';
const FONTE = (id) => `https://lane.stanford.edu/biomed-resources/bassett/bassettView.html?bn=${encodeURIComponent(id)}`;
const CREDITOS = `Créditos das imagens anatômicas
Fotografias e esquemas: David L. Bassett, MD.
Bassett Collection of Stereoscopic Images of Human Anatomy.
© Stanford University (Lane Medical Library).
Licença: Creative Commons Atribuição-CompartilhaIgual 4.0 Internacional (CC BY-SA 4.0) – ${LICENCA}
Alterações: fotos reduzidas e legendas traduzidas para o português. As versões adaptadas seguem a mesma licença.`;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let dados = null, root = null, pontos = {};
const st = { regiao: '', atual: -1, vista: 'foto', teste: false, vistos: new Set(), sel: null };

export async function abrirPecas(el) {
  root = el;
  if (!dados) {
    root.innerHTML = '<p class="pc-msg">Carregando peças…</p>';
    try {
      [dados, pontos] = await Promise.all([
        fetch('pecas/pecas.json').then((r) => r.json()),
        fetch('pecas/pontos.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({})),
      ]);
    }
    catch { root.innerHTML = '<p class="pc-msg">Não foi possível carregar as peças. Verifique a conexão.</p>'; return; }
    root.innerHTML = '';
    montar();
  }
  render();
}

function montar() {
  root.innerHTML = `
    <div class="pc-gallery">
      <header class="pc-head">
        <div><h1>Peças reais</h1><p class="pc-lead">Dissecções reais fotografadas por David L. Bassett (Stanford), com o esquema numerado original.</p></div>
<div class="pc-head-acoes"><button type="button" class="btn" data-act="prova">Prova prática</button>
        <button type="button" class="btn ghost" data-act="creditos">Créditos</button></div>
      </header>
      <div class="pc-chips" role="group" aria-label="Região">
        <button type="button" data-reg="" class="on">Todas</button>
        ${REGIOES.map(([k, n]) => `<button type="button" data-reg="${k}">${n}</button>`).join('')}
      </div>
      <div class="pc-grid"></div>
    </div>
    <div class="pc-view" hidden>
      <div class="pc-bar">
        <button type="button" class="btn ghost" data-act="voltar" aria-label="Voltar para a galeria">‹ Peças</button>
        <div class="pc-nav">
          <button type="button" class="btn ghost icon" data-act="ant" aria-label="Anterior">‹</button>
          <span class="pc-pos"></span>
          <button type="button" class="btn ghost icon" data-act="prox" aria-label="Próxima">›</button>
        </div>
      </div>
      <div class="pc-body">
        <div class="pc-fig">
          <div class="pc-tabs" role="group" aria-label="Vista">
            <button type="button" data-vista="foto">Foto</button><button type="button" data-vista="esquema">Esquema</button><button type="button" data-vista="lado">Os dois</button>
          </div>
          <div class="pc-imgs"></div>
          <p class="pc-credit"></p>
        </div>
        <aside class="pc-leg">
          <h1 class="pc-title"></h1>
          <p class="pc-sub"></p>
          <label class="pc-teste"><input type="checkbox"> Teste-se (esconder os nomes)</label>
          <ol class="pc-list"></ol>
        </aside>
      </div>
    </div>
    <div class="pc-prova" hidden></div>
    <dialog class="pc-dialog">
      <h2>Créditos das imagens anatômicas</h2>
      <p>Fotografias e esquemas: <strong>David L. Bassett, MD</strong>.<br>
      <em>Bassett Collection of Stereoscopic Images of Human Anatomy</em>.<br>© Stanford University (Lane Medical Library).</p>
      <p>Licença: <a href="${LICENCA}" target="_blank" rel="noopener">Creative Commons Atribuição-CompartilhaIgual 4.0 Internacional (CC BY-SA 4.0)</a>.</p>
      <p class="pc-small">Alterações: fotos reduzidas e legendas traduzidas para o português. As versões adaptadas seguem a mesma licença.
      Fonte de cada imagem: <a href="https://lane.stanford.edu/biomed-resources/bassett/" target="_blank" rel="noopener">lane.stanford.edu/biomed-resources/bassett</a>.</p>
      <div class="pc-dialog-actions"><button type="button" class="btn ghost" data-act="copiar">Copiar créditos</button><button type="button" class="btn" data-act="fechar">Fechar</button></div>
    </dialog>`;
  root.addEventListener('click', onClick);
  root.querySelector('.pc-teste input').addEventListener('change', (e) => { st.teste = e.target.checked; st.vistos.clear(); renderLegenda(); marcarSel(); });
}

function lista() { return st.regiao ? dados.filter((p) => p.regiao === st.regiao) : dados; }

function onClick(e) {
  const b = e.target.closest('button, li[data-n]');
  if (!b) return;
  if (b.dataset.reg !== undefined) { st.regiao = b.dataset.reg; return render(); }
  if (b.dataset.idx !== undefined) { st.atual = +b.dataset.idx; st.vistos.clear(); st.sel = null; window.scrollTo?.(0, 0); return render(); }
  if (b.dataset.vista) { st.vista = b.dataset.vista; return renderFig(); }
  if (b.dataset.dot) { // bolinha na foto: mostra o nome (no teste, revela)
    const n = b.dataset.dot;
    if (st.sel === n && (!st.teste || st.vistos.has(n))) st.sel = null; else { st.sel = n; if (st.teste) st.vistos.add(n); }
    renderLegenda(true); return marcarSel();
  }
  if (b.dataset.n) { // item da legenda: acende a bolinha; no teste, revela/esconde o nome
    const n = b.dataset.n;
    if (st.teste) st.vistos.has(n) ? st.vistos.delete(n) : st.vistos.add(n);
    st.sel = st.sel === n && !st.teste ? null : n;
    renderLegenda(); marcarSel();
    if (st.sel && window.matchMedia('(max-width: 1000px)').matches) root.querySelector('.pc-fig')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    return;
  }
  if (e.target.closest('.pc-photo') && !b.dataset.dot) return;
  const L = lista();
  switch (b.dataset.act) {
    case 'voltar': st.atual = -1; return render();
    case 'ant': st.atual = (st.atual - 1 + L.length) % L.length; st.vistos.clear(); st.sel = null; return render();
    case 'prox': st.atual = (st.atual + 1) % L.length; st.vistos.clear(); st.sel = null; return render();
    case 'cheia': { const f = root.querySelector('.pc-fotobox'); const on = f.classList.toggle('cheia'); b.textContent = on ? '✕' : '⤢'; b.setAttribute('aria-label', on ? 'Sair da tela cheia' : 'Ver a foto em tela cheia'); return; }
    case 'prova': return iniciarProva();
    case 'creditos': return root.querySelector('.pc-dialog').showModal();
    case 'fechar': return root.querySelector('.pc-dialog').close();
    case 'copiar': navigator.clipboard?.writeText(CREDITOS).then(() => { b.textContent = 'Copiado!'; setTimeout(() => { b.textContent = 'Copiar créditos'; }, 1500); }); return;
  }
}

export function teclaPecas(e) {
  if (prova) return false;
  if (!root || st.atual < 0 || root.querySelector('.pc-dialog').open) return false;
  if (e.key === 'ArrowRight') { root.querySelector('[data-act=prox]').click(); return true; }
  if (e.key === 'ArrowLeft') { root.querySelector('[data-act=ant]').click(); return true; }
  if (e.key === 'Escape') { const f = root.querySelector('.pc-fotobox.cheia'); if (f) { f.querySelector('[data-act=cheia]').click(); return true; } root.querySelector('[data-act=voltar]').click(); return true; }
  return false;
}

function render() {
  const gal = root.querySelector('.pc-gallery'), view = root.querySelector('.pc-view');
  for (const c of root.querySelectorAll('.pc-chips button')) c.classList.toggle('on', c.dataset.reg === st.regiao);
  const L = lista();
  if (st.atual < 0 || st.atual >= L.length) {
    gal.hidden = false; view.hidden = true;
    root.querySelector('.pc-grid').innerHTML = L.map((p, i) => `
      <button type="button" class="pc-card" data-idx="${i}">
        <img src="pecas/${p.id}-p.jpg" alt="" loading="lazy" width="${p.foto[0]}" height="${p.foto[1]}">
        <span class="pc-card-t">${esc(p.sub)}</span>
        <span class="pc-card-n">${p.itens.length} estruturas</span>
      </button>`).join('');
    return;
  }
  gal.hidden = true; view.hidden = false;
  const p = L[st.atual];
  root.querySelector('.pc-pos').textContent = `${st.atual + 1} de ${L.length}`;
  root.querySelector('.pc-title').textContent = p.sub;
  root.querySelector('.pc-sub').textContent = p.titulo;
  root.querySelector('.pc-teste input').checked = st.teste;
  root.querySelector('.pc-credit').innerHTML = `Foto e esquema: David L. Bassett, Bassett Collection (<a href="${FONTE(p.id)}" target="_blank" rel="noopener">imagem ${esc(p.id)}</a>), © Stanford University, <a href="${LICENCA}" target="_blank" rel="noopener">CC BY-SA 4.0</a>. Foto reduzida; legenda traduzida.`;
  renderFig(); renderLegenda();
}

function renderFig() {
  const p = lista()[st.atual]; if (!p) return;
  for (const b of root.querySelectorAll('.pc-tabs button')) b.classList.toggle('on', b.dataset.vista === st.vista);
  // foto com as bolinhas numeradas por cima (posição em % da foto)
  const pts = pontos[p.id] || {};
  const dots = Object.entries(pts).flatMap(([n, list]) => list.map(([u, v]) =>
    `<button type="button" class="pc-dot" data-dot="${n}" style="left:${(u * 100).toFixed(2)}%;top:${(v * 100).toFixed(2)}%" aria-label="Estrutura ${n}">${n}</button>`)).join('');
  const foto = `<div class="pc-img pc-fotobox"><div class="pc-photo"><img src="pecas/${p.id}.jpg" alt="Foto: ${esc(p.sub)}" width="${p.foto[0]}" height="${p.foto[1]}">${dots}<div class="pc-tag" hidden></div></div>
    <button type="button" class="pc-zoom" data-act="cheia" title="Tela cheia" aria-label="Ver a foto em tela cheia">⤢</button></div>`;
  const esq = `<a class="pc-img pc-esq" href="pecas/${p.id}-n.jpg" target="_blank" rel="noopener" title="Abrir em tamanho grande"><img src="pecas/${p.id}-n.jpg" alt="Esquema numerado: ${esc(p.sub)}" width="640" height="640"></a>`;
  const box = root.querySelector('.pc-imgs');
  box.className = `pc-imgs v-${st.vista}`;
  box.innerHTML = st.vista === 'foto' ? foto : st.vista === 'esquema' ? esq : foto + esq;
  marcarSel();
}

// bolinha escolhida: destaca e mostra o nome ao lado
function marcarSel() {
  const p = lista()[st.atual]; if (!p) return;
  for (const d of root.querySelectorAll('.pc-dot')) d.classList.toggle('sel', d.dataset.dot === st.sel);
  const tag = root.querySelector('.pc-tag'); if (!tag) return;
  const d = st.sel && root.querySelector(`.pc-dot[data-dot="${st.sel}"]`);
  if (!d) { tag.hidden = true; return; }
  const oculto = st.teste && !st.vistos.has(st.sel);
  tag.textContent = `${st.sel}. ${oculto ? '?' : p.itens[+st.sel - 1]}`;
  tag.hidden = false;
  tag.style.left = d.style.left; tag.style.top = d.style.top;
  tag.classList.toggle('esq', parseFloat(d.style.left) > 55); // perto da borda direita: abre para a esquerda
}

function renderLegenda(rolar = false) {
  const p = lista()[st.atual]; if (!p) return;
  const temPonto = pontos[p.id] || {};
  root.querySelector('.pc-list').innerHTML = p.itens.map((t, i) => {
    const n = String(i + 1), oculto = st.teste && !st.vistos.has(n);
    return `<li data-n="${n}" class="${oculto ? 'oculto' : ''}${st.sel === n ? ' sel' : ''}${temPonto[n] ? '' : ' sem-ponto'}"><span class="pc-num">${n}</span><span class="pc-nome">${oculto ? 'toque para ver' : esc(t)}</span></li>`;
  }).join('');
  if (rolar && st.sel) root.querySelector('.pc-list li.sel')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

// ---------- Prova prática: como na bancada, um alfinete por peça, 30 s para escrever o nome ----------
const ESTACOES = 10, SEGUNDOS = 30;
let prova = null; // { fila, i, certas, erros, fim, relogio, respondida }
const semAcento = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const limpa = (s) => semAcento(s).replace(/\b(direit[oa]s?|esquerd[oa]s?)\b/g, ' ').replace(/[^a-z0-9 ]/g, ' ').split(' ')
  .filter((w) => w && !/^(musculos?|ossos?|nervos?|arterias?|veias?|ligamentos?|o|a|os|as|de|do|da|dos|das|e)$/.test(w)).sort().join(' ');
const distancia = (a, b) => {
  let ant = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) { const at = [i]; for (let j = 1; j <= b.length; j++) at[j] = Math.min(ant[j] + 1, at[j - 1] + 1, ant[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); ant = at; }
  return ant[b.length];
};
// aceita o nome com ou sem o que vem entre parênteses e perdoa erro pequeno de digitação
function confere(dada, certa) {
  const a = limpa(dada); if (!a) return false;
  return [certa, certa.replace(/\s*\([^)]*\)/g, '')].some((c) => { const b = limpa(c); return b && (a === b || distancia(a, b) <= (b.length >= 12 ? 2 : b.length >= 6 ? 1 : 0)); });
}
function iniciarProva() {
  const todas = lista().flatMap((p) => Object.keys(pontos[p.id] || {}).filter((n) => p.itens[+n - 1]).map((n) => ({ p, n })));
  for (let i = todas.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [todas[i], todas[j]] = [todas[j], todas[i]]; }
  const fila = [], usadas = new Set(); // uma estrutura por peça, para variar
  for (const x of todas) { if (fila.length === ESTACOES) break; if (!usadas.has(x.p.id)) { usadas.add(x.p.id); fila.push(x); } }
  if (!fila.length) return;
  prova = { fila, i: 0, certas: 0, erros: [] };
  root.querySelector('.pc-gallery').hidden = true;
  const box = root.querySelector('.pc-prova'); box.hidden = false;
  box.onclick = (e) => { const a = e.target.closest('[data-pv]')?.dataset.pv; if (a === 'sair') sairProva(); else if (a === 'prox') proximaEstacao(); else if (a === 'de-novo') { sairProva(); iniciarProva(); } };
  box.onsubmit = (e) => { e.preventDefault(); const v = box.querySelector('input').value.trim(); if (v && !prova.respondida) corrigir(v); };
  estacao();
}
function sairProva() { clearInterval(prova?.relogio); clearTimeout(prova?.avanca); prova = null; const box = root.querySelector('.pc-prova'); box.hidden = true; box.innerHTML = ''; root.querySelector('.pc-gallery').hidden = false; }
function estacao() {
  const t = prova, { p, n } = t.fila[t.i], [u, v] = pontos[p.id][n][0];
  t.respondida = false; t.fim = Date.now() + SEGUNDOS * 1000;
  root.querySelector('.pc-prova').innerHTML = `
    <div class="pc-bar"><span class="pc-pos">Estação ${t.i + 1} de ${t.fila.length}</span><span class="pc-tempo" role="timer"></span><button type="button" class="btn ghost" data-pv="sair">Sair</button></div>
    <div class="pc-img pc-fotobox"><div class="pc-photo"><img src="pecas/${p.id}.jpg" alt="Peça anatômica" width="${p.foto[0]}" height="${p.foto[1]}">
      <span class="pc-dot sel pc-alfinete" style="left:${(u * 100).toFixed(2)}%;top:${(v * 100).toFixed(2)}%">?</span></div></div>
    <form class="pc-resp"><input type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Que estrutura é esta?" aria-label="Nome da estrutura"><button class="btn">Responder</button></form>
    <p class="pc-fb" role="status"></p>
    <p class="pc-credit">Foto: David L. Bassett, Bassett Collection (imagem ${esc(p.id)}), © Stanford University, CC BY-SA 4.0. Foto reduzida.</p>`;
  if (window.matchMedia('(pointer: fine)').matches) root.querySelector('.pc-resp input').focus();
  clearInterval(t.relogio);
  const bate = () => {
    if (prova !== t) return clearInterval(t.relogio);
    const s = Math.max(0, Math.ceil((t.fim - Date.now()) / 1000)), e = root.querySelector('.pc-tempo');
    if (e) { e.textContent = `${s} s`; e.classList.toggle('err', s <= 5); }
    if (!s && !t.respondida) { corrigir(''); t.avanca = setTimeout(() => { if (prova === t) proximaEstacao(); }, 3500); } // a fila anda
  };
  t.relogio = setInterval(bate, 250); bate();
}
function corrigir(dada) {
  const t = prova, { p, n } = t.fila[t.i], certa = p.itens[+n - 1], ok = !!dada && confere(dada, certa);
  t.respondida = true; clearInterval(t.relogio);
  if (ok) t.certas++; else t.erros.push({ certa, dada, peca: p.sub });
  const box = root.querySelector('.pc-prova'), fb = box.querySelector('.pc-fb');
  for (const x of box.querySelectorAll('.pc-resp input, .pc-resp button')) x.disabled = true;
  fb.className = `pc-fb ${ok ? 'ok' : 'err'}`;
  fb.innerHTML = `${ok ? 'Isso!' : dada ? 'Resposta:' : 'Tempo! Resposta:'} <strong>${esc(certa)}</strong> <button type="button" class="btn" data-pv="prox">${t.i + 1 < t.fila.length ? 'Próxima estação' : 'Ver resultado'}</button>`;
  fb.querySelector('button').focus();
}
function proximaEstacao() {
  const t = prova; if (!t) return; clearTimeout(t.avanca);
  if (++t.i < t.fila.length) return estacao();
  const n = t.fila.length, pct = Math.round((t.certas / n) * 100);
  root.querySelector('.pc-prova').innerHTML = `<div class="pc-resultado">
    <h1>${pct >= 80 ? 'Mandou bem!' : pct >= 50 ? 'Bom treino!' : 'Vamos treinar mais?'}</h1>
    <p><strong>${t.certas}</strong> de ${n} certas (${pct}%)</p>
    ${t.erros.length ? `<ul>${t.erros.map((e) => `<li><strong>${esc(e.certa)}</strong> <span>${esc(e.peca)}${e.dada ? `. Você escreveu: ${esc(e.dada)}` : '. Sem resposta'}</span></li>`).join('')}</ul>` : ''}
    <div class="pc-dialog-actions"><button type="button" class="btn" data-pv="de-novo">Outra prova</button><button type="button" class="btn ghost" data-pv="sair">Voltar às peças</button></div></div>`;
}
