// Complementos da aba Estudar: caso clínico interativo e dúvida com a IA, plano de estudos, progresso,
// flashcards de imagem (oclusão), mapa mental, mnemônicos, resumo em áudio e compartilhar matéria.
// As telas e ações daqui entram nas tabelas do estudo.js pela função instalar().
let k = null; // o que o estudo.js empresta: telas, ações, utilitários e o estado atual

const LS = {
  ler(n, padrao) { try { return JSON.parse(localStorage.getItem(n)) ?? padrao; } catch { return padrao; } },
  gravar(n, v) { try { if (v == null) localStorage.removeItem(n); else localStorage.setItem(n, JSON.stringify(v)); } catch { /* armazenamento bloqueado */ } },
};
const DIA = 86400000;
const diaStr = (d = new Date()) => new Date(d).toLocaleDateString('sv'); // AAAA-MM-DD na hora local
const meiaNoite = (v) => { const d = typeof v === 'string' ? new Date(`${v}T00:00:00`) : new Date(v ?? Date.now()); d.setHours(0, 0, 0, 0); return d; };
const diasEntre = (a, b) => Math.round((meiaNoite(b) - meiaNoite(a)) / DIA);
const dataCurta = (s) => meiaNoite(s).toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' });

// ---------- Registro do que foi estudado em cada dia ----------
export function registrar({ q = 0, ok = 0, c = 0 }) {
  const dias = LS.ler('estudo-dias', {}), d = (dias[diaStr()] ??= { q: 0, ok: 0, c: 0 });
  d.q += q; d.ok += ok; d.c += c;
  LS.gravar('estudo-dias', dias);
}
function sequencia() { // dias seguidos estudando; hoje ainda em branco não quebra a sequência
  const dias = LS.ler('estudo-dias', {}), fez = (i) => { const x = dias[diaStr(Date.now() - i * DIA)]; return x && x.q + x.c > 0; };
  let n = 0;
  for (let i = fez(0) ? 0 : 1; fez(i); i++) n++;
  return n;
}

// ---------- Progresso ----------
const tentativas = (q) => (q.vezes ? [q.acertos || 0, q.vezes] : q.ultima === undefined ? [0, 0] : [q.ultima ? 1 : 0, 1]);
function porAssunto() {
  const t = {};
  for (const m of k.materias) for (const q of m.questoes) { const [a, n] = tentativas(q); if (!n) continue; const x = (t[`${m.id}|${q.topico}`] ??= { nome: q.topico, materia: m.nome, a: 0, n: 0 }); x.a += a; x.n += n; }
  return Object.values(t).filter((x) => x.n >= 2).sort((x, y) => x.a / x.n - y.a / y.n);
}
function porRegiao() { // domínio de cada região do corpo, pelos itens que vieram do atlas
  const parte = Object.fromEntries(k.app.parts.map((p) => [p.id, p])), r = {};
  const soma = (peca, ok) => { const a = parte[peca] && k.app.areaDe(parte[peca]); if (!a) return; const x = (r[a] ??= [0, 0]); x[1]++; if (ok) x[0]++; };
  for (const m of k.materias) {
    for (const q of m.questoes) if (q.peca) soma(q.peca, q.ultima === true);
    for (const c of m.cartoes) if (c.peca) soma(c.peca, (c.srs?.vezes || 0) >= 2);
  }
  return r;
}
const corDominio = (x) => (x && x[1] ? `hsl(${Math.round((x[0] / x[1]) * 120)} 62% 44%)` : 'var(--line)');
function corpo(r) {
  const g = (id, forma) => `<g data-a="area-atlas" data-v="${id}" fill="${corDominio(r[id])}" tabindex="0" role="button" aria-label="${k.esc(k.app.areas.find(([a]) => a === id)?.[1] || id)}">${forma}</g>`;
  return `<svg class="es-corpo" viewBox="0 0 200 400" aria-label="Mapa do corpo">
    ${g('cabeca', '<circle cx="100" cy="38" r="26"/><rect x="90" y="62" width="20" height="16" rx="4"/>')}
    ${g('encefalo', '<ellipse cx="100" cy="30" rx="15" ry="10" stroke="var(--bg)" stroke-width="2"/>')}
    ${g('torax', '<path d="M62 82h76a8 8 0 0 1 8 8v60H54V90a8 8 0 0 1 8-8z"/>')}
    ${g('abdome', '<rect x="58" y="154" width="84" height="48"/>')}
    ${g('pelve', '<path d="M56 206h88l-6 30a8 8 0 0 1-8 6H70a8 8 0 0 1-8-6z"/>')}
    ${g('dorso', '<rect x="95" y="84" width="10" height="150" rx="5" stroke="var(--bg)" stroke-width="2"/>')}
    ${g('membro-superior', '<rect x="26" y="86" width="22" height="150" rx="11"/><rect x="152" y="86" width="22" height="150" rx="11"/>')}
    ${g('membro-inferior', '<rect x="62" y="246" width="32" height="146" rx="14"/><rect x="106" y="246" width="32" height="146" rx="14"/>')}
  </svg>`;
}
function telaProgresso() {
  const dias = LS.ler('estudo-dias', {}), seq = sequencia(), hoje = dias[diaStr()] || { q: 0, ok: 0, c: 0 };
  const semana = Array.from({ length: 7 }, (_, i) => { const d = diaStr(Date.now() - (6 - i) * DIA), x = dias[d] || { q: 0, c: 0 }; return { d, n: x.q + x.c }; });
  const max = Math.max(1, ...semana.map((x) => x.n)), fracos = porAssunto(), r = porRegiao(), casos = LS.ler('estudo-casos', []);
  const notas = casos.filter((c) => Number.isFinite(c.nota));
  const regioes = k.app.areas.filter(([id]) => r[id]);
  return `${k.topo('Progresso')}
    <div class="es-nums">
      <div><strong>${seq}</strong><span>${seq === 1 ? 'dia seguido' : 'dias seguidos'}</span></div>
      <div><strong>${hoje.q}</strong><span>questões hoje</span></div>
      <div><strong>${hoje.c}</strong><span>cartões hoje</span></div>
    </div>
    <p class="qz-label">Últimos 7 dias</p>
    <div class="es-semana" role="img" aria-label="Itens estudados nos últimos 7 dias">${semana.map((x) => `<div><i style="height:${Math.round((x.n / max) * 100)}%"></i><b>${x.n || ''}</b><span>${meiaNoite(x.d).toLocaleDateString('pt-BR', { weekday: 'narrow' })}</span></div>`).join('')}</div>
    <p class="qz-label">Assuntos para reforçar</p>
    ${fracos.length ? `<ul class="es-topicos">${fracos.slice(0, 8).map((x) => `<li><span>${k.esc(x.nome)} <small>${k.esc(x.materia)}</small></span><em>${Math.round((x.a / x.n) * 100)}%</em><i><u style="width:${(x.a / x.n) * 100}%"></u></i></li>`).join('')}</ul>`
    : '<p class="es-dica">Responda questões no treino ou no simulado e os assuntos em que você mais erra aparecem aqui.</p>'}
    <p class="qz-label">Mapa do corpo</p>
    <p class="es-dica">Quanto você domina de cada região, pelas matérias criadas do atlas. Cinza: ainda sem estudo. Toque numa região para criar uma matéria dela.</p>
    <div class="es-mapa-corpo">${corpo(r)}
      <ul>${regioes.length ? regioes.map(([id, nome]) => `<li><i style="background:${corDominio(r[id])}"></i>${k.esc(nome)} <em>${Math.round((r[id][0] / r[id][1]) * 100)}%</em></li>`).join('') : '<li>Nada do atlas estudado ainda.</li>'}</ul></div>
    ${casos.length ? `<p class="qz-label">Casos clínicos</p><p>${k.pl(casos.length, 'caso fechado', 'casos fechados')}${notas.length ? `, nota média ${(notas.reduce((n, c) => n + c.nota, 0) / notas.length).toFixed(1).replace('.', ',')}` : ''}.</p>` : ''}`;
}

