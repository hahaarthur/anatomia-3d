// Guarda os estudos no próprio aparelho (IndexedDB): matérias, questões, cartões e os arquivos enviados.
// Nada sai daqui, a não ser quando a pessoa pede para a IA gerar conteúdo.
const NOME = 'anatomia-estudo', VERSAO = 2;
let aberto = null;

function abrir() {
  return (aberto ??= new Promise((ok, erro) => {
    const r = indexedDB.open(NOME, VERSAO);
    r.onupgradeneeded = () => {
      const tem = r.result.objectStoreNames;
      if (!tem.contains('materias')) r.result.createObjectStore('materias', { keyPath: 'id' });
      if (!tem.contains('arquivos')) r.result.createObjectStore('arquivos', { keyPath: 'id' }); // separado: pesado, só é lido na hora de gerar
      if (!tem.contains('notas')) r.result.createObjectStore('notas', { keyPath: 'id' }); // páginas do caderno
    };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => { aberto = null; erro(r.error); };
    r.onblocked = () => { aberto = null; erro(new Error('Feche as outras abas do app e recarregue.')); };
  }));
}
async function tx(lojas, modo, fn) {
  const db = await abrir();
  return new Promise((ok, erro) => {
    const t = db.transaction(lojas, modo);
    const req = fn(...[].concat(lojas).map((l) => t.objectStore(l)));
    t.oncomplete = () => ok(req?.result);
    t.onerror = t.onabort = () => erro(t.error);
  });
}

export const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const listar = () => tx('materias', 'readonly', (m) => m.getAll());
// sinc: gravação feita pela sincronização (não muda a data de alteração nem pede outra sincronização)
const mudou = () => { try { dispatchEvent(new Event('estudo-mudou')); } catch { /* sem janela */ } };
export const salvar = (materia, sinc) => { if (!sinc) { materia.atualizado = Date.now(); mudou(); } return tx('materias', 'readwrite', (m) => m.put(materia)); };
export const lerArquivo = (id) => tx('arquivos', 'readonly', (a) => a.get(id));
export const salvarArquivo = (arq) => tx('arquivos', 'readwrite', (a) => a.put(arq));
export const apagar = (materia, sinc) => { if (!sinc) { try { const a = JSON.parse(localStorage.getItem('sync-apagadas')) || {}; a[materia.id] = Date.now(); localStorage.setItem('sync-apagadas', JSON.stringify(a)); } catch { /* armazenamento bloqueado */ } mudou(); } return apagarTudo(materia); };
const apagarTudo = (materia) => tx(['materias', 'arquivos'], 'readwrite', (m, a) => {
  m.delete(materia.id);
  for (const f of materia.fontes || []) if (f.arquivo) a.delete(f.arquivo);
  for (const id of new Set((materia.cartoes || []).map((c) => c.img).filter(Boolean))) a.delete(id);
});
// Caderno: páginas de anotação. A exclusão deixa a mesma marca das matérias, para a sincronização apagar nos outros aparelhos.
export const listarNotas = () => tx('notas', 'readonly', (n) => n.getAll());
export const salvarNota = (nota, sinc) => { if (!sinc) { nota.atualizado = Date.now(); mudou(); } return tx('notas', 'readwrite', (n) => n.put(nota)); };
export const apagarNota = (nota, sinc) => { if (!sinc) { try { const a = JSON.parse(localStorage.getItem('sync-apagadas')) || {}; a[nota.id] = Date.now(); localStorage.setItem('sync-apagadas', JSON.stringify(a)); } catch { /* armazenamento bloqueado */ } mudou(); } return tx('notas', 'readwrite', (n) => n.delete(nota.id)); };
// pede ao navegador para não limpar os dados sozinho quando faltar espaço
export const persistir = () => navigator.storage?.persist?.().catch(() => false);

// ---------- Repetição espaçada (SM-2 simplificado) ----------
const DIA = 86400000;
export const hoje = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
// nota: 0 errei, 1 difícil, 2 bom, 3 fácil. Devolve o novo estado do cartão.
export function agendar(srs, nota) {
  let { dias = 0, facil = 2.5, vezes = 0 } = srs || {};
  if (nota === 0) return { dias: 0, facil: Math.max(1.3, facil - 0.2), vezes: 0, vence: hoje() };
  if (nota === 1) { dias = vezes ? Math.max(1, Math.round(dias * 1.2)) : 1; facil = Math.max(1.3, facil - 0.15); }
  else if (nota === 2) dias = vezes === 0 ? 1 : vezes === 1 ? Math.max(3, dias + 1) : Math.max(dias + 1, Math.round(dias * facil));
  else { dias = vezes === 0 ? 4 : Math.max(dias + 2, Math.round(dias * facil * 1.3)); facil += 0.15; }
  dias = Math.min(dias, 365);
  const vence = new Date(hoje()); vence.setDate(vence.getDate() + dias); // por data: não erra em mudança de horário
  return { dias, facil, vezes: vezes + 1, vence: vence.getTime() };
}
export const venceu = (card) => !card.srs || card.srs.vence < hoje() + DIA;
