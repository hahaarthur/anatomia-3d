// Ferramenta de desenvolvimento: lê os números do desenho comparando cada algarismo com modelos
// desenhados em fontes parecidas; depois cada número 1..N vai para um rótulo só (o de maior semelhança).
const FONTS = ['Arial', 'Helvetica', 'Verdana', 'Tahoma', 'Century Gothic', 'Futura', 'Trebuchet MS', 'Segoe UI', 'Calibri', 'Franklin Gothic Medium'];
function norm(mask, w, h) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (mask[y * w + x]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1, s = 12 / bh, ox = (8 - bw * s) / 2, bits = new Array(96).fill(0);
  for (let gy = 0; gy < 12; gy++) for (let gx = 0; gx < 8; gx++) {
    const X = Math.floor(x0 + (gx + 0.5 - ox) / s), Y = Math.floor(y0 + (gy + 0.5) / s);
    if (X >= x0 && X <= x1 && Y >= y0 && Y <= y1 && mask[Y * w + X]) bits[gy * 8 + gx] = 1;
  }
  return { bits, ar: bw / bh };
}
let TPL = null;
export function templates() {
  if (TPL) return TPL;
  TPL = [];
  const c = new OffscreenCanvas(60, 60), x = c.getContext('2d', { willReadFrequently: true });
  for (const f of FONTS) for (const wgt of ['normal', 'bold']) for (let d = 0; d <= 9; d++) {
    x.fillStyle = '#fff'; x.fillRect(0, 0, 60, 60); x.fillStyle = '#000'; x.font = `${wgt} 40px "${f}"`; x.fillText(String(d), 10, 48);
    const im = x.getImageData(0, 0, 60, 60).data, m = new Uint8Array(3600);
    for (let i = 0; i < 3600; i++) m[i] = im[i * 4] < 128 ? 1 : 0;
    TPL.push({ d, ...norm(m, 60, 60) });
  }
  return TPL;
}
const dil = (b) => b.map((_, i) => { const x = i % 8, y = (i / 8) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < 8 && Y < 12 && b[Y * 8 + X]) return 1; } return 0; });
function sim(a, b) {
  const da = a.dil ?? (a.dil = dil(a.bits)), db = b.dil ?? (b.dil = dil(b.bits));
  let ab = 0, ba = 0, na = 0, nb = 0;
  for (let i = 0; i < 96; i++) { if (a.bits[i]) { na++; ab += db[i]; } if (b.bits[i]) { nb++; ba += da[i]; } }
  return (ab + ba) / (na + nb || 1) - 0.6 * Math.abs(a.ar - b.ar);
}
// semelhança de cada algarismo (0..9)
export function digitScores(g) {
  const s = new Array(10).fill(-9);
  for (const t of templates()) s[t.d] = Math.max(s[t.d], sim(g, t));
  return s;
}
// rótulos -> números 1..N
export function ler(labels, N) {
  const cand = [];
  labels.forEach((l, li) => {
    const ds = l.glyphs.map(digitScores);
    for (let n = 1; n <= N; n++) {
      const str = String(n); if (str.length !== ds.length) continue;
      const sc = [...str].reduce((s, ch, k) => s + ds[k][+ch], 0) / str.length;
      cand.push({ li, n, sc });
    }
  });
  cand.sort((a, b) => b.sc - a.sc);
  const usedL = new Set(), usedN = new Set(), res = [];
  for (const c of cand) {
    if (usedL.has(c.li) || usedN.has(c.n) || c.sc < 0.55) continue;
    usedL.add(c.li); usedN.add(c.n); res.push(c);
  }
  return res; // [{li, n, sc}]
}