// ---------- Plano de estudos ----------
const lerPlano = () => { const p = LS.ler('estudo-plano', null); return p && diasEntre(new Date(), p.prova) >= 0 ? p : null; };
// tarefas de um dia do plano: revisão diária, uma matéria por dia em rodízio, simulado semanal e na reta final
function tarefas(plano, dia) {
  const ms = plano.ids.map((id) => k.materias.find((m) => m.id === id)).filter(Boolean), faltam = diasEntre(dia, plano.prova), i = diasEntre(plano.criado, dia);
  if (!ms.length || faltam < 0 || i < 0) return [];
  if (faltam === 0) return [{ key: 'prova', texto: 'Dia da prova. Boa sorte!' }];
  const out = [{ key: 'rev', texto: 'Revisar os flashcards do dia', v: 'revisao' }];
  if (faltam === 1) { // véspera: só fechar pendências
    for (const m of ms) if (m.questoes.some((q) => q.ultima === false)) out.push({ key: `err-${m.id}`, texto: `Refazer as que errei: ${m.nome}`, v: `erradas:${m.id}` });
    return out;
  }
  const m = ms[i % ms.length];
  if (m.questoes.length) out.push(faltam === 3 || i % 7 === 6 ? { key: `sim-${m.id}`, texto: `Simulado: ${m.nome}`, v: `simulado:${m.id}` } : { key: `tre-${m.id}`, texto: `Treino de questões: ${m.nome}`, v: `treino:${m.id}` });
  if (m.cartoes.some((c) => !c.srs)) out.push({ key: `nov-${m.id}`, texto: `Flashcards novos: ${m.nome}`, v: `cartoes:${m.id}` });
  return out;
}
function listaTarefas(plano, d) {
  const feitos = new Set(plano.feitos?.[d] || []);
  return `<ul class="es-tarefas">${tarefas(plano, d).map((t) => `<li class="${feitos.has(t.key) ? 'feita' : ''}">
    ${t.v ? `<button type="button" class="es-check" data-a="plano-marcar" data-v="${k.esc(t.key)}" aria-pressed="${feitos.has(t.key)}" aria-label="Marcar como feita"></button>` : '<span></span>'}
    <span>${k.esc(t.texto)}</span>${t.v ? `<button type="button" class="btn ghost" data-a="plano-ir" data-v="${k.esc(t.v)}" data-k="${k.esc(t.key)}">Começar</button>` : ''}</li>`).join('')}</ul>`;
}
function telaPlano() {
  const p = lerPlano(), t = k.tela;
  if (!p) {
    const sel = (t.ids ??= new Set(k.materias.map((m) => m.id)));
    if (!k.materias.length) return `${k.topo('Plano de estudos')}<div class="es-vazio"><p>Crie pelo menos uma matéria para montar um plano.</p></div>`;
    return `${k.topo('Plano de estudos')}
      <p class="es-dica">Diga quando é a prova e o que cai. O app distribui revisões, treinos e simulados até lá.</p>
      <form class="es-form" data-f="plano">
        <label class="es-campo"><span>Data da prova</span><input type="date" name="prova" required min="${diaStr(Date.now() + DIA)}" value="${k.esc(t.prova || '')}"></label>
        <p class="qz-label">O que cai</p>
        <div class="qz-chips">${k.materias.map((m) => `<button type="button" class="qz-chip ${sel.has(m.id) ? 'on' : ''}" aria-pressed="${sel.has(m.id)}" data-a="plano-materia" data-v="${k.esc(m.id)}"><span class="qz-check" aria-hidden="true"></span>${k.esc(m.nome)}</button>`).join('')}</div>
        <p class="es-erro" role="alert">${k.esc(t.erro || '')}</p>
        <button class="btn qz-go">Montar plano</button>
      </form>`;
  }
  const faltam = diasEntre(new Date(), p.prova), prox = Array.from({ length: Math.min(7, faltam) }, (_, i) => diaStr(Date.now() + (i + 1) * DIA));
  return `${k.topo('Plano de estudos')}
    <p class="qz-placar"><strong>${faltam}</strong> <span>${faltam === 1 ? 'dia até a prova' : 'dias até a prova'} (${dataCurta(p.prova)})</span></p>
    <p class="qz-label">Hoje</p>${listaTarefas(p, diaStr())}
    ${prox.length ? `<p class="qz-label">Próximos dias</p><ul class="es-proximos">${prox.map((d) => `<li><b>${dataCurta(d)}</b><span>${tarefas(p, d).slice(1).map((x) => k.esc(x.texto)).join('; ') || 'Revisão'}</span></li>`).join('')}</ul>` : ''}
    <button type="button" class="es-link" data-a="plano-apagar">Apagar este plano e fazer outro</button>`;
}
function planoHoje() { // bloco do plano na tela inicial
  const p = lerPlano(); if (!p || !tarefas(p, diaStr()).length) return '';
  const faltam = diasEntre(new Date(), p.prova);
  return `<section class="es-hoje"><h2>Plano de hoje <small>${faltam ? `prova em ${k.pl(faltam, 'dia', 'dias')}` : 'é hoje'}</small></h2>${listaTarefas(p, diaStr())}</section>`;
}

