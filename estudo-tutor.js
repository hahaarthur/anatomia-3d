// Tutor do app: roda inteiro no aparelho, sem serviço pago. Não é uma IA que escreve texto novo:
// ele entende a pergunta (qual estrutura e o que se quer saber dela) e responde com o conteúdo do próprio app,
// isto é, as fichas do atlas, as correlações clínicas e as matérias da pessoa.
import { FICHAS, CAMPOS, territorio, pronto } from './fichas.js';

let k, indice = null;
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ');
const raiz = (p) => (p.length > 4 ? p.replace(/(oes|aes|ais|eis|is|es|s)$/, '') : p);
const VAZIAS = new Set(['a', 'o', 'e', 'de', 'do', 'da', 'dos', 'das', 'em', 'no', 'na', 'nos', 'nas', 'um', 'uma', 'que', 'qual', 'quais', 'quem', 'como', 'onde', 'para', 'por', 'pelo', 'pela', 'me', 'se', 'ao', 'aos', 'os', 'as', 'eh', 'sao', 'ser', 'sobre', 'fala', 'explica', 'explique', 'diga', 'esse', 'essa', 'isso', 'dele', 'dela', 'tem', 'com']);
const fichas = (s) => norm(s).split(/\s+/).filter((p) => p && !VAZIAS.has(p)).map(raiz);
const GENERICAS = new Set(['musculo', 'nervo', 'arteria', 'veia', 'osso', 'ligamento', 'direito', 'esquerdo', 'direita', 'esquerda', 'ramo', 'parte'].map(raiz));

function montar() {
  if (indice) return indice;
  const visto = new Map();
  for (const p of k.app.parts) {
    if (!p.name) continue;
    const chave = norm(p.name).replace(/\b(direit[oa]|esquerd[oa])\b/g, '').replace(/\s+/g, ' ').trim();
    const f = FICHAS[p.id] || {}, peso = Object.keys(f).length + (p.desc ? 1 : 0);
    const antes = visto.get(chave);
    if (!antes || peso > antes.peso) visto.set(chave, { p, peso, t: fichas(chave), fortes: fichas(chave).filter((x) => !GENERICAS.has(x)) });
  }
  return (indice = [...visto.values()].filter((x) => x.fortes.length));
}

// as estruturas de que a pergunta fala: as que têm mais palavras do nome presentes na pergunta (até 3 empatadas, como as cabeças de um músculo)
function acharEstruturas(texto, pedidos = []) {
  const tem = (p, c) => !!(FICHAS[p.id]?.[c] || ((c === 'n' || c === 'v') && territorio(p.id).length) || (c === 'onde' && p.desc));
  const q = new Set(fichas(texto)); let achadas = [];
  for (const x of montar()) {
    const n = x.fortes.filter((w) => q.has(w)).length; if (!n || n / x.fortes.length < 0.5) continue;
    const pontos = n * 100 + (n / x.fortes.length) * 10 + x.t.filter((w) => GENERICAS.has(w) && q.has(w)).length + (pedidos.some((c) => tem(x.p, c)) ? 5 : 0);
    achadas.push({ p: x.p, pontos, peso: x.peso });
  }
  achadas.sort((a, b) => b.pontos - a.pontos || b.peso - a.peso);
  return achadas.filter((a) => a.pontos === achadas[0].pontos).slice(0, 3).map((a) => a.p);
}

const PEDIDOS = [
  ['o', /\b(origem|origina|nasce|comeca)/], ['i', /\b(insercao|insere|termina|se fixa|prende)/],
  ['n', /\b(inerva|inervacao|inervad|nervo que)/], ['v', /\b(irriga|irrigacao|irrigad|vasculariza|suprimento|sangue)/],
  ['a', /\b(acao|funcao|funcoes|faz|serve|movimento|atua)/], ['c', /\b(clinic|lesao|lesa|lesad|fratura|sindrome|paralisia|doenca|sinal|importancia|compress)/],
  ['onde', /\b(onde|localiza|fica|situa)/],
];
// nomes de grupo que não são uma peça só no atlas
const GRUPOS = Object.fromEntries(Object.entries({
  quadriceps: ['reto femoral', 'vasto lateral', 'vasto medial', 'vasto intermédio'], isquiotibiais: ['bíceps femoral', 'semitendíneo', 'semimembranáceo'],
  manguito: ['supraespinal', 'infraespinal', 'redondo menor', 'subescapular'], 'pata de ganso': ['sartório', 'grácil', 'semitendíneo'], adutores: ['adutor longo', 'adutor curto', 'adutor magno'],
}).map(([g, v]) => [fichas(g).join(' '), v]));
// quando o nome não bate: procura nas descrições do atlas
function nasDescricoes(palavras) {
  if (!palavras.length) return [];
  return montar().filter((x) => x.p.desc && palavras.every((w) => (x.d ??= new Set(fichas(x.p.desc))).has(w))).sort((a, b) => b.peso - a.peso).slice(0, 3).map((x) => x.p);
}
const lista = (ids) => { const nomes = [...new Set(ids.map((id) => k.app.parts.find((p) => p.id === id)?.name).filter(Boolean).map((n) => n.replace(/\s+(direit[oa]|esquerd[oa])$/i, '')))]; return nomes.slice(0, 30).map((n) => `- ${n}`).join('\n') + (nomes.length > 30 ? `\n- e mais ${nomes.length - 30}` : ''); };

