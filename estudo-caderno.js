// Caderno: páginas de anotação livres (título, subtítulos, listas, tarefas), guardadas no aparelho e sincronizadas com a conta.
let k, notas = [], relogio = 0;
const PERMITIDAS = new Set(['P', 'DIV', 'BR', 'H2', 'H3', 'UL', 'OL', 'LI', 'B', 'STRONG', 'I', 'EM', 'U', 'BLOCKQUOTE']);
const FORA = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'TEMPLATE', 'SVG', 'MATH', 'LINK', 'META']);
// O texto de uma página pode vir de outro aparelho ou de colagem: só passam as marcações conhecidas, sem atributos.
export function limpar(html) {
  const doc = new DOMParser().parseFromString(`<body>${String(html || '').slice(0, 400000)}</body>`, 'text/html');
  (function anda(pai) {
    for (const n of [...pai.childNodes]) {
      if (n.nodeType === 3) continue;
      if (n.nodeType !== 1 || FORA.has(n.tagName.toUpperCase())) { n.remove(); continue; }
      anda(n);
      if (!PERMITIDAS.has(n.tagName)) { n.replaceWith(...n.childNodes); continue; }
      const tarefa = n.tagName === 'UL' && n.classList.contains('todo'), feita = n.tagName === 'LI' && n.classList.contains('ok');
      for (const a of [...n.attributes]) n.removeAttribute(a.name);
      if (tarefa) n.className = 'todo'; if (feita) n.className = 'ok';
    }
  })(doc.body);
  return doc.body.innerHTML;
}
const textoDe = (html) => { const d = document.createElement('div'); d.innerHTML = limpar(html).replace(/<(br|\/p|\/div|\/li|\/h\d)>/gi, '$& '); return d.textContent.replace(/\s+/g, ' ').trim(); };
const ler = (n) => (n && typeof n.id === 'string' ? { id: n.id, titulo: String(n.titulo || '').slice(0, 200), corpo: limpar(n.corpo), criado: +n.criado || Date.now(), atualizado: +n.atualizado || 0 } : null);
const ordenadas = () => notas.slice().sort((a, b) => (b.atualizado || b.criado) - (a.atualizado || a.criado));
const atual = () => notas.find((n) => n.id === k.tela.id);
const dia = (ms) => new Date(ms).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });

const cartao = (n) => `<button type="button" class="es-card es-card-nota" data-a="nota-abrir" data-v="${k.esc(n.id)}"><strong>${k.esc(n.titulo || 'Sem título')}</strong><span>${k.esc(textoDe(n.corpo).slice(0, 90) || 'Página em branco')}</span><small>${dia(n.atualizado || n.criado)}</small></button>`;
const nova = '<button type="button" class="es-card es-card-novo" data-a="nota-nova"><b>+</b><strong>Nova página</strong></button>';

