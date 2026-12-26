// Lê o que a pessoa envia: PDF, foto, Word, PowerPoint e texto. Tudo acontece no aparelho.
const MAX_LADO = 2000; // px: letra continua legível e a foto do celular não pesa 5 MB

// abre um .docx/.pptx (que são zip) e devolve { caminho: texto } dos arquivos que passam no filtro
async function abrirZip(buf, filtro) {
  const v = new DataView(buf), dec = new TextDecoder(), out = {};
  let fim = buf.byteLength - 22;
  while (fim >= 0 && v.getUint32(fim, true) !== 0x06054b50) fim--;
  if (fim < 0) throw new Error('arquivo inválido');
  let p = v.getUint32(fim + 16, true);
  for (let n = v.getUint16(fim + 10, true); n > 0; n--) {
    const metodo = v.getUint16(p + 10, true), tam = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true);
    const pos = v.getUint32(p + 42, true), nome = dec.decode(new Uint8Array(buf, p + 46, nl));
    if (filtro.test(nome)) {
      const ini = pos + 30 + v.getUint16(pos + 26, true) + v.getUint16(pos + 28, true);
      const bruto = new Blob([new Uint8Array(buf, ini, tam)]);
      out[nome] = await (metodo === 0 ? bruto.text() : new Response(bruto.stream().pipeThrough(new DecompressionStream('deflate-raw'))).text());
    }
    p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return out;
}
// junta os textos de cada parágrafo (<a:p>/<w:p>) em uma linha
function paragrafos(xml) {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  return [...doc.getElementsByTagNameNS('*', 'p')]
    .map((p) => [...p.getElementsByTagNameNS('*', 't')].map((t) => t.textContent).join('').trim()).filter(Boolean).join('\n');
}
async function deOffice(buf, ext) {
  if (ext === 'docx') return paragrafos(Object.values(await abrirZip(buf, /^word\/document\.xml$/))[0] || '');
  const slides = await abrirZip(buf, /^ppt\/slides\/slide\d+\.xml$/), num = (s) => +s.match(/(\d+)\.xml$/)[1];
  return Object.keys(slides).sort((a, b) => num(a) - num(b)).map((k) => [num(k), paragrafos(slides[k])])
    .filter(([, t]) => t).map(([n, t]) => `[Slide ${n}]\n${t}`).join('\n\n');
}
async function reduzirFoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const k = Math.min(1, MAX_LADO / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
    const b = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.85));
    return b.arrayBuffer();
  } finally { URL.revokeObjectURL(url); }
}

export const ACEITA = '.pdf,.docx,.pptx,.txt,.md,image/*';
// devolve { nome, mime, dados } (PDF e foto) ou { nome, texto }
export async function lerFonte(file) {
  const nome = file.name || 'arquivo', ext = nome.toLowerCase().split('.').pop();
  try {
    if (ext === 'pdf' || file.type === 'application/pdf') return { nome, mime: 'application/pdf', dados: await file.arrayBuffer() };
    if (file.type.startsWith('image/')) return { nome, mime: 'image/jpeg', dados: await reduzirFoto(file) };
    let texto = null;
    if (ext === 'docx' || ext === 'pptx') texto = await deOffice(await file.arrayBuffer(), ext);
    else if (ext === 'txt' || ext === 'md' || file.type.startsWith('text/')) texto = await file.text();
    if (texto === null) throw new Error(`${nome}: formato não aceito. Use PDF, Word (.docx), PowerPoint (.pptx), foto ou texto.`);
    if (!texto.trim()) throw new Error(`${nome}: não achei texto dentro. Se for só imagem, salve como PDF e envie de novo.`);
    return { nome, texto };
  } catch (e) {
    throw e.message?.startsWith(nome) ? e : new Error(`${nome}: não consegui abrir este arquivo.`);
  }
}