function sobre(p, pedidos) {
  const f = FICHAS[p.id] || {}, nome = `**${p.name.replace(/\s+(direit[oa]|esquerd[oa])$/i, '')}**${p.latin ? ` (*${p.latin}*)` : ''}`, terr = territorio(p.id);
  const partes = [];
  for (const c of pedidos) {
    const rot = CAMPOS.find(([x]) => x === c)?.[1];
    if ((c === 'n' || c === 'v') && terr.length && !f[c]) partes.push(`${c === 'n' ? 'Inerva' : 'Irriga'} estes músculos:\n${lista(terr)}`);
    else if (rot && f[c]) partes.push(`**${rot}:** ${f[c]}`);
    else if (c === 'c' && f.c) partes.push(`**Na clínica:** ${f.c}`);
    else if (c === 'onde' && p.desc) partes.push(p.desc);
  }
  if (partes.length) return `${nome}\n\n${partes.join('\n\n')}`;
  // sem pedido claro, ou o app não tem aquele dado: mostra tudo o que há
  const tudo = [p.desc, ...CAMPOS.filter(([c]) => f[c]).map(([c, rot]) => `**${rot}:** ${f[c]}`), f.s && `**Sensibilidade:** ${f.s}`, terr.length && `Supre ${terr.length} músculos do atlas. Pergunte "o que ele inerva?" ou "o que ela irriga?" para ver a lista.`, f.c && `**Na clínica:** ${f.c}`].filter(Boolean);
  if (!tudo.length) return `${nome}\n\nO app ainda não tem ficha desta estrutura. Você pode vê-la no 3D pela busca.`;
  return `${nome}${pedidos.length ? '\n\nO app não tem esse dado específico; segue o que há sobre a estrutura.' : ''}\n\n${tudo.join('\n\n')}`;
}

// nas matérias da pessoa: flashcards e questões que mais batem com a pergunta
function nasMaterias(texto) {
  const q = fichas(texto).filter((w) => !GENERICAS.has(w) && w.length > 2); if (!q.length) return '';
  const achados = [];
  for (const m of k.materias || []) {
    for (const c of m.cartoes || []) { const t = new Set(fichas(`${c.frente} ${c.verso}`)), n = q.filter((w) => t.has(w)).length; if (n) achados.push([n / q.length, `**${c.frente}**\n${c.verso}`, m.nome]); }
    for (const x of m.questoes || []) { const t = new Set(fichas(`${x.enunciado} ${x.certa}`)), n = q.filter((w) => t.has(w)).length; if (n) achados.push([n / q.length, `**${x.enunciado}**\n${x.certa}${x.explicacao ? `\n${x.explicacao}` : ''}`, m.nome]); }
  }
  const bons = achados.filter(([n]) => n >= 0.6).sort((a, b) => b[0] - a[0]).slice(0, 3);
  return bons.length ? `Achei isto nas suas matérias:\n\n${bons.map(([, t, m]) => `${t}\n*(${m})*`).join('\n\n')}` : '';
}

export async function responder(texto, tela) {
  await pronto;
  const n = norm(texto), pedidos = PEDIDOS.filter(([, re]) => re.test(n)).map(([c]) => c);
  const resto = fichas(texto).filter((w) => !GENERICAS.has(w) && !PEDIDOS.some(([, re]) => re.test(w)));
  const grupo = Object.keys(GRUPOS).find((g) => g.split(' ').every((w) => resto.includes(w)));
  let ps = grupo ? GRUPOS[grupo].map((nome) => acharEstruturas(nome, pedidos)[0]).filter(Boolean) : acharEstruturas(texto, pedidos);
  if (!ps.length && !resto.length && tela?.ultimas) ps = tela.ultimas;
  if (!ps.length) ps = nasDescricoes(resto);
  if (ps.length) { if (tela) tela.ultimas = ps; return ps.map((p) => sobre(p, pedidos)).join('\n\n'); }
  return nasMaterias(texto) || 'Não achei isso no conteúdo do app. Escreva o nome da estrutura, por exemplo "inervação do bíceps braquial", "o que o nervo radial inerva?" ou "lesão do nervo ulnar". Eu respondo com as fichas do atlas e com as suas matérias.';
}

export function instalarTutor(kit) {
  k = kit;
  const abrir = (contexto = '', titulo = 'Tutor', volta = null) => k.abrirTela({ nome: 'chat', tipo: 'tutor', titulo, volta, mensagens: [], falas: [{ quem: 'ia', texto: 'Oi! Pergunte sobre uma estrutura: origem, inserção, inervação, irrigação, ação ou a clínica. Respondo com o conteúdo do app, sem internet.' }] });
  Object.assign(k.EXTRA, {
    tutor: ({ texto }) => responder(texto, k.tela), abrirTutor: abrir, tutorLigado: () => true, contaLigada: () => false,
    praticar: (cartao) => cartao('', 'Tutor', 'Pergunte sobre qualquer estrutura', 'tutor'),
  });
  k.ACOES.tutor = () => abrir();
}
