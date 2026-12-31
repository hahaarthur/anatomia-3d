// Aulas: o conteúdo do atlas (descrições, fichas e correlações clínicas) organizado como cursos por região do corpo,
// módulos por sistema e aulas por grupo de estruturas. Tudo vem dos dados do próprio app; nada é baixado de fora.
import { FICHAS, CAMPOS, pronto } from './fichas.js';

let k, indice = null;
const LS = {
  ler(n, padrao) { try { return JSON.parse(localStorage.getItem(n)) ?? padrao; } catch { return padrao; } },
  gravar(n, v) { try { localStorage.setItem(n, JSON.stringify(v)); } catch { /* armazenamento bloqueado */ } },
};
const lidas = () => LS.ler('estudo-aulas-lidas', {});
const chave = (a, s, r) => `${a}|${s}|${r}`;
const cor = (s) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };

// curso (região do corpo) -> módulo (sistema) -> aula (grupo) -> estruturas
function montar() {
  if (indice) return indice;
  indice = new Map();
  for (const p of k.app.parts) {
    const a = k.app.areaDe(p); if (!a || !p.name) continue;
    const mods = indice.get(a) || indice.set(a, new Map()).get(a), aulas = mods.get(p.system) || mods.set(p.system, new Map()).get(p.system), r = k.app.regiaoDe(p);
    (aulas.get(r) || aulas.set(r, []).get(r)).push(p);
  }
  return indice;
}
const nomeArea = (a) => k.app.areas.find(([id]) => id === a)?.[1] || a;
const nomeSis = (s) => k.app.sistemas.find(([id]) => id === s)?.[1] || s;
const aulasDe = (a) => [...(montar().get(a) || new Map())].flatMap(([s, m]) => [...m.keys()].map((r) => chave(a, s, r)));
const progresso = (a) => { const l = lidas(), t = aulasDe(a); return { feitas: t.filter((x) => l[x]).length, total: t.length }; };

function inicio() {
  montar();
  return `<div class="es-grade">${k.app.areas.filter(([id]) => indice.has(id)).map(([id, nome]) => {
    const { feitas, total } = progresso(id);
    return `<button type="button" class="es-card es-card-trilha" style="--h:${cor(id + nome)}" data-a="curso" data-v="${k.esc(id)}"><i></i><strong>${k.esc(nome)}</strong><span>${k.pl(total, 'aula', 'aulas')}</span>
      <span class="es-card-barra" title="Aulas lidas"><u style="width:${total ? Math.round((feitas / total) * 100) : 0}%"></u></span><small>${feitas ? `${feitas} de ${total} lidas` : 'Começar'}</small></button>`;
  }).join('')}</div>`;
}
function telaAulas() { return `${k.topo('Aulas')}<p class="es-dica">Cursos por região do corpo, com o conteúdo do atlas 3D: descrição, ficha e correlação clínica de cada estrutura.</p>${inicio()}`; }

function telaCurso() {
  const a = k.tela.area, mods = montar().get(a); if (!mods) return telaAulas();
  const l = lidas(), { feitas, total } = progresso(a);
  return `${k.topo(nomeArea(a), 'aulas')}
    <p class="es-dica">${feitas} de ${total} aulas lidas.</p><div class="es-barra au-barra"><i style="width:${total ? (feitas / total) * 100 : 0}%"></i></div>
    ${[...mods].map(([s, aulas]) => `<section class="au-modulo"><h2>${k.esc(nomeSis(s))}</h2><ul class="au-lista">${[...aulas].map(([r, ps]) => `<li><button type="button" data-a="aula" data-v="${k.esc(`${s}|${r}`)}">
      <i class="au-ok${l[chave(a, s, r)] ? ' on' : ''}" aria-hidden="true"></i><span><strong>${k.esc(r)}</strong><small>${k.pl(ps.length, 'estrutura', 'estruturas')}${l[chave(a, s, r)] ? ' · lida' : ''}</small></span><b aria-hidden="true">›</b></button></li>`).join('')}</ul></section>`).join('')}`;
}

