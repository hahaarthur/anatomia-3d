// Fichas de estudo das estruturas: origem, inserção, inervação, irrigação e ação dos músculos,
// e a correlação clínica (com um caso curto para o quiz) das estruturas mais cobradas.
// Os dados ficam em arquivos separados em models/ e são juntados aqui.
const ARQUIVOS = ['fichas-m1', 'fichas-m2', 'fichas-m3', 'fichas-m4', 'clinica-ossos', 'clinica-nervos', 'clinica-vasos', 'clinica-orgaos'];
export const FICHAS = {}; // id -> { o, i, n, v, a, nn, vv, c, q, s }
export const CAMPOS = [['o', 'Origem'], ['i', 'Inserção'], ['n', 'Inervação'], ['v', 'Irrigação'], ['a', 'Ação']];
const terr = {}; // id do nervo/artéria -> ids dos músculos que ele supre

export const pronto = Promise.all(ARQUIVOS.map((f) => fetch(`models/${f}.json`).then((r) => (r.ok ? r.json() : {})).catch(() => ({}))))
  .then((lista) => {
    for (const j of lista) for (const [id, v] of Object.entries(j)) if (v && typeof v === 'object') FICHAS[id] = { ...FICHAS[id], ...v };
    for (const [id, f] of Object.entries(FICHAS)) for (const k of ['nn', 'vv']) for (const x of Array.isArray(f[k]) ? f[k] : []) (terr[x] ??= []).push(id);
  });
export const territorio = (id) => terr[id] || [];
// campos da ficha que servem de pergunta (têm texto)
export const camposDe = (id) => CAMPOS.filter(([k]) => typeof FICHAS[id]?.[k] === 'string' && FICHAS[id][k].trim()).map(([k]) => k);