// ---------- Conversa com a IA: caso clínico e dúvida ----------
function telaCasoNovo() {
  const t = k.tela, chave = k.IA.temChave();
  return `${k.topo('Caso clínico')}
    <p class="es-dica">A IA faz o papel do paciente. Você colhe a história, pede exame físico e exames, e fecha com diagnóstico e conduta. No fim vem a correção com nota.</p>
    <form class="es-form" data-f="caso">
      <label class="es-campo"><span>Tema (opcional)</span><input name="tema" maxlength="200" value="${k.esc(t.tema || '')}" placeholder="Ex.: dor abdominal, cardiologia, pediatria" autocomplete="off"></label>
      <p class="qz-label">Dificuldade</p>${k.chips('nivelCaso', k.IA.NIVEIS_CASO, t.nivel || 'medio')}
      <p class="es-erro" role="alert">${k.esc(t.erro || '')}</p>
      ${t.criando ? '<button class="btn qz-go" disabled>Montando o caso…</button>' : chave ? '<button class="btn qz-go">Começar</button>' : `<button type="button" class="btn qz-go" data-a="caso-copiar">Copiar roteiro</button> <span class="es-ok" role="status"></span>
        <p class="es-dica">Sem chave configurada, o caso acontece no chat de IA que você já usa: copie o roteiro e cole lá. Para fazer aqui dentro, <button type="button" class="es-link" data-a="ir" data-v="config">configure uma chave</button>.</p>`}
    </form>`;
}
function telaChat() {
  const t = k.tela, caso = t.tipo === 'caso';
  return `<header class="es-topo"><button type="button" class="btn ghost" data-a="chat-voltar" aria-label="Voltar">‹</button><h1>${k.esc(t.titulo)}</h1></header>
    <div class="es-chat" aria-live="polite">${t.falas.map((f) => `<div class="es-fala ${f.quem}">${f.quem === 'ia' ? k.markdown(f.texto) : `<p>${k.esc(f.texto)}</p>`}</div>`).join('')}
      ${t.ocupado ? '<div class="es-fala ia es-escrevendo"><p>…</p></div>' : ''}</div>
    <p class="es-erro" role="alert">${k.esc(t.erro || '')}</p>
    ${t.fechado ? `<div class="qz-acoes"><button type="button" class="btn" data-a="ir" data-v="caso-novo">Outro caso</button><button type="button" class="btn ghost" data-a="ir" data-v="inicio">Concluir</button></div>`
    : t.fechando ? `<form class="es-form" data-f="fechar"><label class="es-campo"><span>Diagnóstico</span><input name="dx" required maxlength="300" autocomplete="off"></label>
        <label class="es-campo"><span>Conduta</span><textarea name="conduta" rows="2" required maxlength="1000"></textarea></label>
        <div class="qz-acoes"><button class="btn" ${t.ocupado ? 'disabled' : ''}>Entregar</button><button type="button" class="btn ghost" data-a="chat-fechar">Voltar ao caso</button></div></form>`
    : `<form class="es-chat-form" data-f="chat"><input name="fala" required maxlength="1500" autocomplete="off" aria-label="Sua mensagem" placeholder="${caso ? 'Pergunte ao paciente ou peça um exame' : 'Pergunte mais'}" ${t.ocupado ? 'disabled' : ''}><button class="btn" ${t.ocupado ? 'disabled' : ''}>Enviar</button></form>
      ${caso ? `<button type="button" class="es-link" data-a="chat-fechar" ${t.ocupado ? 'disabled' : ''}>Já sei: fechar diagnóstico e conduta</button>` : ''}`}`;
}
async function falar(texto, mostrar = texto) {
  const t = k.tela; if (t.nome !== 'chat' || t.ocupado) return;
  t.falas.push({ quem: 'eu', texto: mostrar }); t.ocupado = true; t.erro = ''; t.ctl = new AbortController();
  k.render(); rolarChat();
  try {
    const r = t.tipo === 'tutor' ? await k.EXTRA.tutor({ mensagens: t.mensagens, texto, contexto: t.contexto }, { signal: t.ctl.signal }) : await k.IA.conversar({ tipo: t.tipo, sistema: t.sistema, fontes: t.fontes, mensagens: t.mensagens, texto }, {
      signal: t.ctl.signal,
      aoEscrever(parcial) { const e = k.tela === t && k.root.querySelector('.es-escrevendo'); if (e) { e.innerHTML = k.markdown(parcial); rolarChat(); } },
    });
    t.falas.push({ quem: 'ia', texto: r || '(sem resposta)' });
    if (t.fechando) { // a correção do caso chegou
      t.fechado = true; t.fechando = false;
      const nota = r.match(/Nota:\s*(\d+(?:[.,]\d+)?)\s*\/\s*10/i);
      const casos = LS.ler('estudo-casos', []); casos.push({ quando: Date.now(), titulo: t.titulo, nota: nota ? Math.min(10, parseFloat(nota[1].replace(',', '.'))) : null });
      LS.gravar('estudo-casos', casos.slice(-200)); registrar({ q: 1, ok: nota && parseFloat(nota[1]) >= 7 ? 1 : 0 });
    }
  } catch (e) {
    t.falas.pop();
    if (e.name !== 'AbortError') t.erro = e.message || 'Algo deu errado. Tente de novo.';
    t.rascunho = mostrar === texto ? texto : '';
  }
  t.ocupado = false;
  if (k.tela === t) { k.render(); rolarChat(); const i = k.root.querySelector('[name=fala]'); if (i) { if (t.rascunho) i.value = t.rascunho; t.rascunho = ''; if (matchMedia('(pointer: fine)').matches) i.focus(); } }
}
const rolarChat = () => { const c = k.root.querySelector('.es-chat'); c?.lastElementChild?.scrollIntoView({ block: 'end' }); };
async function copiar(txt, onde = '.es-ok') {
  let ok = true;
  try { await navigator.clipboard.writeText(txt); } catch { const a = document.createElement('textarea'); a.value = txt; document.body.append(a); a.select(); ok = document.execCommand('copy'); a.remove(); }
  const e = k.root.querySelector(onde); if (e) e.textContent = ok ? 'Copiado' : 'O navegador não deixou copiar';
  return ok;
}

