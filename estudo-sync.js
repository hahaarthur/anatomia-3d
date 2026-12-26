// Sincronização opcional entre aparelhos e baralhos da turma, num projeto Supabase da própria pessoa.
// Sem servidor configurado e sem conta, nada sai do aparelho. As tabelas estão em sync.sql.
const LS = {
  ler(n, padrao) { try { return JSON.parse(localStorage.getItem(n)) ?? padrao; } catch { return padrao; } },
  gravar(n, v) { try { if (v == null) localStorage.removeItem(n); else localStorage.setItem(n, JSON.stringify(v)); } catch { /* armazenamento bloqueado */ } },
};
let k, padrao = null, ocupado = null, relogio = 0, pendente = false, erro = '';
const servidor = () => LS.ler('sync-servidor', null) || padrao;
const sessao = () => LS.ler('sync-sessao', null);
const turma = () => LS.ler('sync-turma', null);
const ligado = () => !!(servidor() && sessao());

async function chamar(caminho, { metodo = 'GET', corpo, token, prefer } = {}) {
  const s = servidor(); if (!s) throw new Error('Falta configurar o servidor.');
  let r;
  try {
    r = await fetch(s.url + caminho, { method: metodo, body: corpo === undefined ? undefined : JSON.stringify(corpo),
      headers: { apikey: s.chave, Authorization: `Bearer ${token || s.chave}`, ...(corpo !== undefined && { 'Content-Type': 'application/json' }), ...(prefer && { Prefer: prefer }) } });
  } catch { throw new Error('Sem conexão com o servidor.'); }
  const txt = await r.text(); let j = null; try { j = txt ? JSON.parse(txt) : null; } catch { /* resposta sem JSON */ }
  if (!r.ok) { const e = new Error(j?.msg || j?.error_description || j?.message || `O servidor respondeu ${r.status}.`); e.status = r.status; throw e; }
  return j;
}
const guardarSessao = (j) => LS.gravar('sync-sessao', { acesso: j.access_token, renova: j.refresh_token, expira: Date.now() + (j.expires_in || 3600) * 1000, email: j.user?.email || '', uid: j.user?.id });
async function token() {
  const s = sessao(); if (!s) throw new Error('Entre na sua conta.');
  if (s.expira - Date.now() > 60000) return s.acesso;
  try { const j = await chamar('/auth/v1/token?grant_type=refresh_token', { metodo: 'POST', corpo: { refresh_token: s.renova } }); guardarSessao(j); return j.access_token; }
  catch (e) { if (e.status === 400 || e.status === 401 || e.status === 403) { LS.gravar('sync-sessao', null); throw new Error('Sua sessão expirou. Entre de novo.'); } throw e; }
}

// ---------- Sincronização ----------
// Matérias: vale a versão alterada por último. Fotos de flashcard e arquivos enviados não sobem: ficam no aparelho onde foram criados.
const paraNuvem = (m) => ({ ...m, fontes: (m.fontes || []).filter((f) => !f.arquivo), cartoes: (m.cartoes || []).filter((c) => !c.img) });
const lotes = (l, n) => Array.from({ length: Math.ceil(l.length / n) }, (_, i) => l.slice(i * n, i * n + n));

