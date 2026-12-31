// Aba "Estudar": a pessoa junta o material de uma matéria e o app vira resumo, questões, simulado e flashcards.
// O conteúdo vem da IA (estudo-ia.js) ou, sem IA nenhuma, das fichas do próprio atlas.
import * as DB from './estudo-db.js';
import * as IA from './estudo-ia.js';
import { lerFonte, ACEITA } from './estudo-arquivos.js';
import { instalar } from './estudo-mais.js';
import { instalarSync } from './estudo-sync.js';
import { instalarCaderno } from './estudo-caderno.js';
import { instalarAulas } from './estudo-aulas.js';
import { instalarTutor } from './estudo-tutor.js';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const embaralhar = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const norm = (v) => String(v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const pl = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const usd = (v) => (v < 0.01 ? 'menos de US$ 0,01' : `cerca de US$ ${v.toFixed(2).replace('.', ',')}`);
const NOVOS_POR_VEZ = 20, SEG_POR_QUESTAO = 90, MAX_ENVIO = 23e6; // 23 MB viram ~31 MB codificados (o limite da API é 32)

let root = null, app = null, materias = null;
let tela = { nome: 'inicio' }; // o que está aberto; continua igual ao trocar de aba e voltar
let form = null, geracao = null, relogio = 0;
// pontos de encaixe do estudo-mais.js (telas e ações extras)
const EXTRA = {}, CHIPS = {}, ENVIOS = {}, MUDANCAS = {};

export async function abrirEstudo(el, ctx) {
  if (!root) { root = el; app = ctx; root.addEventListener('click', aoClicar); root.addEventListener('change', aoMudar); root.addEventListener('submit', aoEnviar); root.addEventListener('input', aoDigitar); }
  if (!materias) {
    root.innerHTML = '<p class="pc-msg">Carregando…</p>';
    try { materias = await DB.listar(); } catch { root.innerHTML = '<p class="pc-msg">Este navegador bloqueou o armazenamento. Saia da navegação privada para usar os estudos.</p>'; return; }
  }
  render();
}

// ---------- Contas ----------
const vistosHoje = (m) => m.cartoes.filter((c) => c.srs && DB.venceu(c));
const novos = (m) => m.cartoes.filter((c) => !c.srs);
const materiaAtual = () => materias.find((m) => m.id === tela.id);
const guardar = (m) => DB.salvar(m).catch(() => aviso('Não consegui salvar. Pode estar faltando espaço no aparelho.'));

// ---------- Peças de tela ----------
function dialogo(html, botoes) { // botoes: [[valor, texto, 'ghost'?]]; devolve o valor escolhido
  return new Promise((ok) => {
    const d = document.createElement('dialog'); d.className = 'pc-dialog';
    d.innerHTML = `${html}<form method="dialog" class="pc-dialog-actions">${botoes.map(([v, t, c = '']) => `<button class="btn ${c}" value="${v}">${esc(t)}</button>`).join('')}</form>`;
    d.addEventListener('close', () => { ok(d.returnValue); d.remove(); });
    document.body.append(d); d.showModal();
  });
}
const aviso = (t) => dialogo(`<p>${esc(t)}</p>`, [['ok', 'Entendi']]);

function markdown(txt) { // só o básico que o resumo usa; o texto é escapado antes
  const linha = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
  let out = '', nivel = 0;
  const lista = (n) => { while (nivel < n) { out += '<ul>'; nivel++; } while (nivel > n) { out += '</ul>'; nivel--; } };
  for (const l of txt.split('\n')) {
    const h = l.match(/^\s*(#{1,4})\s+(.*)/), li = l.match(/^(\s*)(?:[-*•]|\d+[.)])\s+(.*)/);
    if (h) { lista(0); out += h[1].length < 3 ? `<h3>${linha(h[2])}</h3>` : `<h4>${linha(h[2])}</h4>`; }
    else if (li) { lista(li[1].length >= 2 ? Math.min(2, nivel + (nivel < 2 ? 1 : 0)) || 1 : 1); out += `<li>${linha(li[2])}</li>`; }
    else if (l.trim()) { lista(0); out += `<p>${linha(l.trim())}</p>`; }
  }
  lista(0);
  return out;
}
const topo = (titulo, voltar = 'inicio', extra = '') => `
  <header class="es-topo"><button type="button" class="btn ghost" data-a="ir" data-v="${voltar}" aria-label="Voltar">‹</button><h1>${esc(titulo)}</h1>${extra}</header>`;
const chips = (nome, opcoes, atual) => `<div class="qz-chips" role="group">${opcoes.map(([v, t]) =>
  `<button type="button" class="qz-chip qz-n ${String(v) === String(atual) ? 'on' : ''}" aria-pressed="${String(v) === String(atual)}" data-a="chip" data-c="${nome}" data-v="${v}">${esc(t)}</button>`).join('')}</div>`;

function render(manterRolagem = false) {
  if (!root) return;
  clearInterval(relogio);
  const y = root.scrollTop;
  root.innerHTML = `<div class="es-pagina${['inicio', 'caderno', 'turma', 'aulas'].includes(tela.nome) ? ' es-larga' : ''}">${(TELAS[tela.nome] || TELAS.inicio)()}</div>`;
  root.scrollTop = manterRolagem ? y : 0;
  EXTRA.aposRender?.();
  if (tela.nome === 'prova' && tela.fim) { tique(); relogio = setInterval(tique, 1000); }
}
const ir = (nome, extra = {}) => { tela = { nome, ...extra }; render(); };
const abrirTela = (t) => { tela = t; render(); };

const TELAS = {
  inicio() {
    const ord = materias.slice().sort((a, b) => (b.usado || b.criado) - (a.usado || a.criado));
    const rev = materias.reduce((n, m) => n + vistosHoje(m).length, 0);
    const cor = (s) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
    const sec = (titulo, corpo, extra = '') => `<section class="es-sec"><div class="es-sec-topo"><h2>${titulo}</h2>${extra}</div>${corpo}</section>`;
    const mat = (m) => {
      const r = vistosHoje(m).length, h = m.historico?.at(-1), pct = h ? Math.round((h.certas / h.total) * 100) : null;
      return `<button type="button" class="es-card" style="--h:${cor(m.id)}" data-a="abrir" data-v="${esc(m.id)}"><i></i><strong>${esc(m.nome)}</strong>
        <span>${pl(m.questoes.length, 'questão', 'questões')} · ${pl(m.cartoes.length, 'cartão', 'cartões')}</span>
        ${pct == null ? '' : `<span class="es-card-barra" title="Última nota"><u style="width:${pct}%"></u></span>`}
        <small>${r ? `<em>${r} para revisar</em>` : pct == null ? 'Ainda não treinou' : `Última nota ${pct}%`}</small></button>`;
    };
    const trilha = (id, nome) => `<button type="button" class="es-card es-card-trilha" style="--h:${cor(id + nome)}" data-a="area-atlas" data-v="${esc(id)}"><i></i><strong>${esc(nome)}</strong><span>Questões e flashcards do atlas 3D</span></button>`;
    const pratica = (v, nome, texto, a = 'ir') => `<button type="button" class="es-card es-card-plano" data-a="${a}" data-v="${v}"><strong>${nome}</strong><span>${texto}</span></button>`;
    return `
      <header class="es-topo"><h1>Estudar</h1><span class="es-topo-acoes"><button type="button" class="btn ghost" data-a="ir" data-v="turma">Turma</button><button type="button" class="btn ghost" data-a="ir" data-v="config">Conta</button></span></header>
      ${geracao ? `<button type="button" class="es-faixa" data-a="ir" data-v="gerando"><span>Gerando seu material…</span><b>Ver</b></button>` : ''}
      ${rev ? `<button type="button" class="es-faixa" data-a="revisar-tudo"><span><strong>${rev}</strong> ${rev === 1 ? 'cartão' : 'cartões'} para revisar hoje</span><b>Revisar</b></button>` : ''}
      ${EXTRA.inicio?.() || ''}
      ${sec('Minhas matérias', `<div class="es-grade"><button type="button" class="es-card es-card-novo" data-a="nova"><b>+</b><strong>Nova matéria</strong><span>De um PDF, slides, foto ou tema</span></button>${ord.map(mat).join('')}</div>`)}
      ${EXTRA.aulasInicio ? sec('Aulas', EXTRA.aulasInicio(), '<button type="button" class="es-link" data-a="ir" data-v="aulas">Ver tudo</button>') : ''}
      ${sec('Praticar', `<div class="es-grade es-grade-baixa">${EXTRA.praticar?.(pratica) || ''}${pratica('atlas', 'Questões do atlas', 'Monte um treino por região e sistema')}${pratica('', 'Dermátomos e reflexos', 'Matéria pronta, sem IA', 'criar-derm')}${pratica('caso-novo', 'Caso clínico', 'A IA faz o papel do paciente')}${pratica('plano', 'Plano de estudos', 'Organizado até o dia da prova')}${pratica('progresso', 'Progresso', 'Sequência, notas e pontos fracos')}</div>`)}
      ${EXTRA.cadernoInicio ? sec('Caderno', EXTRA.cadernoInicio(), '<button type="button" class="es-link" data-a="ir" data-v="caderno">Ver tudo</button>') : ''}`;
  },

  nova() {
    const m = form.id && materias.find((x) => x.id === form.id), chave = IA.temChave();
    return `${topo(m ? `Gerar mais: ${m.nome}` : 'Novo material', m ? 'materia' : 'inicio')}
      <form class="es-form" data-f="gerar">
        ${m?.fontes.length ? `<p class="es-dica">Usa o material que você já enviou: ${m.fontes.map((f) => esc(f.nome)).join(', ')}.</p>` : ''}
        <label class="es-campo"><span>${m ? 'Focar em algo? (opcional)' : 'Tema'}</span><input name="tema" value="${esc(form.tema)}" maxlength="300" placeholder="Ex.: ciclo cardíaco" autocomplete="off"></label>
        <div class="es-campo"><span>Arquivos</span>
          ${form.fontes.length ? `<ul class="es-arqs">${form.fontes.map((f, i) => `<li><span>${esc(f.nome)}</span><button type="button" data-a="tirar-arq" data-v="${i}" aria-label="Remover ${esc(f.nome)}">×</button></li>`).join('')}</ul>` : ''}
          <label class="es-soltar"><input type="file" name="arquivos" accept="${ACEITA}" multiple><b>${form.lendo ? 'Abrindo…' : 'Escolher arquivos'}</b><small>PDF, Word, PowerPoint, foto ou texto</small></label>
        </div>
        <label class="es-campo"><span>Ou cole um texto</span><textarea name="texto" rows="4" placeholder="Anotações da aula, trecho do livro…">${esc(form.texto)}</textarea></label>
        <p class="qz-label">Questões</p>${chips('nQuestoes', [[0, 'Nenhuma'], [10, '10'], [20, '20'], [30, '30']], form.nQuestoes)}
        <p class="qz-label">Estilo das questões</p>${chips('estilo', [['padrao', 'Prova da faculdade'], ['residencia', 'Residência (caso clínico, 5 alternativas)']], form.estilo)}
        ${form.estilo === 'residencia' ? `<p class="qz-label">Grande área</p>${chips('area', [['', 'Qualquer'], ...IA.GRANDES_AREAS], form.area)}` : ''}
        <p class="qz-label">Dificuldade</p>${chips('nivel', [['facil', 'Fácil'], ['medio', 'Média'], ['dificil', 'Difícil']], form.nivel)}
        <p class="qz-label">Flashcards</p>${chips('nCartoes', [[0, 'Nenhum'], [15, '15'], [30, '30'], [50, '50']], form.nCartoes)}
        <p class="qz-label">Resumo</p>${chips('resumo', [[1, 'Fazer'], [0, 'Não fazer']], form.resumo)}
        <p class="qz-label">Mnemônicos (macetes)</p>${chips('mnemonicos', [[1, 'Fazer'], [0, 'Não fazer']], form.mnemonicos)}
        <p class="es-erro" role="alert">${esc(form.erro || '')}</p>
        ${chave ? `<button class="btn qz-go" ${form.lendo ? 'disabled' : ''}>Gerar</button>
          <button type="button" class="es-link" data-a="copiar-modo">Usar outro chat de IA em vez da minha chave</button>`
        : `<button type="button" class="btn qz-go" data-a="copiar-modo" ${form.lendo ? 'disabled' : ''}>Continuar</button>
          <p class="es-dica">Sem chave configurada, o app monta o pedido e você cola num chat de IA que já usa (até os gratuitos). Para gerar direto aqui dentro, <button type="button" class="es-link" data-a="ir" data-v="config">configure uma chave</button>.</p>`}
      </form>`;
  },

  colar() {
    const arqs = tela.fontes.filter((f) => !f.texto);
    return `${topo('Gerar em outro chat', 'nova')}
      <ol class="es-passos">
        <li><p>Copie o pedido.</p><button type="button" class="btn" data-a="copiar">Copiar pedido</button> <span class="es-ok" role="status"></span></li>
        <li><p>Cole no chat de IA que você usa${arqs.length ? ` e <strong>anexe lá</strong>: ${arqs.map((f) => esc(f.nome)).join(', ')}` : ''}.</p></li>
        <li><p>Copie a resposta inteira e cole aqui.</p>
          <form data-f="colar"><textarea name="resposta" rows="7" aria-label="Resposta da IA" placeholder='{"titulo": …}' required></textarea>
          <p class="es-erro" role="alert"></p><button class="btn qz-go">Salvar</button></form></li>
      </ol>`;
  },

  gerando() {
    if (!geracao) return TELAS.inicio();
    return `${topo('Gerando')}<div class="es-gerando"><div class="es-roda" aria-hidden="true"></div>
      <p class="es-prog" role="status">${progresso()}</p><p class="es-dica">Pode usar as outras abas enquanto isso. Só não feche o app.</p>
      <button type="button" class="btn ghost" data-a="cancelar">Cancelar</button></div>`;
  },

  materia() {
    const m = materiaAtual(); if (!m) return TELAS.inicio();
    const aba = tela.aba || (m.resumo ? 'resumo' : m.questoes.length ? 'questoes' : 'cartoes');
    const abas = [['resumo', 'Resumo'], ['questoes', `Questões (${m.questoes.length})`], ['cartoes', `Flashcards (${m.cartoes.length})`], ['mais', 'Mais']];
    return `${topo(m.nome, 'inicio', `<button type="button" class="btn ghost" data-a="opcoes">Opções</button>`)}
      <div class="es-abas">${abas.map(([k, t]) => `<button type="button" class="${k === aba ? 'on' : ''}" aria-pressed="${k === aba}" data-a="aba" data-v="${k}">${t}</button>`).join('')}</div>
      ${{ resumo: abaResumo, questoes: abaQuestoes, cartoes: abaCartoes, mais: EXTRA.abaMais }[aba](m)}`;
  },

  prova() {
    const t = tela, i = t.i, q = t.itens[i], r = t.respostas[i], sim = t.modo === 'simulado', viu = !sim && r != null;
    return `
      <header class="es-topo"><h1 class="es-pos">Questão ${i + 1} de ${t.itens.length}</h1>${t.fim ? '<span class="es-tempo" role="timer"></span>' : ''}<button type="button" class="btn ghost" data-a="sair-prova">Sair</button></header>
      <div class="es-barra"><i style="width:${(t.respostas.filter((x) => x != null).length / t.itens.length) * 100}%"></i></div>
      <p class="es-enunciado">${esc(q.enunciado)}</p>
      <div class="es-alts">${q.alts.map((a, k) => {
        const c = viu ? (a === q.certa ? 'certa' : k === r ? 'errada' : '') : k === r ? 'marcada' : '';
        return `<button type="button" class="es-alt ${c}" data-a="responder" data-v="${k}" ${viu ? 'disabled' : ''} ${sim ? `aria-pressed="${k === r}"` : ''}><b>${'ABCDEF'[k]}</b><span>${esc(a)}</span></button>`;
      }).join('')}</div>
      ${viu ? `<div class="es-explica" role="status"><strong class="${q.alts[r] === q.certa ? 'ok' : 'err'}">${q.alts[r] === q.certa ? 'Certa' : 'Errada'}</strong>${q.explicacao ? `<p>${esc(q.explicacao)}</p>` : ''}${ver3d(q)}<button type="button" class="es-link" data-a="duvida" data-v="${i}">Não entendi: tirar dúvida com a IA</button></div>` : ''}
      <footer class="es-rodape">
        ${sim ? `<button type="button" class="btn ghost" data-a="passo" data-v="-1" ${i ? '' : 'disabled'}>Anterior</button>
          ${i < t.itens.length - 1 ? '<button type="button" class="btn" data-a="passo" data-v="1">Próxima</button>' : '<button type="button" class="btn" data-a="entregar">Entregar</button>'}`
        : viu ? `<span></span><button type="button" class="btn" data-a="passo" data-v="1">${i < t.itens.length - 1 ? 'Próxima' : 'Ver resultado'}</button>` : ''}
      </footer>`;
  },

  resultado() {
    const t = tela, n = t.itens.length, ok = (i) => t.itens[i].alts[t.respostas[i]] === t.itens[i].certa;
    const certas = t.itens.filter((_, i) => ok(i)).length, pct = Math.round((certas / n) * 100), topicos = {};
    t.itens.forEach((q, i) => { const x = (topicos[q.topico] ??= [0, 0]); x[1]++; if (ok(i)) x[0]++; });
    const lista = Object.entries(topicos).sort((a, b) => a[1][0] / a[1][1] - b[1][0] / b[1][1]);
    const erros = t.itens.map((q, i) => [q, t.respostas[i], i]).filter((_, i) => !ok(i));
    return `${topo('Resultado', 'materia')}
      <p class="qz-placar"><strong>${pct}%</strong> <span>${certas} de ${n} certas</span></p>
      ${lista.length > 1 ? `<p class="qz-label">Por assunto</p><ul class="es-topicos">${lista.map(([k, [a, b]]) => `<li><span>${esc(k)}</span><em>${a}/${b}</em><i><u style="width:${(a / b) * 100}%"></u></i></li>`).join('')}</ul>` : ''}
      <div class="qz-acoes">${erros.length ? `<button type="button" class="btn" data-a="refazer">Refazer as erradas</button>
        <button type="button" class="btn ghost" data-a="erros-cartoes" ${t.virou ? 'disabled' : ''}>${t.virou ? 'Flashcards criados' : 'Virar flashcards'}</button>` : ''}</div>
      ${erros.length ? `<p class="qz-label">Para revisar</p>${erros.map(([q, r, i]) => `<article class="es-erro-item"><p>${esc(q.enunciado)}</p>
        <p class="ok">${esc(q.certa)}</p><p class="err">${r == null ? 'Sem resposta' : `Você marcou: ${esc(q.alts[r])}`}</p>${q.explicacao ? `<p class="es-dica">${esc(q.explicacao)}</p>` : ''}<button type="button" class="es-link" data-a="duvida" data-v="${i}">Tirar dúvida com a IA</button></article>`).join('')}` : '<p>Você acertou todas.</p>'}`;
  },

  revisao() {
    const t = tela, c = t.fila[0]?.c;
    if (!c) return `${topo('Revisão', t.id ? 'materia' : 'inicio')}<div class="es-vazio"><p><strong>${pl(t.feitos, 'cartão revisado', 'cartões revisados')}.</strong></p><p>Os que você achou difíceis voltam antes; os fáceis, bem depois.</p>
      <button type="button" class="btn" data-a="ir" data-v="${t.id ? 'materia' : 'inicio'}">Concluir</button></div>`;
    const prazo = (n) => { const d = DB.agendar(c.srs, n).dias; return d === 0 ? 'de novo' : pl(d, 'dia', 'dias'); };
    return `${topo(`Faltam ${t.fila.length}`, t.id ? 'materia' : 'inicio')}
      <button type="button" class="es-cartao ${t.virado ? 'virado' : ''}" data-a="virar" ${t.virado ? 'aria-disabled="true"' : ''}>
        ${c.img ? EXTRA.imagemCartao(c, t.virado) : `<span class="es-frente">${esc(c.frente)}</span>`}${t.virado ? `<span class="es-verso" role="status">${esc(c.verso || (c.img ? 'Confira na imagem.' : ''))}</span>` : '<small>Toque para ver a resposta</small>'}</button>
      ${t.virado ? `${ver3d(c)}<div class="es-notas">${[['Errei', 'err'], ['Difícil', ''], ['Bom', ''], ['Fácil', 'ok']].map(([n, k], i) => `<button type="button" class="${k}" data-a="nota" data-v="${i}"><b>${n}</b><small>${prazo(i)}</small></button>`).join('')}</div>` : ''}`;
  },

  atlas() {
    const f = (tela.f ??= { area: 'membro-superior', sis: 'esqueleto' }), n = pecasAtlas(f).length;
    return `${topo('Criar do atlas')}
      <p class="es-dica">Questões e flashcards com as fichas do modelo 3D. Não usa IA nem internet.</p>
      <p class="qz-label">Região</p>${chips('area', app.areas, f.area)}
      <p class="qz-label">Sistema</p>${chips('sis', app.sistemas, f.sis)}
      <p class="qz-conta">${n ? pl(n, 'estrutura', 'estruturas') : 'Nenhuma estrutura deste sistema nesta região.'}</p>
      <button type="button" class="btn qz-go" data-a="criar-atlas" ${n ? '' : 'disabled'}>Criar</button>
      <p class="qz-label">Matéria pronta</p>
      <button type="button" class="btn ghost" data-a="criar-derm">Dermátomos, miótomos e reflexos</button>`;
  },

  config() {
    const m = IA.modeloAtual();
    return `${topo('Conta')}
      ${EXTRA.conta?.() || ''}
      <section class="es-bloco"><h2>Gerar com IA direto no app (opcional)</h2>
        <p class="es-dica">Precisa de uma chave da API da Anthropic, paga por uso. Crie em <a href="https://platform.claude.com/settings/keys" target="_blank" rel="noopener">platform.claude.com</a> e defina lá um limite de gasto. A chave fica só neste aparelho; quem usar este navegador consegue usá-la. O material que você enviar vai para a Anthropic na hora de gerar.</p>
        ${IA.temChave() ? '<p><strong class="ok">Chave salva neste aparelho.</strong></p><button type="button" class="btn ghost" data-a="tirar-chave">Remover chave</button>'
        : `<form data-f="chave"><label class="es-campo"><span>Chave da API</span><input name="chave" type="password" autocomplete="off" spellcheck="false" required></label><button class="btn">Salvar chave</button></form>`}
        <p class="qz-label">Modelo</p>${chips('modelo', IA.MODELOS.map((x) => [x.id, `${x.nome}: ${x.nota}`]), m.id)}
      </section>
      <section class="es-bloco"><h2>Cópia de segurança</h2>
        <p class="es-dica">Seus estudos ficam só neste aparelho. Baixe uma cópia para não perder ou para levar a outro. Os arquivos enviados e a chave não entram na cópia.</p>
        <div class="qz-acoes"><button type="button" class="btn ghost" data-a="exportar" ${materias.length ? '' : 'disabled'}>Baixar cópia</button>
        <label class="btn ghost es-importar">Restaurar cópia ou abrir matéria recebida<input type="file" name="importar" accept=".json,application/json"></label></div>
      </section>`;
  },
};

const ver3d = (x) => (x.peca ? `<button type="button" class="es-link es-3d" data-a="ver3d" data-v="${esc(x.peca)}">Ver no 3D</button>` : '');
function abaResumo(m) {
  return m.resumo ? `${EXTRA.audio(m)}<article class="es-resumo">${markdown(m.resumo)}</article>` : `<div class="es-vazio"><p>Esta matéria ainda não tem resumo.</p><button type="button" class="btn" data-a="mais" data-v="resumo">Gerar resumo</button></div>`;
}
function abaQuestoes(m) {
  const n = m.questoes.length, erradas = m.questoes.filter((q) => q.ultima === false).length;
  if (!n) return `<div class="es-vazio"><p>Nenhuma questão ainda.</p><button type="button" class="btn" data-a="mais" data-v="questoes">Gerar questões</button></div>`;
  const qtd = Math.min(tela.qtd || 10, n), ops = [10, 20, 30].filter((x) => x < n).concat(n);
  return `<p class="qz-label">Quantas</p>${chips('qtd', ops.map((x) => [x, x === n ? `Todas (${n})` : x]), qtd)}
    <div class="es-modos">
      <button type="button" data-a="comecar" data-v="treino"><b>Treino</b><span>Corrige e explica a cada resposta</span></button>
      <button type="button" data-a="comecar" data-v="simulado"><b>Simulado</b><span>${Math.round((qtd * SEG_POR_QUESTAO) / 60)} min, correção só no final</span></button>
      ${erradas ? `<button type="button" data-a="comecar" data-v="erradas"><b>Só as que errei</b><span>${pl(erradas, 'questão', 'questões')}</span></button>` : ''}
    </div>
    <button type="button" class="es-link" data-a="mais" data-v="questoes">Gerar mais questões</button>
    <details class="es-todas"><summary>Ver todas as questões</summary>${m.questoes.map((q) => `<div class="es-linha"><div><p>${esc(q.enunciado)}</p><p class="es-dica">${esc(q.certa)}</p></div><button type="button" data-a="apagar-q" data-v="${esc(q.id)}" aria-label="Apagar questão">×</button></div>`).join('')}</details>`;
}
function abaCartoes(m) {
  const r = vistosHoje(m).length, nv = Math.min(novos(m).length, NOVOS_POR_VEZ);
  return `${m.cartoes.length ? (r + nv ? `<button type="button" class="btn qz-go" data-a="revisar">Estudar ${pl(r + nv, 'cartão', 'cartões')}</button><p class="es-dica">${r} para revisar, ${pl(nv, 'novo', 'novos')} desta vez.</p>` : '<p class="es-dica">Tudo em dia. Volte amanhã para a próxima revisão.</p>') : ''}
    <form class="es-form es-novo" data-f="cartao"><p class="qz-label">Escrever um cartão</p>
      <input name="frente" aria-label="Frente" placeholder="Frente: pergunta ou termo" required maxlength="500" autocomplete="off"><textarea name="verso" rows="2" aria-label="Verso" placeholder="Verso: resposta" required maxlength="2000"></textarea><button class="btn ghost">Adicionar</button></form>
    <label class="btn ghost es-importar">Cartão de imagem (tapar partes)<input type="file" name="oclusao" accept="image/*"></label>
    <button type="button" class="es-link" data-a="mais" data-v="cartoes">Gerar mais flashcards</button>
    ${m.cartoes.length ? `<details class="es-todas"><summary>Ver todos os cartões</summary>${m.cartoes.map((c) => `<div class="es-linha"><div><p>${esc(c.frente)}</p><p class="es-dica">${esc(c.verso)}</p></div><button type="button" data-a="apagar-c" data-v="${esc(c.id)}" aria-label="Apagar cartão">×</button></div>`).join('')}</details>` : ''}`;
}

// ---------- Questões e cartões do atlas (sem IA) ----------
const pecasAtlas = ({ area, sis }) => app.parts.filter((p) => p.system === sis && p.desc && app.areaDe(p) === area);
const GENERICAS = /^(musculo|nervo|arteria|veia|ligamento|osso|ramo|ramos|cabeca|parte|direit[oa]|esquerd[oa]|lateral|medial|anterior|posterior|superior|inferior|profund[oa]|superficial|longo|longa|curto|curta|comum|primeir[oa]|segund[oa]|terceir[oa]|quart[oa]|quint[oa])s?$/;
function entregaNome(p) { // a descrição repete o nome da estrutura? então não serve de enunciado
  const d = norm(p.desc);
  return norm(p.name).split(/[^a-z0-9]+/).some((w) => w.length > 3 && !GENERICAS.test(w) && d.includes(w.slice(0, Math.max(4, w.length - 2))));
}
function criarDoAtlas(f) {
  const ps = pecasAtlas(f), porRegiao = (p) => embaralhar(ps.filter((x) => x !== p && x.region === p.region)), nome = (l, k) => l.find(([v]) => v === k)[1];
  const questoes = ps.filter((p) => !entregaNome(p)).map((p) => {
    const erradas = [];
    for (const x of [...porRegiao(p), ...embaralhar(ps)]) { if (erradas.length === 3) break; if (norm(x.name) !== norm(p.name) && x.desc !== p.desc && !erradas.includes(x.name)) erradas.push(x.name); }
    return { id: DB.novoId(), enunciado: `${p.desc} Qual é a estrutura?`, certa: p.name, erradas, explicacao: p.latin ? `Em latim: ${p.latin}.` : '', topico: app.regiaoDe(p), peca: p.id };
  }).filter((q) => q.erradas.length >= 2);
  const cartoes = ps.map((p) => ({ id: DB.novoId(), frente: p.name, verso: p.desc + (p.latin ? `\n${p.latin}` : ''), peca: p.id }));
  return { id: DB.novoId(), nome: `${nome(app.areas, f.area)}: ${nome(app.sistemas, f.sis).toLowerCase()}`, criado: Date.now(), fontes: [], resumo: '', questoes, cartoes, historico: [] };
}

// ---------- Geração ----------
const formNovo = (extra = {}) => ({ id: null, tema: '', texto: '', fontes: [], nQuestoes: 10, nCartoes: 15, resumo: 1, nivel: 'medio', estilo: 'padrao', area: '', mnemonicos: 0, erro: '', ...extra });
async function juntarFontes() {
  const m = form.id && materias.find((x) => x.id === form.id), antigas = [];
  for (const f of m?.fontes || []) { const a = f.arquivo && await DB.lerArquivo(f.arquivo).catch(() => null); if (a) antigas.push(a); }
  const novas = form.fontes.slice();
  if (form.texto.trim()) novas.push({ nome: 'Texto colado', texto: form.texto.trim() });
  return { antigas, novas, todas: [...antigas, ...novas] };
}
function pedidoDoForm() {
  const m = form.id && materias.find((x) => x.id === form.id);
  return IA.montarPedido({
    tema: form.tema.trim() || (m && !m.fontes.length ? m.nome : ''), nQuestoes: +form.nQuestoes, nCartoes: +form.nCartoes, resumo: !!+form.resumo, nivel: form.nivel, estilo: form.estilo, area: form.area, mnemonicos: !!+form.mnemonicos,
    evitar: m ? [...(+form.nQuestoes ? m.questoes.slice(-100).map((q) => q.enunciado) : []), ...(+form.nCartoes ? m.cartoes.slice(-150).map((c) => c.frente) : [])] : [],
  });
}
function faltaAlgo() {
  if (!form.id && !form.tema.trim() && !form.texto.trim() && !form.fontes.length) return 'Escreva um tema, cole um texto ou escolha um arquivo.';
  if (!+form.nQuestoes && !+form.nCartoes && !+form.resumo && !+form.mnemonicos) return 'Escolha pelo menos um: questões, flashcards, resumo ou mnemônicos.';
  return '';
}
async function receber(f, novas, r) { // guarda o que chegou na matéria nova ou na que já existia
  let m = f.id && materias.find((x) => x.id === f.id);
  if (!m) { m = { id: DB.novoId(), nome: r.titulo || f.tema.trim() || f.fontes[0]?.nome || 'Sem título', criado: Date.now(), fontes: [], resumo: '', questoes: [], cartoes: [], historico: [] }; materias.push(m); }
  for (const x of novas) { const arquivo = DB.novoId(); try { await DB.salvarArquivo({ ...x, id: arquivo }); m.fontes.push({ nome: x.nome, arquivo }); } catch { /* sem espaço: o conteúdo gerado ainda é salvo */ } }
  if (r.resumo) m.resumo = r.resumo;
  m.questoes.push(...r.questoes.map((q) => ({ ...q, id: DB.novoId() })));
  m.cartoes.push(...r.cartoes.map((c) => ({ ...c, id: DB.novoId() })));
  if (r.mnemonicos?.length) (m.mnemonicos ??= []).push(...r.mnemonicos);
  m.usado = Date.now();
  await guardar(m); DB.persistir();
  return m;
}
function progresso() {
  const p = geracao.p;
  if (!p) return geracao.fase;
  const x = [p.questoes && pl(p.questoes, 'questão', 'questões'), p.cartoes && pl(p.cartoes, 'cartão', 'cartões')].filter(Boolean).join(' e ');
  return x ? `Escrevendo: ${x}` : 'Escrevendo o resumo…';
}
const pintarProgresso = () => { const e = root.querySelector('.es-prog'); if (e && geracao) e.textContent = progresso(); };

async function gerar() {
  if (geracao) return ir('gerando');
  form.erro = faltaAlgo(); if (form.erro) return render(true);
  const f = form, pedido = pedidoDoForm(), ctl = new AbortController(), g = (geracao = { fase: 'Preparando o material…', ctl });
  ir('gerando');
  try {
    const { novas, todas } = await juntarFontes();
    if (todas.reduce((n, x) => n + (x.dados?.byteLength || x.texto?.length || 0), 0) > MAX_ENVIO) throw new Error('Os arquivos passam de 23 MB juntos. Envie menos de cada vez ou divida o PDF.');
    if (todas.some((x) => x.dados || x.texto.length > 60000)) { // material grande: mostra o preço antes de gastar
      g.fase = 'Calculando o custo…'; pintarProgresso();
      const e = await IA.estimar(todas, pedido, ctl.signal);
      if (e.usd > 0.25 && !ctl.signal.aborted) {
        const ok = await dialogo(`<h2>Material grande</h2><p>Só a leitura custa ${usd(e.usd)} na sua conta da IA, mais a escrita das questões. Continuar?</p>`, [['nao', 'Voltar', 'ghost'], ['sim', 'Continuar']]);
        if (ok !== 'sim') ctl.abort();
      }
    }
    if (ctl.signal.aborted) throw Object.assign(new Error(), { name: 'AbortError' });
    g.fase = 'Lendo e planejando… costuma ser a parte mais demorada.'; pintarProgresso();
    const r = await IA.gerar(todas, pedido, { signal: ctl.signal, progresso: (p) => { g.p = p; pintarProgresso(); } });
    const m = await receber(f, novas, r);
    geracao = null; if (form === f) form = null;
    if (tela.nome === 'gerando') { tela = { nome: 'materia', id: m.id }; }
    if (!root.hidden) render(true);
    app.avisar?.(`"${m.nome}" está pronto. Custou ${usd(r.usd)}.`);
  } catch (e) {
    geracao = null; f.erro = e.name === 'AbortError' ? '' : e.message || 'Algo deu errado. Tente de novo.';
    if (tela.nome === 'gerando') { form = f; tela = { nome: 'nova', id: f.id }; render(); } else if (f.erro) { render(true); aviso(f.erro); }
  }
}

// ---------- Prova ----------
function comecar(questoes, modo, id) {
  const itens = questoes.map((q) => ({ ...q, alts: embaralhar([q.certa, ...q.erradas]).slice(0, 6) }));
  for (const q of itens) if (!q.alts.includes(q.certa)) q.alts[0] = q.certa;
  ir('prova', { id, modo, itens, i: 0, respostas: itens.map(() => null), fim: modo === 'simulado' ? Date.now() + itens.length * SEG_POR_QUESTAO * 1000 : 0 });
}
function tique() {
  if (tela.nome !== 'prova' || !tela.fim) return clearInterval(relogio);
  const s = Math.max(0, Math.round((tela.fim - Date.now()) / 1000)), e = root.querySelector('.es-tempo');
  if (e) { e.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; e.classList.toggle('err', s < 60); }
  if (!s) entregar();
}
function entregar() {
  const t = tela, m = materiaAtual();
  let certas = 0;
  t.itens.forEach((q, i) => {
    const ok = q.alts[t.respostas[i]] === q.certa; if (ok) certas++;
    const orig = m?.questoes.find((x) => x.id === q.id); if (orig) { orig.ultima = ok; orig.vezes = (orig.vezes || 0) + 1; orig.acertos = (orig.acertos || 0) + (ok ? 1 : 0); }
  });
  EXTRA.registrar?.({ q: t.itens.length, ok: certas });
  if (m) { (m.historico ??= []).push({ quando: Date.now(), modo: t.modo, certas, total: t.itens.length }); m.usado = Date.now(); guardar(m); }
  ir('resultado', { id: t.id, itens: t.itens, respostas: t.respostas, modo: t.modo });
}

// ---------- Eventos ----------
const ACOES = {
  ir(v) {
    if (v === 'nova' && !form) form = formNovo();
    const id = tela.id || form?.id;
    ir(v, v === 'materia' ? { id, aba: tela.abaVolta || { prova: 'questoes', resultado: 'questoes', revisao: 'cartoes' }[tela.nome] } : v === 'nova' ? { id } : {});
  },
  nova() { form = form && !form.id ? form : formNovo(); ir('nova'); },
  abrir(v) { ir('materia', { id: v }); },
  aba(v) { tela.aba = v; render(); },
  mais(v) { form = formNovo({ id: tela.id, nQuestoes: v === 'questoes' ? 10 : 0, nCartoes: v === 'cartoes' ? 15 : 0, resumo: v === 'resumo' ? 1 : 0, mnemonicos: v === 'mnemonicos' ? 1 : 0 }); ir('nova', { id: tela.id }); },
  chip(v, b) {
    const c = b.dataset.c;
    if (CHIPS[c]) CHIPS[c](v); else if (c === 'modelo') IA.guardarModelo(v); else if (c === 'qtd') tela.qtd = +v; else if (tela.nome === 'atlas' && (c === 'area' || c === 'sis')) tela.f[c] = v; else form[c] = v;
    render(true);
  },
  'tirar-arq'(v) { form.fontes.splice(+v, 1); render(true); },
  async 'copiar-modo'() {
    form.erro = faltaAlgo(); if (form.erro) return render(true);
    const { novas, todas } = await juntarFontes();
    ir('colar', { id: form.id, novas, fontes: todas, pedido: IA.pedidoParaCopiar(todas, pedidoDoForm()) });
  },
  async copiar() {
    let ok = true;
    try { await navigator.clipboard.writeText(tela.pedido); } catch {
      const t = document.createElement('textarea'); t.value = tela.pedido; document.body.append(t); t.select(); ok = document.execCommand('copy'); t.remove();
    }
    root.querySelector('.es-ok').textContent = ok ? 'Copiado' : 'O navegador não deixou copiar';
  },
  cancelar() { geracao?.ctl.abort(); },
  comecar(v) {
    const m = materiaAtual(), n = Math.min(tela.qtd || 10, m.questoes.length);
    if (v === 'erradas') return comecar(embaralhar(m.questoes.filter((q) => q.ultima === false)), 'treino', m.id);
    // primeiro as que ainda não caíram, depois as erradas, por fim as já acertadas
    const peso = (q) => (q.ultima === undefined ? 0 : q.ultima ? 2 : 1);
    comecar(embaralhar(embaralhar(m.questoes).sort((a, b) => peso(a) - peso(b)).slice(0, n)), v, m.id);
  },
  responder(v) {
    const t = tela; if (t.modo !== 'simulado' && t.respostas[t.i] != null) return;
    t.respostas[t.i] = t.modo === 'simulado' && t.respostas[t.i] === +v ? null : +v; render(true);
    if (t.modo !== 'simulado') root.querySelector('.es-rodape').scrollIntoView({ block: 'nearest' });
  },
  passo(v) { const n = tela.i + +v; if (n < 0) return; if (n >= tela.itens.length) return entregar(); tela.i = n; render(); },
  async entregar() {
    const f = tela.respostas.filter((x) => x == null).length, t = tela;
    if (f && await dialogo(`<p>${f === 1 ? 'Falta 1 questão' : `Faltam ${f} questões`} sem resposta. Entregar assim?</p>`, [['nao', 'Voltar', 'ghost'], ['sim', 'Entregar']]) !== 'sim') return;
    if (tela === t) entregar(); // o tempo pode ter acabado com a pergunta aberta
  },
  async 'sair-prova'() {
    const t = tela;
    if (t.respostas.some((x) => x != null) && await dialogo('<p>Sair agora? As respostas desta rodada não ficam salvas.</p>', [['nao', 'Continuar', 'ghost'], ['sim', 'Sair']]) !== 'sim') return;
    if (tela === t) ir('materia', { id: t.id, aba: 'questoes' });
  },
  refazer() { comecar(embaralhar(tela.itens.filter((q, i) => q.alts[tela.respostas[i]] !== q.certa)), 'treino', tela.id); },
  'erros-cartoes'() {
    const m = materiaAtual(), tem = new Set(m.cartoes.map((c) => c.frente));
    tela.itens.forEach((q, i) => { if (q.alts[tela.respostas[i]] !== q.certa && !tem.has(q.enunciado)) m.cartoes.push({ id: DB.novoId(), frente: q.enunciado, verso: q.certa + (q.explicacao ? `\n${q.explicacao}` : ''), ...(q.peca && { peca: q.peca }) }); });
    guardar(m); tela.virou = true; render(true);
  },
  revisar() { const m = materiaAtual(); revisao([m], true, m.id); },
  'revisar-tudo'() { revisao(materias, false); },
  virar() { if (!tela.virado) { tela.virado = true; render(true); } },
  nota(v) {
    const t = tela, x = t.fila.shift(); if (!x) return;
    x.c.srs = DB.agendar(x.c.srs, +v); x.m.usado = Date.now(); guardar(x.m);
    if (+v === 0) t.fila.splice(Math.min(4, t.fila.length), 0, x); else { t.feitos++; EXTRA.registrar?.({ c: 1 }); }
    t.virado = false; render();
  },
  ver3d(v) { app.verNo3D(v); },
  async 'criar-atlas'() { const m = criarDoAtlas(tela.f); materias.push(m); await guardar(m); DB.persistir(); ir('materia', { id: m.id }); },
  async 'criar-derm'() {
    const { materiaDermatomos } = await import('./dermatomos.js');
    const m = { id: DB.novoId(), nome: 'Dermátomos, miótomos e reflexos', criado: Date.now(), fontes: [], resumo: '', historico: [], ...materiaDermatomos(DB.novoId, embaralhar) };
    materias.push(m); await guardar(m); DB.persistir(); ir('materia', { id: m.id });
  },
  'apagar-q'(v) { const m = materiaAtual(); m.questoes = m.questoes.filter((q) => q.id !== v); guardar(m); manterAberto(); },
  'apagar-c'(v) { const m = materiaAtual(); m.cartoes = m.cartoes.filter((c) => c.id !== v); guardar(m); manterAberto(); },
  async opcoes() {
    const m = materiaAtual(); dialogoNome = m.nome;
    const r = await dialogo(`<h2>${esc(m.nome)}</h2><p class="es-dica">${m.fontes.length ? `Material: ${m.fontes.map((f) => esc(f.nome)).join(', ')}` : 'Sem arquivos enviados.'}</p>
      <label class="es-campo"><span>Nome</span><input class="es-nome" value="${esc(m.nome)}" maxlength="120"></label>`, [['apagar', 'Apagar matéria', 'ghost perigo'], ['', 'Fechar', 'ghost'], ['salvar', 'Salvar']]);
    if (r === 'salvar') { m.nome = dialogoNome || m.nome; await guardar(m); render(true); }
    if (r === 'apagar' && await dialogo(`<p>Apagar "${esc(m.nome)}" com as questões, os flashcards e os arquivos? Não dá para desfazer.</p>`, [['nao', 'Cancelar', 'ghost'], ['sim', 'Apagar']]) === 'sim') {
      await DB.apagar(m); materias = materias.filter((x) => x !== m); if (form?.id === m.id) form = null; ir('inicio');
    }
  },
  'tirar-chave'() { IA.guardarChave(''); render(true); },
  exportar() {
    const dados = { app: 'anatomia-estudo', versao: 1, materias: materias.map((m) => ({ ...m, fontes: [], cartoes: m.cartoes.filter((c) => !c.img) })) }; // as imagens dos cartões ficam só no aparelho
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(dados)], { type: 'application/json' }));
    a.download = `estudos-${new Date().toLocaleDateString('sv')}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  },
};
function manterAberto() { render(true); const d = root.querySelector('.es-todas'); if (d) d.open = true; }
function revisao(ms, comNovos, id) {
  const fila = ms.flatMap((m) => [...embaralhar(vistosHoje(m)), ...(comNovos ? novos(m).slice(0, NOVOS_POR_VEZ) : [])].map((c) => ({ m, c })));
  ir('revisao', { id, fila, feitos: 0, virado: false });
}

function aoClicar(e) {
  const b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
  ACOES[b.dataset.a]?.(b.dataset.v, b);
}
function aoDigitar(e) { if (tela.nome === 'nova' && form && (e.target.name === 'tema' || e.target.name === 'texto')) form[e.target.name] = e.target.value; }
let dialogoNome = '';
document.addEventListener('input', (e) => { if (e.target.classList?.contains('es-nome')) dialogoNome = e.target.value.trim(); });

async function aoMudar(e) {
  if (e.target.name === 'arquivos') {
    const f = form, lista = [...e.target.files]; if (!lista.length) return;
    f.lendo = true; f.erro = ''; render(true);
    const erros = [];
    for (const x of lista) { try { f.fontes.push(await lerFonte(x)); } catch (er) { erros.push(er.message); } }
    f.lendo = false; f.erro = erros.join(' ');
    if (form === f && tela.nome === 'nova') render(true);
  } else if (e.target.name === 'importar') {
    try {
      const j = JSON.parse(await e.target.files[0].text()); if (j.app !== 'anatomia-estudo' || !Array.isArray(j.materias)) throw 0;
      const lidas = lerCopia(j);
      const novas = lidas.filter((m) => !materias.some((x) => x.id === m.id)); // a versão deste aparelho nunca é sobrescrita
      for (const m of novas) { await DB.salvar(m); materias.push(m); }
      await aviso(novas.length ? `${pl(novas.length, 'matéria restaurada', 'matérias restauradas')}.${lidas.length > novas.length ? ' As que já estavam aqui ficaram como estavam.' : ''}` : 'Tudo que está nessa cópia já existe neste aparelho.');
      ir('inicio');
    } catch { aviso('Esse arquivo não é uma cópia dos seus estudos.'); }
    e.target.value = '';
  } else if (MUDANCAS[e.target.name]) MUDANCAS[e.target.name](e);
}
async function aoEnviar(e) {
  e.preventDefault();
  const f = e.target, tipo = f.dataset.f;
  if (tipo === 'gerar') { if (!form.lendo) { if (IA.temChave()) gerar(); else ACOES['copiar-modo'](); } }
  else if (tipo === 'chave') { IA.guardarChave(f.chave.value); if (form) ir('nova', { id: form.id }); else render(); }
  else if (tipo === 'cartao') {
    const m = materiaAtual(), frente = f.frente.value.trim(), verso = f.verso.value.trim(); if (!frente || !verso) return;
    m.cartoes.push({ id: DB.novoId(), frente, verso }); await guardar(m); render(true); root.querySelector('[name=frente]').focus({ preventScroll: true });
  } else if (tipo === 'colar') {
    try { const r = IA.lerResposta(f.resposta.value), m = await receber(form, tela.novas, r); form = null; ir('materia', { id: m.id }); }
    catch (er) { f.querySelector('.es-erro').textContent = er.message; }
  } else if (ENVIOS[tipo]) ENVIOS[tipo](f);
}
// teclado: A–F ou 1–6 respondem; espaço vira o cartão e 1–4 dão a nota
export function teclaEstudo(e) {
  if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]') || /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return false;
  const k = e.key.toLowerCase();
  if (tela.nome === 'revisao' && tela.fila[0]) {
    if (!tela.virado && k === ' ') { ACOES.virar(); return true; }
    if (tela.virado && /^[1-4]$/.test(k)) { ACOES.nota(+k - 1); return true; }
  } else if (tela.nome === 'prova') {
    const i = /^[1-6]$/.test(k) ? +k - 1 : k.length === 1 ? 'abcdef'.indexOf(k) : -1;
    if (i >= 0 && i < tela.itens[tela.i].alts.length) { ACOES.responder(i); return true; }
    if (k === 'arrowright' && (tela.modo === 'simulado' ? tela.i < tela.itens.length - 1 : tela.respostas[tela.i] != null)) { ACOES.passo(1); return true; }
    if (k === 'arrowleft' && tela.modo === 'simulado') { ACOES.passo(-1); return true; }
  }
  return false;
}

const recarregar = async () => { materias = await DB.listar(); if (['inicio', 'nuvem', 'turma', 'config'].includes(tela.nome)) render(true); };
const KIT = {
  TELAS, ACOES, EXTRA, CHIPS, ENVIOS, MUDANCAS, DB, IA, esc, pl, topo, chips, markdown, dialogo, aviso, ir, abrirTela, render, embaralhar, guardar, materiaAtual, lerCopia, recarregar,
  get tela() { return tela; }, get materias() { return materias; }, get app() { return app; }, get root() { return root; },
};
instalar(KIT);
instalarCaderno(KIT);
instalarAulas(KIT);
instalarTutor(KIT);
instalarSync(KIT);

// Lê matérias vindas de fora (cópia, arquivo da turma, servidor) aceitando só os campos conhecidos.
function lerCopia(j) {
  const t = (v) => (typeof v === 'string' ? v : ''), num = (v) => (Number.isFinite(v) ? v : 0);
  const srs = (x) => (x && Number.isFinite(x.vence) ? { srs: { dias: num(x.dias), facil: num(x.facil) || 2.5, vezes: num(x.vezes), vence: x.vence } } : {});
  return (j.materias || []).filter(Boolean).map((m) => ({ id: t(m.id) || DB.novoId(), nome: t(m.nome) || 'Sem título', criado: num(m.criado) || Date.now(), usado: num(m.usado), fontes: [], resumo: t(m.resumo),
    questoes: (m.questoes || []).filter((q) => t(q.enunciado) && t(q.certa) && Array.isArray(q.erradas)).map((q) => ({ id: t(q.id) || DB.novoId(), enunciado: q.enunciado, certa: q.certa, erradas: q.erradas.map(t).filter(Boolean), explicacao: t(q.explicacao), topico: t(q.topico) || 'Geral', ...(t(q.peca) && { peca: q.peca }), ...(q.vezes > 0 && { vezes: num(q.vezes), acertos: Math.min(num(q.acertos), num(q.vezes)) }), ...(typeof q.ultima === 'boolean' && { ultima: q.ultima }) })),
    cartoes: (m.cartoes || []).filter((c) => t(c.frente) && t(c.verso)).map((c) => ({ id: t(c.id) || DB.novoId(), frente: c.frente, verso: c.verso, ...(t(c.peca) && { peca: c.peca }), ...srs(c.srs) })),
    mnemonicos: (Array.isArray(m.mnemonicos) ? m.mnemonicos : []).filter((x) => t(x?.frase)).map((x) => ({ tema: t(x.tema), frase: x.frase, explica: t(x.explica) })),
    historico: (m.historico || []).filter((h) => h.total > 0).map((h) => ({ quando: num(h.quando), modo: t(h.modo), certas: num(h.certas), total: num(h.total) })) }));
}
