// Ferramenta de desenvolvimento: acha no desenho numerado da Bassett os números (grupos de algarismos)
// e as linhas que saem deles, até a ponta (onde a linha acaba sobre a estrutura).
export function lideres(img) {
  const W = img.naturalWidth, H = img.naturalHeight;
  const c = new OffscreenCanvas(W, H), x = c.getContext('2d'); x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, W, H).data, dark = new Uint8Array(W * H), ink = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) { const g = 0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2]; dark[i] = g < 150 ? 1 : 0; ink[i] = g < 205 ? 1 : 0; }
  const inkAt = (X, Y) => (X >= 0 && Y >= 0 && X < W && Y < H ? ink[(Y | 0) * W + (X | 0)] : 0);
  const at = (X, Y) => (X >= 0 && Y >= 0 && X < W && Y < H ? dark[(Y | 0) * W + (X | 0)] : 0);
  // componentes conexos
  const lab = new Int32Array(W * H).fill(-1), comps = [];
  for (let i = 0; i < W * H; i++) {
    if (!dark[i] || lab[i] >= 0) continue;
    const st = [i], cp = { x0: 1e9, y0: 1e9, x1: -1, y1: -1, n: 0, id: comps.length }; lab[i] = cp.id;
    while (st.length) {
      const j = st.pop(), X = j % W, Y = (j / W) | 0; cp.n++;
      cp.x0 = Math.min(cp.x0, X); cp.x1 = Math.max(cp.x1, X); cp.y0 = Math.min(cp.y0, Y); cp.y1 = Math.max(cp.y1, Y);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const k = j + dy * W + dx; const XX = X + dx, YY = Y + dy; if (XX >= 0 && YY >= 0 && XX < W && YY < H && dark[k] && lab[k] < 0) { lab[k] = cp.id; st.push(k); } }
    }
    comps.push(cp);
  }
  // algarismos: componentes pequenos e soltos
  const digit = comps.filter((k) => { const h = k.y1 - k.y0 + 1, w = k.x1 - k.x0 + 1; return h >= 5 && h <= 15 && w >= 1 && w <= 12 && k.n >= 6 && k.n <= 90; });
  // agrupa algarismos lado a lado em números
  digit.sort((a, b) => a.x0 - b.x0);
  const groups = [];
  for (const k of digit) {
    const g = groups.find((g) => k.x0 - g.x1 <= 3 && k.x0 >= g.x0 && Math.min(k.y1, g.y1) - Math.max(k.y0, g.y0) >= 3 && g.parts.length < 3);
    if (g) { g.x1 = Math.max(g.x1, k.x1); g.y0 = Math.min(g.y0, k.y0); g.y1 = Math.max(g.y1, k.y1); g.parts.push(k.id); }
    else groups.push({ x0: k.x0, y0: k.y0, x1: k.x1, y1: k.y1, parts: [k.id] });
  }
  // linha que sai do número: raio a partir da borda da caixa; mede quanto anda no escuro
  const run = (sx, sy, ang, max = 700) => {
    const dx = Math.cos(ang), dy = Math.sin(ang); let n = 0, gap = 0, last = 0, darkCount = 0;
    for (let t = 0; t < max; t++) {
      const X = sx + dx * t, Y = sy + dy * t;
      if (X < 0 || Y < 0 || X >= W || Y >= H) break;
      if (inkAt(X, Y) || inkAt(X + dy * 0.8, Y - dx * 0.8) || inkAt(X - dy * 0.8, Y + dx * 0.8)) { gap = 0; last = t; darkCount++; }
      else if (++gap > 3 && t > 3) break;
      else if (t <= 3 && gap > 4) break;
      n = t;
    }
    return { len: last, dark: darkCount };
  };
  // número de verdade fica em área branca (margem): anel em volta quase sem tinta
  const ring = (g, r) => { let n = 0, k = 0; for (let Y = g.y0 - r; Y <= g.y1 + r; Y++) for (let X = g.x0 - r; X <= g.x1 + r; X++) { if (X >= g.x0 - 1 && X <= g.x1 + 1 && Y >= g.y0 - 1 && Y <= g.y1 + 1) continue; n++; k += at(X, Y); } return k / n; };
  const out = [];
  for (const g of groups) {
    if (ring(g, 6) > 0.07) continue;
    const cx = (g.x0 + g.x1) / 2, cy = (g.y0 + g.y1) / 2, rx = (g.x1 - g.x0) / 2 + 2, ry = (g.y1 - g.y0) / 2 + 2;
    const cand = [];
    for (let a = 0; a < 360; a += 2) {
      const ang = (a * Math.PI) / 180, dx = Math.cos(ang), dy = Math.sin(ang);
      // sai da caixa do número
      const tb = Math.min(dx ? rx / Math.abs(dx) : 1e9, dy ? ry / Math.abs(dy) : 1e9);
      let best = null;
      for (let off = 0; off <= 6; off++) {
        const sx = cx + dx * (tb + off), sy = cy + dy * (tb + off);
        if (!at(sx, sy) && !at(sx + dy, sy - dx) && !at(sx - dy, sy + dx)) continue;
        const r = run(sx, sy, ang); if (!best || r.len > best.len) best = { ...r, sx, sy, off };
        break;
      }
      if (best && best.len >= 14) cand.push({ a, ang, ...best });
    }
    // máximos locais de comprimento (pode haver 2 linhas: "ponteiro superior/inferior")
    const lines = [];
    for (const c0 of cand.sort((p, q) => q.len - p.len)) {
      if (lines.some((l) => Math.abs(((l.a - c0.a + 540) % 360) - 180) < 24)) continue;
      if (c0.len < (lines[0]?.len ?? 0) * 0.25) continue;
      lines.push(c0);
      if (lines.length >= 3) break;
    }
    const leaders = lines.map((l) => ({ a: l.a, from: [l.sx, l.sy], tip: [l.sx + Math.cos(l.ang) * l.len, l.sy + Math.sin(l.ang) * l.len], len: l.len }));
    const glyphs = g.parts.map((pid) => comps[pid]).sort((a, b) => a.x0 - b.x0).map((k) => {
      const w = k.x1 - k.x0 + 1, h = k.y1 - k.y0 + 1, bits = new Array(8 * 12).fill(0);
      // mantém a proporção: escala pela altura, centraliza na largura (amostra cada célula na imagem)
      const s = 12 / h, ox = (8 - w * s) / 2;
      for (let gy = 0; gy < 12; gy++) for (let gx = 0; gx < 8; gx++) {
        const X = Math.floor(k.x0 + (gx + 0.5 - ox) / s), Y = Math.floor(k.y0 + (gy + 0.5) / s);
        if (X >= k.x0 && X <= k.x1 && Y >= k.y0 && Y <= k.y1 && lab[Y * W + X] === k.id) bits[gy * 8 + gx] = 1;
      }
      return { box: [k.x0, k.y0, k.x1, k.y1], bits, ar: w / h };
    });
    if (leaders.length) out.push({ box: [g.x0, g.y0, g.x1, g.y1], leaders, glyphs });
  }
  return { W, H, labels: out };
}