function juntarEstado(remoto) {
  const a = LS.ler('estudo-dias', {}), b = remoto?.dias || {}, dias = {};
  for (const d of [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()) { const x = a[d], y = b[d]; dias[d] = !y || (x && x.q + x.c >= y.q + y.c) ? x : y; }
  const porQuando = new Map([...(remoto?.casos || []), ...LS.ler('estudo-casos', [])].map((c) => [c.quando, c]));
  const casos = [...porQuando.values()].sort((x, y) => x.quando - y.quando).slice(-200);
  // plano: se mudou neste aparelho desde a última sincronização, vale o daqui; senão, o do servidor
  const local = LS.ler('estudo-plano', null), mudouAqui = JSON.stringify(local) !== (localStorage.getItem('sync-plano-base') ?? 'null');
  const plano = mudouAqui || !remoto ? local : remoto.plano ?? null;
  return { dias, casos, plano };
}

async function rodar() {
  const t = await token(), uid = sessao().uid, DB = k.DB;
  const remotas = await chamar('/rest/v1/materias?select=id,atualizado,apagado', { token: t });
  const locais = await DB.listar(), apagadas = LS.ler('sync-apagadas', {});
  const R = new Map(remotas.map((r) => [r.id, r])), L = new Map(locais.map((m) => [m.id, m]));
  const subir = [], baixar = []; let mudou = false;
  for (const m of locais) {
    const r = R.get(m.id), quando = m.atualizado || m.criado || 1;
    if (!r || r.atualizado < quando) subir.push({ dono: uid, id: m.id, atualizado: quando, apagado: false, dados: paraNuvem(m) });
    else if (r.apagado) { await DB.apagar(m, true); mudou = true; }
    else if (r.atualizado > quando) baixar.push(m.id);
  }
  for (const r of remotas) if (!L.has(r.id) && !r.apagado) {
    if ((apagadas[r.id] || 0) > r.atualizado) subir.push({ dono: uid, id: r.id, atualizado: apagadas[r.id], apagado: true, dados: null });
    else baixar.push(r.id);
  }
  for (const l of lotes(subir, 10)) await chamar('/rest/v1/materias?on_conflict=dono,id', { metodo: 'POST', corpo: l, token: t, prefer: 'resolution=merge-duplicates,return=minimal' });
  LS.gravar('sync-apagadas', null);
  for (const l of lotes(baixar, 20)) {
    const linhas = await chamar(`/rest/v1/materias?select=id,atualizado,dados&id=in.(${l.map((id) => encodeURIComponent(`"${id.replace(/"/g, '')}"`)).join(',')})`, { token: t });
    for (const r of linhas) {
      const [m] = k.lerCopia({ materias: [r.dados] }), aqui = L.get(r.id); if (!m) continue;
      m.id = r.id; m.atualizado = r.atualizado; m.fontes = [...(r.dados.fontes || []).filter((f) => f && !f.arquivo), ...(aqui?.fontes || []).filter((f) => f.arquivo)];
      m.cartoes.push(...(aqui?.cartoes || []).filter((c) => c.img));
      await DB.salvar(m, true); mudou = true;
    }
  }
  const [linha] = await chamar('/rest/v1/estado?select=dados', { token: t });
  const junto = juntarEstado(linha?.dados), txt = JSON.stringify(junto);
  if (txt !== JSON.stringify(linha?.dados)) await chamar('/rest/v1/estado?on_conflict=dono', { metodo: 'POST', corpo: [{ dono: uid, atualizado: Date.now(), dados: junto }], token: t, prefer: 'resolution=merge-duplicates,return=minimal' });
  LS.gravar('estudo-dias', junto.dias); LS.gravar('estudo-casos', junto.casos); LS.gravar('estudo-plano', junto.plano);
  try { localStorage.setItem('sync-plano-base', JSON.stringify(junto.plano)); } catch { /* armazenamento bloqueado */ }
  LS.gravar('sync-ultima', Date.now());
  if (mudou) await k.recarregar();
  return { subiu: subir.length, baixou: baixar.length };
}
export function sincronizar() {
  if (!ligado()) return Promise.reject(new Error('Entre na sua conta.'));
  pendente = false;
  return (ocupado ??= rodar().then((r) => { erro = ''; return r; }, (e) => { erro = e.message; throw e; }).finally(() => { ocupado = null; }));
}
const quieto = () => { if (ligado() && navigator.onLine !== false) sincronizar().catch(() => {}).then(() => { if (['nuvem', 'config'].includes(k.tela.nome) && !k.root.querySelector('input:focus')) k.render(true); }); };

