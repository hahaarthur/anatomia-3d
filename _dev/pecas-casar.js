// Ferramenta de desenvolvimento: acha a transformação desenho numerado (Bassett) -> foto
// casando os traços do desenho com as bordas da foto (distância de chanfro).
const load = (u) => new Promise((ok, er) => { const i = new Image(); i.onload = () => ok(i); i.onerror = er; i.src = u; });
function gray(img, w, h) {
  const c = new OffscreenCanvas(w, h), x = c.getContext('2d'); x.drawImage(img, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data, g = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) g[i] = 0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2];
  return g;
}
function blur(g, w, h) { const o = new Float32Array(g.length); for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { let s = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) s += g[(y + j) * w + x + i]; o[y * w + x] = s / 9; } return o; }
function edgesDT(img, w, h, frac) {
  const g = blur(gray(img, w, h), w, h), m = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, gx = g[i + 1] - g[i - 1], gy = g[i + w] - g[i - w]; m[i] = Math.hypot(gx, gy);
  }
  const sorted = Float32Array.from(m).sort(), th = sorted[Math.floor(sorted.length * (1 - frac))];
  const dt = new Float32Array(w * h).fill(1e9);
  for (let i = 0; i < w * h; i++) if (m[i] >= th && m[i] > 4) dt[i] = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (x) dt[i] = Math.min(dt[i], dt[i - 1] + 1); if (y) dt[i] = Math.min(dt[i], dt[i - w] + 1); if (x && y) dt[i] = Math.min(dt[i], dt[i - w - 1] + 1.4); if (y && x < w - 1) dt[i] = Math.min(dt[i], dt[i - w + 1] + 1.4); }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const i = y * w + x; if (x < w - 1) dt[i] = Math.min(dt[i], dt[i + 1] + 1); if (y < h - 1) dt[i] = Math.min(dt[i], dt[i + w] + 1); if (x < w - 1 && y < h - 1) dt[i] = Math.min(dt[i], dt[i + w + 1] + 1.4); if (y < h - 1 && x) dt[i] = Math.min(dt[i], dt[i + w - 1] + 1.4); }
  return dt;
}
// pontos escuros do desenho (traços), dentro do "miolo" (sem os números da margem)
function drawPts(img, rot = false) {
  const W = img.naturalWidth, H = img.naturalHeight, g0 = gray(img, W, H), pts = [];
  const g = rot ? g0.slice().reverse() : g0; // girado 180°: inverter a ordem dos pixels
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (g[y * W + x] < 140) pts.push([x, y]);
  // miolo: tira 4% de cada ponta da distribuição em x e y
  const xs = pts.map((p) => p[0]).sort((a, b) => a - b), ys = pts.map((p) => p[1]).sort((a, b) => a - b);
  const q = (a, f) => a[Math.floor(a.length * f)];
  const box = [q(xs, 0.03), q(ys, 0.03), q(xs, 0.97), q(ys, 0.97)];
  const inner = pts.filter(([x, y]) => x > box[0] && x < box[2] && y > box[1] && y < box[3]);
  const step = Math.max(1, Math.floor(inner.length / 5000));
  const mask = new Uint8Array(W * H); for (const [x, y] of pts) mask[y * W + x] = 1;
  return { pts: inner.filter((_, i) => i % step === 0), box, W, H, mask };
}
function maskDT(mask, w, h) {
  const dt = new Float32Array(w * h); for (let i = 0; i < w * h; i++) dt[i] = mask[i] ? 0 : 1e9;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (x) dt[i] = Math.min(dt[i], dt[i - 1] + 1); if (y) dt[i] = Math.min(dt[i], dt[i - w] + 1); if (x && y) dt[i] = Math.min(dt[i], dt[i - w - 1] + 1.4); if (y && x < w - 1) dt[i] = Math.min(dt[i], dt[i - w + 1] + 1.4); }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const i = y * w + x; if (x < w - 1) dt[i] = Math.min(dt[i], dt[i + 1] + 1); if (y < h - 1) dt[i] = Math.min(dt[i], dt[i + w] + 1); if (x < w - 1 && y < h - 1) dt[i] = Math.min(dt[i], dt[i + w + 1] + 1.4); if (y < h - 1 && x) dt[i] = Math.min(dt[i], dt[i + w - 1] + 1.4); }
  return dt;
}
// bordas mais fortes da foto (contornos), como pontos
function photoEdgePts(img, w, h, frac) {
  const g = blur(blur(gray(img, w, h), w, h), w, h), m = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; m[i] = Math.hypot(g[i + 1] - g[i - 1], g[i + w] - g[i - w]); }
  const th = Float32Array.from(m).sort()[Math.floor(w * h * (1 - frac))], pts = [];
  for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) if (m[y * w + x] >= th) pts.push([x, y]);
  const step = Math.max(1, Math.floor(pts.length / 2500));
  return pts.filter((_, i) => i % step === 0);
}
function cost(dt, w, h, pts, sx, sy, tx, ty, T) {
  let s = 0;
  for (const [x, y] of pts) { const X = Math.round(sx * x + tx), Y = Math.round(sy * y + ty); s += X < 0 || Y < 0 || X >= w || Y >= h ? T : Math.min(T, dt[Y * w + X]); }
  return s / pts.length;
}
export async function casar(id, show = false, render = null, rot = false) {
  const ph = await load(`bassett/${id}-foto.jpg`), dr = await load(`bassett/${id}-desenho.jpg`);
  const PW = 300, PH = Math.round(PW * ph.naturalHeight / ph.naturalWidth);
  const dt = edgesDT(ph, PW, PH, 0.14), D = drawPts(dr, rot);
  const bw = D.box[2] - D.box[0], bh = D.box[3] - D.box[1];
  // ida e volta: traços do desenho perto de bordas da foto E bordas fortes da foto perto de traços do desenho
  const E = photoEdgePts(ph, PW, PH, 0.06), dD = maskDT(D.mask, D.W, D.H);
  const both = (sx, sy, tx, ty, T, sub = 1) => {
    const a = cost(dt, PW, PH, sub > 1 ? D.pts.filter((_, i) => i % sub === 0) : D.pts, sx, sy, tx, ty, T);
    let b = 0, n = 0;
    for (let k = 0; k < E.length; k += sub) { const [X, Y] = E[k]; const x = Math.round((X - tx) / sx), y = Math.round((Y - ty) / sy); b += x < 0 || y < 0 || x >= D.W || y >= D.H ? T : Math.min(T, dD[y * D.W + x] * sx); n++; }
    return a + b / n;
  };
  // grosso: escala uniforme e translação; guarda os melhores pontos de partida distintos
  const coarse = [];
  for (let s0 = 0.55; s0 <= 2.2; s0 *= 1.03) {
    const s = s0 * PW / D.W;
    for (let cx = 0.1; cx <= 0.9; cx += 0.015) for (let cy = 0.1; cy <= 0.9; cy += 0.015) {
      const tx = cx * PW - s * D.W / 2, ty = cy * PH - s * D.H / 2;
      coarse.push({ c: both(s, s, tx, ty, 8, 4), sx: s, sy: s, tx, ty, cx, cy, s0 });
    }
  }
  coarse.sort((a, b) => a.c - b.c);
  const starts = [];
  for (const k of coarse) { if (starts.length >= 10) break; if (starts.some((s) => Math.abs(Math.log(s.s0 / k.s0)) < 0.08 && Math.hypot(s.cx - k.cx, s.cy - k.cy) < 0.06)) continue; starts.push(k); }
  const cost0 = (d, w, h, pts, sx, sy, tx, ty, T) => both(sx, sy, tx, ty, T);
  let best = { c: 1e9 };
  for (const st0 of starts) { const r = refine({ ...st0, c: both(st0.sx, st0.sy, st0.tx, st0.ty, 6) }); if (r.c < best.c) best = r; }
  function refine(best) {
  // fino: escalas x e y separadas, passos pequenos
  for (let it = 0, st = [0.02, 2]; it < 4; it++, st = [st[0] / 2, st[1] / 2]) {
    let improved = true;
    while (improved) {
      improved = false;
      for (const [dsx, dsy, dtx, dty] of [[1, 0, 0, 0], [-1, 0, 0, 0], [0, 1, 0, 0], [0, -1, 0, 0], [1, 1, 0, 0], [-1, -1, 0, 0], [0, 0, 1, 0], [0, 0, -1, 0], [0, 0, 0, 1], [0, 0, 0, -1]]) {
        const sx = best.sx * (1 + dsx * st[0]), sy = best.sy * (1 + dsy * st[0]);
        const cxp = D.box[0] + bw / 2, cyp = D.box[1] + bh / 2; // escala em torno do centro
        const tx = best.tx + (best.sx - sx) * cxp + dtx * st[1], ty = best.ty + (best.sy - sy) * cyp + dty * st[1];
        const c = cost0(dt, PW, PH, D.pts, sx, sy, tx, ty, 6);
        if (c < best.c - 1e-4) { best = { c, sx, sy, tx, ty }; improved = true; }
      }
    }
  }
  return best;
  }
  // transformação em coordenadas normalizadas da foto (0..1): u = ax*xd + bx, v = ay*yd + by
  const T = { ax: best.sx / PW, bx: best.tx / PW, ay: best.sy / PH, by: best.ty / PH, c: +best.c.toFixed(2) };
  if (rot) { T.bx = 1 - T.ax * D.W - T.bx; T.by = 1 - T.ay * D.H - T.by; T.rot = true; } // forma usada no desenho girado: u = 1 - (ax*x + bx)
  if (show && render) render(ph, dr, T);
  return T;
}