const estruturasDe = (t) => montar().get(t.area)?.get(t.sis)?.get(t.grupo) || [];
// texto corrido da aula: vai para o tutor como contexto e para o caderno como roteiro
function textoAula(t) {
  return estruturasDe(t).map((p) => { const f = FICHAS[p.id] || {};
    return [`## ${p.name}${p.latin ? ` (${p.latin})` : ''}`, p.desc, ...CAMPOS.filter(([c]) => f[c]).map(([c, rot]) => `${rot}: ${f[c]}`), f.s && `Sensibilidade: ${f.s}`, f.c && `Na clínica: ${f.c}`].filter(Boolean).join('\n'); }).join('\n\n');
}
function telaAula() {
  const t = k.tela, ps = estruturasDe(t); if (!ps.length) return telaCurso();
  const e = k.esc, lida = !!lidas()[chave(t.area, t.sis, t.grupo)];
  const irmas = [...montar().get(t.area).get(t.sis).keys()], i = irmas.indexOf(t.grupo), prox = irmas[i + 1];
  return `<header class="es-topo"><button type="button" class="btn ghost" data-a="curso" data-v="${e(t.area)}" aria-label="Voltar">‹</button><h1>${e(t.grupo)}</h1></header>
    <p class="es-dica">${e(nomeArea(t.area))} · ${e(nomeSis(t.sis))} · ${k.pl(ps.length, 'estrutura', 'estruturas')}</p>
    <div class="qz-acoes au-acoes"><button type="button" class="btn ghost" data-a="aula-tutor">Perguntar ao tutor</button><button type="button" class="btn ghost" data-a="aula-anotar">Anotar no caderno</button><button type="button" class="btn ghost" data-a="aula-treinar">Treinar questões</button></div>
    <article class="au-texto">${ps.map((p) => { const f = FICHAS[p.id] || {}, campos = CAMPOS.filter(([c]) => f[c]);
      return `<section><h2>${e(p.name)}</h2>${p.latin ? `<p class="au-latim">${e(p.latin)}</p>` : ''}${p.desc ? `<p>${e(p.desc)}</p>` : ''}
        ${campos.length ? `<dl>${campos.map(([c, rot]) => `<div><dt>${rot}</dt><dd>${e(f[c])}</dd></div>`).join('')}</dl>` : ''}
        ${f.s ? `<p><strong>Sensibilidade:</strong> ${e(f.s)}</p>` : ''}${f.c ? `<p class="au-clinica"><strong>Na clínica:</strong> ${e(f.c)}</p>` : ''}
        <button type="button" class="es-link" data-a="ver3d" data-v="${e(p.id)}">Ver no 3D</button></section>`; }).join('')}</article>
    <div class="qz-acoes au-fim"><button type="button" class="btn${lida ? ' ghost' : ''}" data-a="aula-lida">${lida ? 'Marcar como não lida' : 'Marcar como lida'}</button>${prox ? `<button type="button" class="btn ghost" data-a="aula" data-v="${e(`${t.sis}|${prox}`)}">Próxima: ${e(prox)}</button>` : ''}</div>`;
}

export function instalarAulas(kit) {
  k = kit;
  pronto.then(() => { if (k.materias && ['inicio', 'aula'].includes(k.tela.nome)) k.render(true); });
  Object.assign(k.TELAS, { aulas: telaAulas, curso: telaCurso, aula: telaAula });
  k.EXTRA.aulasInicio = inicio;
  Object.assign(k.ACOES, {
    curso(v) { k.ir('curso', { area: v }); },
    aula(v) { const [sis, ...g] = v.split('|'); k.ir('aula', { area: k.tela.area, sis, grupo: g.join('|') }); },
    'aula-lida'() { const t = k.tela, l = lidas(), c = chave(t.area, t.sis, t.grupo); if (l[c]) delete l[c]; else l[c] = Date.now(); LS.gravar('estudo-aulas-lidas', l); dispatchEvent(new Event('estudo-mudou')); k.render(true); },
    'aula-treinar'() { k.ir('atlas', { f: { area: k.tela.area, sis: k.tela.sis } }); },
    'aula-tutor'() { const t = k.tela; k.EXTRA.abrirTutor?.(`Aula "${t.grupo}" (${nomeArea(t.area)}, ${nomeSis(t.sis)}):\n\n${textoAula(t)}`.slice(0, 19000), `Tutor: ${t.grupo}`, t); },
    'aula-anotar'() { const t = k.tela; k.EXTRA.criarNota?.({ titulo: `${t.grupo} (${nomeArea(t.area)})`, corpo: `<h2>Estruturas</h2><ul class="todo">${estruturasDe(t).map((p) => `<li>${k.esc(p.name)}</li>`).join('')}</ul><h2>Minhas anotações</h2><p><br></p>` }); },
  });
}