// ---------- Turma ----------
const paraTurma = (m) => ({ id: `c-${m.id}`, nome: m.nome, criado: Date.now(), fontes: [], resumo: m.resumo, historico: [], mnemonicos: m.mnemonicos || [],
  questoes: m.questoes.map(({ ultima, vezes, acertos, ...q }) => q), cartoes: m.cartoes.filter((c) => !c.img).map(({ srs, ...c }) => c) });
const novoCodigo = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[b % 31]).join('');
const convite = () => LS.ler('sync-convite', '');
const linkConvite = (codigo) => `${location.origin}${location.pathname}?turma=${encodeURIComponent(codigo)}`;
function entrarNaTurma(codigo, nome) {
  LS.gravar('sync-turma', { codigo, nome }); LS.gravar('sync-nome', nome); LS.gravar('sync-convite', null); k.ir('turma');
}
async function carregarTurma() {
  const t = k.tela, tu = turma(); if (!tu || !ligado()) return;
  try { t.lista = await chamar('/rest/v1/rpc/baralhos_da_turma', { metodo: 'POST', corpo: { codigo: tu.codigo }, token: await token() }) || []; t.falha = ''; }
  catch (e) { t.lista = []; t.falha = e.message; }
  if (k.tela === t) k.render(true);
}

// ---------- Telas ----------
const quandoFoi = (ms) => new Date(ms).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const recado = () => (k.tela.msg ? `<p class="es-ok" role="status">${k.esc(k.tela.msg)}</p>` : '');
const dizer = (texto) => { k.tela.msg = texto; k.render(true); };

// bloco da primeira tela do Estudar: um passo de cada vez (entrar, depois a turma)
function blocoInicio() {
  if (!servidor()) return '';
  const tu = turma();
  if (!sessao()) return `<button type="button" class="es-faixa" data-a="ir" data-v="nuvem"><span><strong>Entrar ou criar conta</strong>${convite() ? ` Você foi convidado para a turma ${k.esc(convite())}.` : ' Guarde seus estudos e troque baralhos com a turma.'}</span><b>Entrar</b></button>`;
  if (!tu && convite()) return `<button type="button" class="es-faixa" data-a="ir" data-v="turma"><span><strong>Convite para a turma ${k.esc(convite())}</strong> Toque para entrar.</span><b>Abrir</b></button>`;
  return erro ? `<p class="es-nuvem"><button type="button" class="es-link" data-a="ir" data-v="config">Sincronização com erro: ver</button></p>` : '';
}