function telaCaderno() {
  const l = ordenadas();
  return `${k.topo('Caderno')}
    <p class="es-dica">Suas anotações, do seu jeito: resumos, listas, o que cair na prova. ${l.length ? '' : 'Comece pela primeira página.'}</p>
    <div class="es-grade">${nova}${l.map(cartao).join('')}</div>`;
}
function telaNota() {
  const n = atual(); if (!n) return telaCaderno();
  const b = (v, rotulo, dica) => `<button type="button" data-a="nota-cmd" data-v="${v}" title="${dica}" aria-label="${dica}">${rotulo}</button>`;
  return `${k.topo('Caderno', 'caderno', '<button type="button" class="btn ghost" data-a="nota-apagar">Apagar</button>')}
    <input class="nt-titulo" value="${k.esc(n.titulo)}" placeholder="Título da página" maxlength="200" aria-label="Título da página">
    <div class="nt-barra" role="toolbar" aria-label="Formatação">${b('h2', 'Título', 'Título de seção')}${b('h3', 'Subtítulo', 'Subtítulo')}${b('p', 'Texto', 'Texto normal')}${b('b', '<b>N</b>', 'Negrito')}${b('i', '<i>I</i>', 'Itálico')}${b('ul', '• Lista', 'Lista')}${b('ol', '1. Lista', 'Lista numerada')}${b('todo', '☐ Tarefas', 'Lista de tarefas')}${b('quote', '❝', 'Destaque')}</div>
    <div class="nt-corpo" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Texto da página" data-vazio="Escreva aqui…">${n.corpo}</div>
    <p class="es-dica nt-estado" role="status"></p>`;
}
function guardar(agora) {
  const n = atual(), t = k.root.querySelector('.nt-titulo'), c = k.root.querySelector('.nt-corpo'); if (!n || !t || !c) return;
  clearTimeout(relogio);
  const faz = () => { n.titulo = t.value.trim(); n.corpo = limpar(c.innerHTML); k.DB.salvarNota(n).then(() => { const e = k.root.querySelector('.nt-estado'); if (e) e.textContent = 'Salvo.'; }, () => k.aviso('Não consegui salvar. Pode estar faltando espaço no aparelho.')); };
  if (agora) faz(); else relogio = setTimeout(faz, 700);
}
function aposRender() {
  const c = k.root.querySelector('.nt-corpo'); if (!c) return;
  const t = k.root.querySelector('.nt-titulo');
  t.addEventListener('input', () => guardar()); c.addEventListener('input', () => guardar());
  t.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); c.focus(); } });
  c.addEventListener('blur', () => guardar(true));
  c.addEventListener('paste', (e) => { e.preventDefault(); const d = e.clipboardData; document.execCommand('insertHTML', false, d.getData('text/html') ? limpar(d.getData('text/html')) : k.esc(d.getData('text/plain')).replace(/\n/g, '<br>')); });
  c.addEventListener('click', (e) => { const li = e.target.closest('ul.todo > li'); if (li && e.target === li && e.offsetX < 26) { li.classList.toggle('ok'); guardar(); } });
  if (!atual()?.corpo && !t.value) t.focus();
}
function comando(v) {
  const c = k.root.querySelector('.nt-corpo'); if (!c) return;
  c.focus();
  const x = (cmd, arg) => document.execCommand(cmd, false, arg);
  if (v === 'b') x('bold'); else if (v === 'i') x('italic');
  else if (v === 'ul' || v === 'todo') {
    const li = getSelection().anchorNode?.parentElement?.closest('li'), ul = li?.parentElement;
    if (!ul || ul.tagName !== 'UL') x('insertUnorderedList');
    const lista = getSelection().anchorNode?.parentElement?.closest('ul');
    if (lista) lista.classList.toggle('todo', v === 'todo');
  } else if (v === 'ol') x('insertOrderedList');
  else x('formatBlock', v === 'quote' ? 'blockquote' : v);
  guardar();
}

export function instalarCaderno(kit) {
  k = kit;
  const recarregar = async () => { try { notas = (await k.DB.listarNotas()).map(ler).filter(Boolean); } catch { notas = []; } if (k.materias && ['inicio', 'caderno'].includes(k.tela.nome)) k.render(true); };
  recarregar();
  Object.assign(k.TELAS, { caderno: telaCaderno, nota: telaNota });
  const antes = k.EXTRA.aposRender;
  Object.assign(k.EXTRA, {
    aposRender() { antes?.(); aposRender(); },
    cadernoInicio: () => `<div class="es-grade">${nova}${ordenadas().slice(0, 5).map(cartao).join('')}</div>`,
    notas: () => notas, recarregarNotas: recarregar,
    async criarNota({ titulo, corpo }) { const n = { id: `n-${k.DB.novoId()}`, titulo, corpo: limpar(corpo), criado: Date.now() }; notas.push(n); await k.DB.salvarNota(n); k.ir('nota', { id: n.id }); },
    async receberNota(dados, quando) { const n = ler(dados); if (!n) return; n.atualizado = quando; await k.DB.salvarNota(n, true); },
  });
  Object.assign(k.ACOES, {
    async 'nota-nova'() { const n = { id: `n-${k.DB.novoId()}`, titulo: '', corpo: '', criado: Date.now() }; notas.push(n); await k.DB.salvarNota(n); k.ir('nota', { id: n.id }); },
    'nota-abrir'(v) { k.ir('nota', { id: v }); },
    'nota-cmd'(v) { comando(v); },
    async 'nota-apagar'() {
      const n = atual(); if (!n) return;
      if (await k.dialogo(`<p>Apagar a página "${k.esc(n.titulo || 'Sem título')}"? Não dá para desfazer.</p>`, [['nao', 'Cancelar', 'ghost'], ['sim', 'Apagar']]) !== 'sim') return;
      clearTimeout(relogio); await k.DB.apagarNota(n); notas = notas.filter((x) => x !== n); k.ir('caderno');
    },
  });
}