// ---------- Flashcards de imagem (oclusão) ----------
const imagens = new Map(); // id do arquivo -> data URL
async function imagemDe(id) {
  if (!imagens.has(id)) imagens.set(id, k.DB.lerArquivo(id).then((a) => a?.url || '').catch(() => ''));
  return imagens.get(id);
}
function reduzir(arquivo, lado = 1400) { // a foto cabe no aparelho e abre rápido: no máximo 1400 px, em JPEG
  return new Promise((ok, erro) => {
    const url = URL.createObjectURL(arquivo), img = new Image();
    img.onload = () => {
      const e = Math.min(1, lado / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * e); c.height = Math.round(img.height * e);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      ok(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); erro(new Error('Não consegui abrir essa imagem.')); };
    img.src = url;
  });
}
const caixasSvg = (caixas, alvo, virado) => `<svg viewBox="0 0 100 100" preserveAspectRatio="none">${caixas.map((c, i) =>
  `<rect x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" class="${i === alvo ? (virado ? 'vista' : 'alvo') : 'tapa'}"/>`).join('')}</svg>`;
// o cartão na revisão: todas as partes tapadas; a perguntada fica destacada e é revelada ao virar
export const imagemCartao = (c, virado) => `<span class="es-ocl" data-img="${k.esc(c.img)}"><img alt="Imagem do cartão">${caixasSvg(c.caixas || [], c.alvo, virado)}</span>`;
function telaOclusao() {
  const t = k.tela;
  return `${k.topo('Cartão de imagem', 'materia')}
    <p class="es-dica">Arraste sobre a imagem para tapar cada parte que você quer lembrar (um nome numa figura, uma estrutura numa peça). Cada parte tapada vira um cartão.</p>
    <div class="es-ocl es-ocl-edita"><img src="${t.url}" alt="Imagem escolhida">${caixasSvg(t.caixas, -1)}</div>
    ${t.caixas.length ? `<ul class="es-arqs">${t.caixas.map((c, i) => `<li><input data-ocl="${i}" value="${k.esc(c.r || '')}" maxlength="120" placeholder="Parte ${i + 1}: o que está escondido (opcional)" aria-label="O que está escondido na parte ${i + 1}"><button type="button" data-a="ocl-tirar" data-v="${i}" aria-label="Remover parte ${i + 1}">×</button></li>`).join('')}</ul>` : ''}
    <button type="button" class="btn qz-go" data-a="ocl-salvar" ${t.caixas.length ? '' : 'disabled'}>${t.caixas.length ? `Criar ${k.pl(t.caixas.length, 'cartão', 'cartões')}` : 'Tape pelo menos uma parte'}</button>`;
}
function ligarDesenho() { // desenhar os retângulos com o dedo ou o mouse
  const t = k.tela, caixa = k.root.querySelector('.es-ocl-edita'), svg = caixa?.querySelector('svg'); if (!svg) return;
  let ini = null, r = null;
  const pos = (e) => { const b = svg.getBoundingClientRect(); return [Math.min(100, Math.max(0, ((e.clientX - b.left) / b.width) * 100)), Math.min(100, Math.max(0, ((e.clientY - b.top) / b.height) * 100))]; };
  svg.addEventListener('pointerdown', (e) => {
    ini = pos(e); svg.setPointerCapture(e.pointerId);
    r = document.createElementNS('http://www.w3.org/2000/svg', 'rect'); r.setAttribute('class', 'alvo'); svg.append(r); e.preventDefault();
  });
  const medida = (e) => { const [x, y] = pos(e); return { x: Math.min(x, ini[0]), y: Math.min(y, ini[1]), w: Math.abs(x - ini[0]), h: Math.abs(y - ini[1]) }; };
  svg.addEventListener('pointermove', (e) => { if (!ini) return; const m = medida(e); for (const a of ['x', 'y']) r.setAttribute(a, m[a]); r.setAttribute('width', m.w); r.setAttribute('height', m.h); });
  const fim = (e) => {
    if (!ini) return; const m = medida(e); ini = null;
    if (m.w > 2 && m.h > 2 && k.tela === t) t.caixas.push(Object.fromEntries(Object.entries(m).map(([a, v]) => [a, Math.round(v * 10) / 10])));
    k.render(true);
  };
  svg.addEventListener('pointerup', fim); svg.addEventListener('pointercancel', () => { ini = null; r?.remove(); });
}