// resumo da conta, no alto da tela Conta
function blocoConta() {
  if (!servidor()) return '';
  const ss = sessao(), ultima = LS.ler('sync-ultima', 0);
  if (!ss) return `<section class="es-bloco"><h2>Minha conta</h2>
    <p class="es-dica">Com uma conta, seus estudos ficam iguais no celular e no computador, e você troca baralhos com a turma. É grátis e só pede e-mail e senha.</p>
    <button type="button" class="btn" data-a="ir" data-v="nuvem">Entrar ou criar conta</button></section>`;
  return `<section class="es-bloco"><h2>Minha conta</h2>
    <p class="es-dica"><strong>${k.esc(ss.email)}</strong>. ${ultima ? `Última sincronização: ${quandoFoi(ultima)}.` : 'Ainda não sincronizou.'} Ela acontece sozinha; entre com esta mesma conta nos outros aparelhos.</p>
    ${erro ? `<p class="es-erro" role="alert">${k.esc(erro)}</p>` : ''}${recado()}
    <div class="qz-acoes"><button type="button" class="btn" data-a="sync-agora" ${ocupado ? 'disabled' : ''}>${ocupado ? 'Sincronizando…' : 'Sincronizar agora'}</button><button type="button" class="btn ghost" data-a="ir" data-v="turma">Minha turma</button><button type="button" class="btn ghost" data-a="sync-sair">Sair da conta</button></div></section>`;
}
function telaConta() {
  const e = k.esc, s = servidor(), ss = sessao();
  if (!s) return `${k.topo('Conta')}
    <section class="es-bloco"><h2>Ligar a um servidor</h2>
      <p class="es-dica">Este site ainda não tem um servidor de contas. Quem cuida do site cria um projeto no <a href="https://supabase.com/dashboard" target="_blank" rel="noopener">Supabase</a>, roda o <a href="sync.sql" target="_blank" rel="noopener">sync.sql</a> e cola aqui o endereço do projeto e a chave pública (nunca a secreta). <button type="button" class="es-link" data-a="sync-sql">Copiar o SQL</button></p>
      <form data-f="sync-servidor"><label class="es-campo"><span>Endereço do projeto</span><input name="url" placeholder="https://xxxx.supabase.co" required></label>
        <label class="es-campo"><span>Chave pública</span><input name="chave" autocomplete="off" spellcheck="false" required></label>
        <button class="btn">Salvar</button></form>${recado()}
    </section>`;
  if (!ss) return `${k.topo('Entrar')}
    <section class="es-bloco">
      ${convite() ? `<p class="es-convite">Você foi convidado para a turma <strong>${e(convite())}</strong>. Entre ou crie sua conta para ver os baralhos.</p>` : ''}
      <p class="es-dica">Com uma conta, seus estudos ficam iguais no celular e no computador, e você troca baralhos com a turma. É grátis e só pede e-mail e senha.</p>
      <form data-f="sync-entrar"><label class="es-campo"><span>E-mail</span><input name="email" type="email" autocomplete="username" required></label>
        <label class="es-campo"><span>Senha (6 ou mais caracteres)</span><input name="senha" type="password" autocomplete="current-password" minlength="6" required></label>
        <div class="qz-acoes"><button class="btn">Entrar</button><button type="button" class="btn ghost" data-a="sync-criar">Criar conta nova</button></div></form>${recado()}
      ${LS.ler('sync-servidor', null) ? '<p><button type="button" class="es-link" data-a="sync-trocar">Trocar de servidor</button></p>' : ''}
    </section>`;
  return k.TELAS.config();
}

