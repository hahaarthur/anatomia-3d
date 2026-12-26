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
const quieto = () => { if (ligado() && navigator.onLine !== false) sincronizar().catch(() => {}).then(() => { if (k.tela.nome === 'nuvem') k.render(true); }); };

// ---------- Turma ----------
const paraTurma = (m) => ({ id: `c-${m.id}`, nome: m.nome, criado: Date.now(), fontes: [], resumo: m.resumo, historico: [], mnemonicos: m.mnemonicos || [],
  questoes: m.questoes.map(({ ultima, vezes, acertos, ...q }) => q), cartoes: m.cartoes.filter((c) => !c.img).map(({ srs, ...c }) => c) });
const novoCodigo = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[b % 31]).join('');
async function carregarTurma() {
  const t = k.tela, tu = turma(); if (!tu || !ligado()) return;
  try { t.lista = await chamar('/rest/v1/rpc/baralhos_da_turma', { metodo: 'POST', corpo: { codigo: tu.codigo }, token: await token() }) || []; t.falha = ''; }
  catch (e) { t.lista = []; t.falha = e.message; }
  if (k.tela === t) k.render(true);
}

// ---------- Tela ----------
const quandoFoi = (ms) => new Date(ms).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
function telaNuvem() {
  const e = k.esc, t = k.tela, s = servidor(), ss = sessao(), tu = turma();
  const msg = t.msg ? `<p class="es-ok" role="status">${e(t.msg)}</p>` : '';
  if (!s) return `${k.topo('Sincronizar e turma')}
    <section class="es-bloco"><h2>Ligar a um servidor</h2>
      <p class="es-dica">A sincronização usa um projeto gratuito do Supabase criado por você. Seus estudos passam a ficar também lá, protegidos pela sua conta. Sem isso, tudo continua só neste aparelho.</p>
      <ol class="es-passos"><li>Crie uma conta e um projeto em <a href="https://supabase.com/dashboard" target="_blank" rel="noopener">supabase.com</a>.</li>
        <li>No projeto, abra o SQL Editor, cole o conteúdo de <a href="sync.sql" target="_blank" rel="noopener">sync.sql</a> e rode. <button type="button" class="es-link" data-a="sync-sql">Copiar o SQL</button></li>
        <li>Em Project Settings, API, copie a Project URL e a chave pública (anon ou publishable) e cole abaixo. Nunca use a chave service_role ou secret.</li></ol>
      <form data-f="sync-servidor"><label class="es-campo"><span>Project URL</span><input name="url" placeholder="https://xxxx.supabase.co" required></label>
        <label class="es-campo"><span>Chave pública</span><input name="chave" autocomplete="off" spellcheck="false" required></label>
        <button class="btn">Salvar</button></form>${msg}
    </section>`;
  if (!ss) return `${k.topo('Sincronizar e turma')}
    <section class="es-bloco"><h2>Entrar</h2>
      <p class="es-dica">Crie uma conta com e-mail e senha e use a mesma em todos os seus aparelhos. Seus estudos passam a ficar guardados também no servidor do app. A senha não fica guardada no aparelho.</p>
      <form data-f="sync-entrar"><label class="es-campo"><span>E-mail</span><input name="email" type="email" autocomplete="username" required></label>
        <label class="es-campo"><span>Senha</span><input name="senha" type="password" autocomplete="current-password" minlength="6" required></label>
        <div class="qz-acoes"><button class="btn">Entrar</button><button type="button" class="btn ghost" data-a="sync-criar">Criar conta</button></div></form>${msg}
      ${LS.ler('sync-servidor', null) ? '<p><button type="button" class="es-link" data-a="sync-trocar">Trocar de servidor</button></p>' : ''}
    </section>`;
  if (tu && t.lista === undefined && !t.carregando) { t.carregando = true; carregarTurma(); }
  const ultima = LS.ler('sync-ultima', 0);
  return `${k.topo('Sincronizar e turma')}
    <section class="es-bloco"><h2>Meus aparelhos</h2>
      <p class="es-dica">Conta: <strong>${e(ss.email)}</strong>. ${ultima ? `Última sincronização: ${quandoFoi(ultima)}.` : 'Ainda não sincronizou.'} Acontece sozinha ao abrir o app e depois de estudar. Fotos de flashcards e arquivos enviados ficam só no aparelho onde foram criados.</p>
      ${erro ? `<p class="es-erro" role="alert">${e(erro)}</p>` : ''}${msg}
      <div class="qz-acoes"><button type="button" class="btn" data-a="sync-agora" ${ocupado ? 'disabled' : ''}>${ocupado ? 'Sincronizando…' : 'Sincronizar agora'}</button><button type="button" class="btn ghost" data-a="sync-sair">Sair da conta</button></div>
    </section>
    <section class="es-bloco"><h2>Turma</h2>
      ${tu ? `<p class="es-dica">Código da turma: <strong class="es-codigo">${e(tu.codigo)}</strong> <button type="button" class="es-link" data-a="turma-copiar">Copiar</button>. Quem tiver o código e uma conta no app vê os baralhos. Para publicar, abra uma matéria, aba Mais.</p>
        ${t.falha ? `<p class="es-erro" role="alert">${e(t.falha)}</p>` : ''}
        ${t.lista === undefined ? '<p class="es-dica">Carregando…</p>' : t.lista.length ? `<ul class="es-turma">${t.lista.map((b) => `<li><div><strong>${e(b.nome)}</strong><small>${e(b.autor || 'Sem nome')}, ${k.pl(b.n_q, 'questão', 'questões')}, ${k.pl(b.n_c, 'cartão', 'cartões')}</small></div>
          <span><button type="button" class="btn ghost" data-a="turma-baixar" data-v="${e(b.id)}">Baixar</button>${b.meu ? `<button type="button" class="es-link" data-a="turma-apagar" data-v="${e(b.id)}">Apagar</button>` : ''}</span></li>`).join('')}</ul>` : '<p class="es-dica">Nenhum baralho publicado ainda.</p>'}
        <div class="qz-acoes"><button type="button" class="btn ghost" data-a="turma-recarregar">Atualizar lista</button><button type="button" class="btn ghost" data-a="turma-sair">Sair da turma</button></div>`
      : `<p class="es-dica">Entre com o código que a turma combinou, ou crie um código novo e mande para os colegas.</p>
        <form data-f="turma"><label class="es-campo"><span>Código da turma</span><input name="codigo" minlength="6" maxlength="40" autocomplete="off" required></label>
          <label class="es-campo"><span>Seu nome (aparece nos baralhos que você publicar)</span><input name="nome" maxlength="80" required></label>
          <div class="qz-acoes"><button class="btn">Entrar na turma</button><button type="button" class="btn ghost" data-a="turma-nova">Gerar código novo</button></div></form>`}
    </section>`;
}
const dizer = (texto) => { k.tela.msg = texto; k.render(true); };
async function entrar(f, criar) {
  const corpo = { email: f.email.value.trim(), password: f.senha.value };
  if (!f.reportValidity()) return;
  try {
    const j = await chamar(criar ? `/auth/v1/signup?redirect_to=${encodeURIComponent(location.origin + location.pathname)}` : '/auth/v1/token?grant_type=password', { metodo: 'POST', corpo });
    if (!j?.access_token) return dizer('Conta criada. Confirme pelo link que chegou no seu e-mail e depois toque em Entrar.');
    guardarSessao(j); k.ir('nuvem'); quieto();
  } catch (e) { dizer(/invalid login/i.test(e.message) ? 'E-mail ou senha incorretos.' : /already registered/i.test(e.message) ? 'Esse e-mail já tem conta. Toque em Entrar.' : e.message); }
}