// ---------- Mapa mental (montado do próprio resumo, sem IA) ----------
function mapaMental(m) {
  const limpo = (s) => s.replace(/\*\*?/g, '').trim(), raiz = { t: m.nome, f: [] };
  let titulo = raiz, sub = null, pilha = [];
  for (const l of m.resumo.split('\n')) {
    const h = l.match(/^\s*(#{1,4})\s+(.*)/), li = l.match(/^(\s*)(?:[-*•]|\d+[.)])\s+(.*)/);
    if (h) { const no = { t: limpo(h[2]), f: [] }; if (h[1].length <= 2 || titulo === raiz) { raiz.f.push(no); titulo = no; sub = null; } else { titulo.f.push(no); sub = no; } pilha = []; }
    else if (li) {
      const no = { t: limpo(li[2]), f: [] }, n = li[1].length >= 2 && pilha.length ? 1 : 0;
      (n ? pilha[0] : sub || titulo).f.push(no); if (!n) pilha = [no];
    }
  }
  const desenha = (no, nivel) => (no.f.length
    ? `<li><details ${nivel < 1 ? 'open' : ''}><summary><span class="n${Math.min(nivel, 2)}">${k.esc(no.t)}</span></summary><ul>${no.f.map((x) => desenha(x, nivel + 1)).join('')}</ul></details></li>`
    : `<li><span class="n${Math.min(nivel, 3)}">${k.esc(no.t)}</span></li>`);
  return raiz.f.length ? `<ul class="es-mapa">${desenha(raiz, 0)}</ul>` : '<p class="es-dica">O resumo desta matéria não tem títulos e listas para virar mapa.</p>';
}
function abaMais(m) {
  const mn = m.mnemonicos || [];
  return `<section class="es-bloco"><h2>Mapa mental</h2>
      ${m.resumo ? `<p class="es-dica">Montado a partir do resumo. Toque num ramo para abrir ou fechar.</p>${mapaMental(m)}` : '<p class="es-dica">O mapa é montado a partir do resumo. Gere o resumo primeiro.</p><button type="button" class="btn ghost" data-a="mais" data-v="resumo">Gerar resumo</button>'}
    </section>
    <section class="es-bloco"><h2>Mnemônicos</h2>
      ${mn.length ? `<ul class="es-mnems">${mn.map((x, i) => `<li><div><small>${k.esc(x.tema)}</small><strong>${k.esc(x.frase)}</strong><p>${k.esc(x.explica)}</p></div><button type="button" data-a="apagar-mn" data-v="${i}" aria-label="Apagar mnemônico">×</button></li>`).join('')}</ul>` : '<p class="es-dica">Macetes para decorar listas e sequências desta matéria.</p>'}
      <button type="button" class="btn ghost" data-a="mais" data-v="mnemonicos">${mn.length ? 'Gerar mais mnemônicos' : 'Gerar mnemônicos'}</button>
    </section>
    <section class="es-bloco"><h2>Compartilhar com a turma</h2>
      <p class="es-dica">Envia esta matéria (resumo, questões, flashcards e mnemônicos) como um arquivo, sem o seu progresso. Quem receber abre em Estudar, Conta, Restaurar cópia.</p>
      <button type="button" class="btn ghost" data-a="compartilhar">Compartilhar matéria</button>
      <button type="button" class="btn ghost" data-a="turma-publicar">Publicar na turma</button>
    </section>`;
}

// ---------- Resumo em áudio (voz do próprio aparelho) ----------
const voz = { tocando: null, pausado: false, ritmo: LS.ler('estudo-ritmo', 1) };
const temVoz = () => 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
export function audio(m) {
  if (!temVoz()) return '';
  const meu = voz.tocando === m.id;
  return `<div class="es-audio"><button type="button" class="btn ghost" data-a="ouvir">${meu ? (voz.pausado ? 'Continuar' : 'Pausar') : 'Ouvir o resumo'}</button>
    ${meu ? '<button type="button" class="btn ghost" data-a="ouvir-parar">Parar</button>' : ''}
    ${k.chips('ritmo', [[1, '1x'], [1.25, '1,25x'], [1.5, '1,5x']], voz.ritmo)}</div>`;
}
function parar() { if (temVoz()) speechSynthesis.cancel(); voz.tocando = null; voz.pausado = false; }
function ouvir(m) {
  if (voz.tocando === m.id) { voz.pausado ? speechSynthesis.resume() : speechSynthesis.pause(); voz.pausado = !voz.pausado; return k.render(true); }
  parar();
  // frases curtas: vozes de alguns navegadores travam em textos longos
  const frases = m.resumo.split('\n').map((l) => l.replace(/^\s*(#{1,4}|[-*•]|\d+[.)])\s+/, '').replace(/\*\*?/g, '').trim()).filter(Boolean).flatMap((l) => l.match(/[^.!?;:]+[.!?;:]*/g) || [l]).map((f) => f.trim()).filter(Boolean);
  if (!frases.length) return;
  voz.tocando = m.id;
  const pt = speechSynthesis.getVoices().find((v) => /^pt[-_]BR/i.test(v.lang)) || speechSynthesis.getVoices().find((v) => /^pt/i.test(v.lang));
  frases.forEach((f, i) => {
    const u = new SpeechSynthesisUtterance(f); u.lang = 'pt-BR'; if (pt) u.voice = pt; u.rate = voz.ritmo;
    if (i === frases.length - 1) u.onend = () => { if (voz.tocando === m.id) { voz.tocando = null; if (k.tela.nome === 'materia') k.render(true); } };
    speechSynthesis.speak(u);
  });
  k.render(true);
}

// ---------- Compartilhar uma matéria ----------
async function compartilhar(m) {
  const limpa = { id: `c-${m.id}`, nome: m.nome, criado: Date.now(), fontes: [], resumo: m.resumo, historico: [], mnemonicos: m.mnemonicos || [],
    questoes: m.questoes.map(({ ultima, vezes, acertos, ...q }) => q), cartoes: m.cartoes.filter((c) => !c.img).map(({ srs, ...c }) => c) };
  const nome = `${m.nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase().slice(0, 50) || 'materia'}.json`;
  const arq = new File([JSON.stringify({ app: 'anatomia-estudo', versao: 1, materias: [limpa] })], nome, { type: 'application/json' });
  if (navigator.canShare?.({ files: [arq] })) { try { await navigator.share({ files: [arq], title: m.nome }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(arq); a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  k.aviso(`O arquivo "${nome}" foi baixado. Mande para a turma; quem receber abre em Estudar, Conta, Restaurar cópia.`);
}

// ---------- Ligação com o estudo.js ----------
export function inicio() {
  const seq = sequencia();
  return planoHoje();
}
export function aposRender() {
  const t = k.tela;
  if (t.nome !== 'materia' && voz.tocando) parar();
  for (const e of k.root.querySelectorAll('.es-ocl[data-img]')) imagemDe(e.dataset.img).then((url) => { if (url && e.isConnected) e.querySelector('img').src = url; });
  if (t.nome === 'oclusao') ligarDesenho();
  if (t.nome === 'chat') rolarChat();
}
document.addEventListener('input', (e) => { const i = e.target.dataset?.ocl; if (i != null && k?.tela.nome === 'oclusao' && k.tela.caixas[i]) k.tela.caixas[i].r = e.target.value; });

export function instalar(kit) {
  k = kit;
  Object.assign(k.TELAS, { progresso: telaProgresso, plano: telaPlano, 'caso-novo': telaCasoNovo, chat: telaChat, oclusao: telaOclusao });
  Object.assign(k.EXTRA, { inicio, aposRender, abaMais, audio, imagemCartao, registrar });
  Object.assign(k.CHIPS, {
    nivelCaso(v) { k.tela.nivel = v; },
    ritmo(v) { voz.ritmo = +v; LS.gravar('estudo-ritmo', +v); const m = k.materiaAtual(); if (m && voz.tocando === m.id) { parar(); ouvir(m); } },
  });
  Object.assign(k.ACOES, {
    'area-atlas'(v) { k.ir('atlas', { f: { area: v, sis: 'esqueleto' } }); },
    'plano-materia'(v) { const s = k.tela.ids; s.has(v) ? s.delete(v) : s.add(v); k.tela.prova = k.root.querySelector('[name=prova]')?.value || ''; k.render(true); },
    'plano-marcar'(v) { const p = lerPlano(); if (!p) return; const d = diaStr(), s = new Set(p.feitos?.[d] || []); s.has(v) ? s.delete(v) : s.add(v); p.feitos = { [d]: [...s] }; LS.gravar('estudo-plano', p); k.render(true); },
    'plano-ir'(v, b) {
      const p = lerPlano(), [modo, id] = v.split(':');
      if (p && b?.dataset.k) { const d = diaStr(), s = new Set(p.feitos?.[d] || []); s.add(b.dataset.k); p.feitos = { [d]: [...s] }; LS.gravar('estudo-plano', p); }
      if (modo === 'revisao') return k.materias.some((m) => m.cartoes.some((c) => c.srs && k.DB.venceu(c))) ? k.ACOES['revisar-tudo']() : (k.render(true), k.aviso('Nenhum cartão vencido hoje. Essa já está feita.'));
      k.ir('materia', { id, aba: modo === 'cartoes' ? 'cartoes' : 'questoes' });
      if (modo === 'cartoes') k.ACOES.revisar(); else k.ACOES.comecar(modo);
    },
    async 'plano-apagar'() { if (await k.dialogo('<p>Apagar o plano atual? Suas matérias e seu progresso continuam.</p>', [['nao', 'Cancelar', 'ghost'], ['sim', 'Apagar']]) === 'sim') { LS.gravar('estudo-plano', null); k.ir('plano'); } },
    'caso-copiar'() { const f = k.root.querySelector('[data-f=caso]'); copiar(k.IA.casoParaCopiar(f.tema.value.trim(), k.tela.nivel || 'medio')); },
    'chat-voltar'() { const t = k.tela; t.ctl?.abort(); if (t.volta) k.abrirTela(t.volta); else k.ir(t.tipo === 'caso' ? 'caso-novo' : 'inicio'); },
    'chat-fechar'() { k.tela.fechando = !k.tela.fechando; k.render(); k.root.querySelector('[name=dx]')?.focus(); },
    async duvida(v) {
      const t = k.tela, q = t.itens[+v], marcada = q.alts[t.respostas[+v]], m = k.materiaAtual();
      if (!k.IA.temChave() && k.EXTRA.tutorLigado?.() && k.EXTRA.contaLigada?.()) {
        k.abrirTela({ nome: 'chat', tipo: 'tutor', titulo: 'Tirar dúvida', id: t.id, volta: t, contexto: m ? `Matéria: ${m.nome}` : '', mensagens: [], falas: [{ quem: 'ia', texto: `**Questão:** ${q.enunciado}\n\n**Certa:** ${q.certa}${marcada && marcada !== q.certa ? `\n\n**Você marcou:** ${marcada}` : ''}` }] });
        return falar(k.IA.pedidoDuvida(q, marcada), 'Não entendi. Me explica?');
      }
      if (!k.IA.temChave()) {
        const r = await k.dialogo('<h2>Tirar dúvida</h2><p>Sem chave de IA configurada, copie a pergunta pronta e cole no chat de IA que você já usa.</p><p class="es-ok" role="status"></p>', [['', 'Fechar', 'ghost'], ['copiar', 'Copiar pergunta']]);
        if (r === 'copiar') { let ok = true; try { await navigator.clipboard.writeText(k.IA.duvidaParaCopiar(q, marcada)); } catch { ok = false; } k.app.avisar?.(ok ? 'Pergunta copiada. Cole no seu chat de IA.' : 'O navegador não deixou copiar.'); }
        return;
      }
      let fontes = [];
      if (m?.fontes.length) {
        const r = await k.dialogo(`<h2>Tirar dúvida</h2><p>Quer que a IA consulte o material desta matéria (${m.fontes.map((f) => k.esc(f.nome)).join(', ')})? Ela lê os arquivos de novo, então custa mais.</p>`, [['', 'Cancelar', 'ghost'], ['sem', 'Sem o material', 'ghost'], ['com', 'Com o material']]);
        if (!r) return;
        if (r === 'com') for (const f of m.fontes) { const a = f.arquivo && await k.DB.lerArquivo(f.arquivo).catch(() => null); if (a) fontes.push(a); }
        if (fontes.reduce((n, x) => n + (x.dados?.byteLength || x.texto?.length || 0), 0) > 23e6) fontes = [];
      }
      if (k.tela !== t) return;
      k.abrirTela({ nome: 'chat', tipo: 'duvida', titulo: 'Tirar dúvida', id: t.id, volta: t, fontes, mensagens: [], falas: [{ quem: 'ia', texto: `**Questão:** ${q.enunciado}\n\n**Certa:** ${q.certa}${marcada && marcada !== q.certa ? `\n\n**Você marcou:** ${marcada}` : ''}` }] });
      falar(k.IA.pedidoDuvida(q, marcada), 'Não entendi. Me explica?');
    },
    'ocl-tirar'(v) { k.tela.caixas.splice(+v, 1); k.render(true); },
    async 'ocl-salvar'() {
      const t = k.tela, m = k.materiaAtual(); if (!m || !t.caixas.length) return;
      const img = k.DB.novoId();
      try { await k.DB.salvarArquivo({ id: img, nome: 'Imagem de cartão', url: t.url }); } catch { return k.aviso('Não consegui salvar a imagem. Pode estar faltando espaço no aparelho.'); }
      imagens.set(img, Promise.resolve(t.url));
      const caixas = t.caixas.map(({ x, y, w, h }) => ({ x, y, w, h }));
      t.caixas.forEach((c, i) => m.cartoes.push({ id: k.DB.novoId(), frente: `Imagem: ${c.r?.trim() || `parte ${i + 1}`}`, verso: c.r?.trim() || '', img, caixas, alvo: i }));
      await k.guardar(m); k.ir('materia', { id: m.id, aba: 'cartoes' });
    },
    'apagar-mn'(v) { const m = k.materiaAtual(); m.mnemonicos.splice(+v, 1); k.guardar(m); k.render(true); },
    ouvir() { const m = k.materiaAtual(); if (m?.resumo) ouvir(m); },
    'ouvir-parar'() { parar(); k.render(true); },
    compartilhar() { const m = k.materiaAtual(); if (m) compartilhar(m); },
  });
  Object.assign(k.ENVIOS, {
    plano(f) {
      const t = k.tela, prova = f.prova.value;
      if (!prova || diasEntre(new Date(), prova) < 1) { t.erro = 'Escolha uma data a partir de amanhã.'; t.prova = prova; return k.render(true); }
      if (!t.ids.size) { t.erro = 'Marque pelo menos uma matéria.'; t.prova = prova; return k.render(true); }
      LS.gravar('estudo-plano', { prova, ids: [...t.ids], criado: diaStr(), feitos: {} }); k.ir('plano');
    },
    async caso(f) {
      const t = k.tela; if (t.criando) return;
      t.tema = f.tema.value.trim(); t.criando = true; t.erro = ''; t.ctl = new AbortController(); k.render(true);
      try {
        const c = await k.IA.criarCaso(t.tema, t.nivel || 'medio', t.ctl.signal);
        if (k.tela === t) k.abrirTela({ nome: 'chat', tipo: 'caso', titulo: c.titulo, sistema: c.sistema, mensagens: [], falas: [{ quem: 'ia', texto: c.abertura }] });
      } catch (e) { t.criando = false; t.erro = e.name === 'AbortError' ? '' : e.message || 'Algo deu errado. Tente de novo.'; if (k.tela === t) k.render(true); }
    },
    chat(f) { const v = f.fala.value.trim(); if (v) falar(v); },
    fechar(f) { falar(`FECHAMENTO: Diagnóstico: ${f.dx.value.trim()}. Conduta: ${f.conduta.value.trim()}`, `Diagnóstico: ${f.dx.value.trim()}\nConduta: ${f.conduta.value.trim()}`); },
  });
  Object.assign(k.MUDANCAS, {
    async oclusao(e) {
      const arq = e.target.files[0], m = k.materiaAtual(); if (!arq || !m) return;
      try { const url = await reduzir(arq); k.abrirTela({ nome: 'oclusao', id: m.id, abaVolta: 'cartoes', url, caixas: [] }); } catch (er) { k.aviso(er.message); }
    },
  });
}