function telaTurma() {
  const e = k.esc, t = k.tela, tu = turma();
  if (!ligado()) return `${k.topo('Turma')}<section class="es-bloco"><p class="es-dica">Para usar a turma, entre na sua conta primeiro.</p><button type="button" class="btn" data-a="ir" data-v="nuvem">Entrar ou criar conta</button></section>`;
  const nome = e(LS.ler('sync-nome', ''));
  if (!tu) return `${k.topo('Turma')}
    ${convite() ? `<section class="es-bloco"><h2>Entrar na turma ${e(convite())}</h2>
      <form data-f="turma"><input type="hidden" name="codigo" value="${e(convite())}"><label class="es-campo"><span>Seu nome (aparece nos baralhos que você publicar)</span><input name="nome" maxlength="80" value="${nome}" required></label>
        <div class="qz-acoes"><button class="btn">Entrar na turma</button><button type="button" class="btn ghost" data-a="convite-recusar">Agora não</button></div></form></section>`
    : `<section class="es-bloco"><h2>Tenho um código</h2>
      <p class="es-dica">Peça o código ou o link de convite a quem criou a turma.</p>
      <form data-f="turma"><label class="es-campo"><span>Código da turma</span><input name="codigo" minlength="6" maxlength="40" autocomplete="off" required></label>
        <label class="es-campo"><span>Seu nome</span><input name="nome" maxlength="80" value="${nome}" required></label>
        <button class="btn">Entrar na turma</button></form></section>
    <section class="es-bloco"><h2>Criar uma turma</h2>
      <p class="es-dica">O app gera o código e um link de convite para você mandar no grupo.</p>
      <form data-f="turma-criar"><label class="es-campo"><span>Seu nome</span><input name="nome" maxlength="80" value="${nome}" required></label>
        <button class="btn ghost">Criar turma</button></form></section>`}${recado()}`;
  if (t.lista === undefined && !t.carregando) { t.carregando = true; carregarTurma(); }
  const tenho = (b) => t.baixados?.has(b.id), minhas = k.materias.filter((m) => !m.id.startsWith('c-'));
  return `${k.topo('Turma')}
    <section class="es-bloco es-turma-topo"><p class="es-dica">Código da turma</p><p class="es-codigo">${e(tu.codigo)}</p>
      <div class="qz-acoes"><button type="button" class="btn" data-a="turma-convidar">Convidar colegas</button><button type="button" class="btn ghost" data-a="turma-recarregar">Atualizar</button></div>${recado()}
    </section>
    <section class="es-bloco"><h2>Baralhos da turma</h2>
      ${t.falha ? `<p class="es-erro" role="alert">${e(t.falha)}</p>` : ''}
      ${t.lista === undefined ? '<p class="es-dica">Carregando…</p>' : t.lista.length ? `<ul class="es-turma">${t.lista.map((b) => `<li><div><strong>${e(b.nome)}</strong><small>${e(b.autor || 'Sem nome')}${b.meu ? ' (você)' : ''}, ${k.pl(b.n_q, 'questão', 'questões')}, ${k.pl(b.n_c, 'cartão', 'cartões')}</small></div>
        <span>${tenho(b) ? '<em>Baixado</em>' : `<button type="button" class="btn" data-a="turma-baixar" data-v="${e(b.id)}">Baixar</button>`}${b.meu ? `<button type="button" class="es-link" data-a="turma-apagar" data-v="${e(b.id)}">Apagar</button>` : ''}</span></li>`).join('')}</ul>` : '<p class="es-dica">Ninguém publicou ainda. Publique uma matéria sua aqui embaixo.</p>'}
    </section>
    <section class="es-bloco"><h2>Publicar uma matéria minha</h2>
      ${minhas.length ? `<p class="es-dica">Vai o resumo, as questões e os flashcards, sem o seu progresso.</p><ul class="es-turma">${minhas.map((m) => `<li><div><strong>${e(m.nome)}</strong><small>${k.pl(m.questoes.length, 'questão', 'questões')}, ${k.pl(m.cartoes.length, 'cartão', 'cartões')}</small></div>
        <span><button type="button" class="btn ghost" data-a="turma-publicar" data-v="${e(m.id)}">Publicar</button></span></li>`).join('')}</ul>` : '<p class="es-dica">Você ainda não criou nenhuma matéria. Crie uma na primeira tela do Estudar.</p>'}
    </section>
    <p><button type="button" class="es-link" data-a="turma-sair">Sair desta turma</button></p>`;
}

async function entrar(f, criar) {
  if (!f.reportValidity()) return;
  const corpo = { email: f.email.value.trim(), password: f.senha.value };
  try {
    let j = await chamar(criar ? `/auth/v1/signup?redirect_to=${encodeURIComponent(location.origin + location.pathname)}` : '/auth/v1/token?grant_type=password', { metodo: 'POST', corpo });
    if (!j?.access_token) return dizer('Conta criada. Abra o e-mail que chegou, toque no link de confirmação e depois toque em Entrar aqui.');
    guardarSessao(j); k.ir(convite() ? 'turma' : 'inicio'); k.app.avisar?.('Você entrou. Seus estudos agora sincronizam sozinhos.'); quieto();
  } catch (e) { dizer(/invalid login/i.test(e.message) ? 'E-mail ou senha incorretos. Se ainda não tem conta, toque em Criar conta nova.' : /already registered/i.test(e.message) ? 'Esse e-mail já tem conta. Toque em Entrar.' : /not confirmed/i.test(e.message) ? 'Falta confirmar o e-mail: abra a mensagem que chegou e toque no link.' : e.message); }
}