export function instalarSync(kit) {
  k = kit;
  fetch('sync-config.json').then((r) => (r.ok ? r.json() : null)).then((j) => { if (j?.url && j?.chave) { padrao = { url: j.url.replace(/\/+$/, ''), chave: j.chave }; quieto(); if (k.tela.nome === 'nuvem') k.render(true); } }).catch(() => {});
  k.TELAS.nuvem = telaNuvem;
  const inicioAntes = k.EXTRA.inicio;
  k.EXTRA.inicio = () => `${inicioAntes?.() || ''}${ligado() ? `<p class="es-nuvem"><button type="button" class="es-link" data-a="ir" data-v="nuvem">${erro ? 'Sincronização com erro' : 'Sincronizado entre aparelhos'}</button></p>` : ''}`;
  Object.assign(k.ENVIOS, {
    'sync-servidor'(f) {
      const painel = f.url.value.match(/supabase\.com\/dashboard\/project\/([a-z0-9]+)/), url = painel ? `https://${painel[1]}.supabase.co` : f.url.value.trim().replace(/\/+$/, ''), chave = f.chave.value.trim();
      if (!/^https:\/\/[\w.-]+(:\d+)?$/.test(url)) return dizer('A Project URL deve ser como https://xxxx.supabase.co, sem nada depois.');
      if (/service_role|^sb_secret_/.test(chave) || (() => { try { return JSON.parse(atob(chave.split('.')[1] || '')).role === 'service_role'; } catch { return false; } })()) return dizer('Essa é a chave secreta. Use a chave pública (anon ou publishable).');
      LS.gravar('sync-servidor', { url, chave }); k.ir('nuvem');
    },
    'sync-entrar'(f) { entrar(f, false); },
    turma(f) {
      const codigo = f.codigo.value.trim().toUpperCase(), nome = f.nome.value.trim();
      if (codigo.length < 6 || !nome) return dizer('O código precisa de pelo menos 6 caracteres, e falta o seu nome.');
      LS.gravar('sync-turma', { codigo, nome }); k.ir('nuvem');
    },
  });
  Object.assign(k.ACOES, {
    'sync-criar'() { entrar(k.root.querySelector('[data-f=sync-entrar]'), true); },
    'sync-trocar'() { LS.gravar('sync-servidor', null); k.ir('nuvem'); },
    async 'sync-sql'() { try { await navigator.clipboard.writeText(await (await fetch('sync.sql')).text()); dizer('SQL copiado. Cole no SQL Editor do Supabase.'); } catch { dizer('Não consegui copiar. Abra o arquivo sync.sql pelo link.'); } },
    async 'sync-agora'() {
      const p = sincronizar(); k.render(true);
      try { const r = await p; dizer(r.subiu + r.baixou ? `Pronto: ${k.pl(r.subiu, 'matéria enviada', 'matérias enviadas')}, ${k.pl(r.baixou, 'recebida', 'recebidas')}.` : 'Tudo já estava igual.'); } catch { dizer(''); }
    },
    async 'sync-sair'() {
      if (await k.dialogo('<p>Sair da conta neste aparelho? Seus estudos continuam aqui e no servidor.</p>', [['nao', 'Cancelar', 'ghost'], ['sim', 'Sair']]) !== 'sim') return;
      LS.gravar('sync-sessao', null); erro = ''; k.ir('nuvem');
    },
    'turma-nova'() { const c = k.root.querySelector('[data-f=turma] [name=codigo]'); if (c) c.value = novoCodigo(); },
    'turma-sair'() { LS.gravar('sync-turma', null); k.ir('nuvem'); },
    'turma-recarregar'() { k.ir('nuvem'); },
    async 'turma-copiar'() { try { await navigator.clipboard.writeText(turma().codigo); dizer('Código copiado.'); } catch { dizer('Não consegui copiar o código.'); } },
    async 'turma-baixar'(v) {
      try {
        const dados = await chamar('/rest/v1/rpc/baixar_baralho', { metodo: 'POST', corpo: { alvo: v, codigo: turma().codigo }, token: await token() });
        const [m] = dados ? k.lerCopia({ materias: [dados] }) : []; if (!m) return dizer('Esse baralho não está mais disponível.');
        if (k.materias.some((x) => x.id === m.id)) return dizer(`Você já tem "${m.nome}" neste aparelho.`);
        await k.DB.salvar(m); await k.recarregar(); dizer(`"${m.nome}" entrou nas suas matérias.`);
      } catch (e) { dizer(e.message); }
    },
    async 'turma-apagar'(v) {
      if (await k.dialogo('<p>Apagar este baralho da turma? Quem já baixou continua com ele.</p>', [['nao', 'Cancelar', 'ghost'], ['sim', 'Apagar']]) !== 'sim') return;
      try { await chamar(`/rest/v1/baralhos?id=eq.${encodeURIComponent(v)}`, { metodo: 'DELETE', token: await token() }); k.ir('nuvem'); } catch (e) { dizer(e.message); }
    },
    async 'turma-publicar'() {
      const m = k.materiaAtual(), tu = turma();
      if (!ligado() || !tu) { await k.aviso('Para publicar na turma, entre na sua conta e numa turma em Configurar, Sincronizar e turma.'); return k.ir('nuvem'); }
      const d = paraTurma(m);
      try {
        await chamar('/rest/v1/baralhos', { metodo: 'POST', token: await token(), prefer: 'return=minimal', corpo: { dono: sessao().uid, turma: tu.codigo, nome: m.nome.slice(0, 200), autor: tu.nome.slice(0, 80), n_q: d.questoes.length, n_c: d.cartoes.length, dados: d } });
        k.aviso(`"${m.nome}" foi publicada na turma ${tu.codigo}, sem o seu progresso.`);
      } catch (e) { k.aviso(`Não consegui publicar: ${e.message}`); }
    },
  });
  addEventListener('estudo-mudou', () => { pendente = true; clearTimeout(relogio); relogio = setTimeout(quieto, 15000); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && pendente) { clearTimeout(relogio); quieto(); } else if (!document.hidden && Date.now() - LS.ler('sync-ultima', 0) > 300000) quieto(); });
  setTimeout(quieto, 2500);
}