export function instalarSync(kit) {
  k = kit;
  const conv = new URLSearchParams(location.search).get('turma');
  if (conv) { const c = conv.trim().toUpperCase().slice(0, 40); if (c.length >= 6 && turma()?.codigo !== c) LS.gravar('sync-convite', c); try { const u = new URL(location.href); u.searchParams.delete('turma'); history.replaceState(null, '', u); } catch { /* sem histórico */ } }
  fetch('sync-config.json').then((r) => (r.ok ? r.json() : null)).then((j) => { if (j?.url && j?.chave) { padrao = { url: j.url.replace(/\/+$/, ''), chave: j.chave }; quieto(); if (['nuvem', 'turma', 'inicio'].includes(k.tela.nome)) k.render(true); } }).catch(() => {});
  k.TELAS.nuvem = telaConta; k.TELAS.turma = telaTurma; k.EXTRA.conta = blocoConta;
  const inicioAntes = k.EXTRA.inicio;
  k.EXTRA.inicio = () => `${blocoInicio()}${inicioAntes?.() || ''}`;
  Object.assign(k.ENVIOS, {
    'sync-servidor'(f) {
      const painel = f.url.value.match(/supabase\.com\/dashboard\/project\/([a-z0-9]+)/), url = painel ? `https://${painel[1]}.supabase.co` : f.url.value.trim().replace(/\/+$/, ''), chave = f.chave.value.trim();
      if (!/^https:\/\/[\w.-]+(:\d+)?$/.test(url)) return dizer('O endereço deve ser como https://xxxx.supabase.co, sem nada depois.');
      if (/service_role|^sb_secret_/.test(chave) || (() => { try { return JSON.parse(atob(chave.split('.')[1] || '')).role === 'service_role'; } catch { return false; } })()) return dizer('Essa é a chave secreta. Use a chave pública (anon ou publishable).');
      LS.gravar('sync-servidor', { url, chave }); k.ir('nuvem');
    },
    'sync-entrar'(f) { entrar(f, false); },
    turma(f) {
      const codigo = f.codigo.value.trim().toUpperCase(), nome = f.nome.value.trim();
      if (codigo.length < 6 || !nome) return dizer('O código tem pelo menos 6 caracteres, e falta o seu nome.');
      entrarNaTurma(codigo, nome);
    },
    'turma-criar'(f) { const nome = f.nome.value.trim(); if (nome) entrarNaTurma(novoCodigo(), nome); },
  });
  Object.assign(k.ACOES, {
    'sync-criar'() { entrar(k.root.querySelector('[data-f=sync-entrar]'), true); },
    'sync-trocar'() { LS.gravar('sync-servidor', null); k.ir('nuvem'); },
    async 'sync-sql'() { try { await navigator.clipboard.writeText(await (await fetch('sync.sql')).text()); dizer('SQL copiado. Cole no SQL Editor do Supabase.'); } catch { dizer('Não consegui copiar. Abra o arquivo sync.sql pelo link.'); } },
    async 'sync-agora'() {
      const p = sincronizar(); k.render(true);
      try { const r = await p; dizer(r.subiu + r.baixou ? `Pronto: ${k.pl(r.subiu, 'matéria enviada', 'matérias enviadas')}, ${k.pl(r.baixou, 'recebida', 'recebidas')}.` : 'Tudo certo: este aparelho e o servidor já estão iguais.'); } catch { dizer(''); }
    },
    async 'sync-sair'() {
      if (await k.dialogo('<p>Sair da conta neste aparelho? Seus estudos continuam aqui e no servidor.</p>', [['nao', 'Cancelar', 'ghost'], ['sim', 'Sair']]) !== 'sim') return;
      LS.gravar('sync-sessao', null); erro = ''; k.ir('inicio');
    },
    'convite-recusar'() { LS.gravar('sync-convite', null); k.ir('turma'); },
    async 'turma-sair'() {
      if (await k.dialogo('<p>Sair desta turma neste aparelho? O que você baixou e publicou continua.</p>', [['nao', 'Cancelar', 'ghost'], ['sim', 'Sair']]) !== 'sim') return;
      LS.gravar('sync-turma', null); k.ir('turma');
    },
    'turma-recarregar'() { k.ir('turma'); },
    async 'turma-convidar'() {
      const tu = turma(), texto = `Entre na nossa turma no Anatomia 3D: ${linkConvite(tu.codigo)}\nCódigo: ${tu.codigo}`;
      if (navigator.share) { try { await navigator.share({ text: texto }); return; } catch (e) { if (e.name === 'AbortError') return; } }
      try { await navigator.clipboard.writeText(texto); dizer('Convite copiado. Cole no grupo da turma.'); } catch { dizer(`Mande este link para a turma: ${linkConvite(tu.codigo)}`); }
    },
    async 'turma-baixar'(v) {
      const t = k.tela;
      try {
        const dados = await chamar('/rest/v1/rpc/baixar_baralho', { metodo: 'POST', corpo: { alvo: v, codigo: turma().codigo }, token: await token() });
        const [m] = dados ? k.lerCopia({ materias: [dados] }) : []; if (!m) return dizer('Esse baralho não está mais disponível.');
        (t.baixados ??= new Set()).add(v);
        if (k.materias.some((x) => x.id === m.id)) return dizer(`Você já tem "${m.nome}" nas suas matérias.`);
        await k.DB.salvar(m); await k.recarregar(); if (k.tela === t) dizer(`"${m.nome}" entrou nas suas matérias. Ela está na primeira tela do Estudar.`);
      } catch (e) { dizer(e.message); }
    },
    async 'turma-apagar'(v) {
      if (await k.dialogo('<p>Apagar este baralho da turma? Quem já baixou continua com ele.</p>', [['nao', 'Cancelar', 'ghost'], ['sim', 'Apagar']]) !== 'sim') return;
      try { await chamar(`/rest/v1/baralhos?id=eq.${encodeURIComponent(v)}`, { metodo: 'DELETE', token: await token() }); k.ir('turma'); } catch (e) { dizer(e.message); }
    },
    async 'turma-publicar'(v) {
      const m = (v && k.materias.find((x) => x.id === v)) || k.materiaAtual(), tu = turma(), naTurma = k.tela.nome === 'turma';
      if (!ligado() || !tu) { await k.aviso('Para publicar, entre na sua conta e numa turma. É rápido.'); return k.ir(ligado() ? 'turma' : 'nuvem'); }
      if (!m) return;
      const d = paraTurma(m);
      try {
        await chamar('/rest/v1/baralhos', { metodo: 'POST', token: await token(), prefer: 'return=minimal', corpo: { dono: sessao().uid, turma: tu.codigo, nome: m.nome.slice(0, 200), autor: tu.nome.slice(0, 80), n_q: d.questoes.length, n_c: d.cartoes.length, dados: d } });
        if (naTurma) k.ir('turma', { msg: `"${m.nome}" foi publicada na turma.` }); else k.aviso(`"${m.nome}" foi publicada na turma ${tu.codigo}, sem o seu progresso.`);
      } catch (e) { naTurma ? dizer(`Não consegui publicar: ${e.message}`) : k.aviso(`Não consegui publicar: ${e.message}`); }
    },
  });
  addEventListener('estudo-mudou', () => { pendente = true; clearTimeout(relogio); relogio = setTimeout(quieto, 15000); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && pendente) { clearTimeout(relogio); quieto(); } else if (!document.hidden && Date.now() - LS.ler('sync-ultima', 0) > 300000) quieto(); });
  setTimeout(quieto, 2500);
}
