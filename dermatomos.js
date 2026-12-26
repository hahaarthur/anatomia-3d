// Dermátomos: esquema simplificado (vista anterior) com a área de pele, o movimento-chave e o reflexo de cada raiz.
// Conteúdo clássico de livro-texto (pontos-chave do exame neurológico). O desenho é esquemático, não um mapa exato.
export const RAIZES = [
  { r: 'C2', pele: 'Occipício e parte posterior do couro cabeludo' },
  { r: 'C3', pele: 'Pescoço e fossa supraclavicular' },
  { r: 'C4', pele: 'Ombro, sobre a articulação acromioclavicular', mov: 'Respiração: diafragma (C3–C5)' },
  { r: 'C5', pele: 'Face lateral do braço, sobre o deltoide', mov: 'Abdução do ombro e flexão do cotovelo', reflexo: 'Bicipital (C5–C6)' },
  { r: 'C6', pele: 'Face lateral do antebraço e polegar', mov: 'Extensão do punho', reflexo: 'Braquiorradial (C6)' },
  { r: 'C7', pele: 'Dedo médio', mov: 'Extensão do cotovelo', reflexo: 'Tricipital (C7)' },
  { r: 'C8', pele: 'Dedo mínimo e margem medial da mão', mov: 'Flexão dos dedos' },
  { r: 'T1', pele: 'Face medial do antebraço', mov: 'Abdução dos dedos (interósseos)' },
  { r: 'T2', pele: 'Face medial do braço e axila' },
  { r: 'T4', pele: 'Linha dos mamilos' },
  { r: 'T6', pele: 'Altura do processo xifoide' },
  { r: 'T10', pele: 'Altura do umbigo' },
  { r: 'T12', pele: 'Região suprapúbica, logo acima do ligamento inguinal' },
  { r: 'L1', pele: 'Região inguinal', mov: 'Reflexo cremastérico (L1–L2)' },
  { r: 'L2', pele: 'Face anterior e medial da coxa, parte alta', mov: 'Flexão do quadril' },
  { r: 'L3', pele: 'Face anterior da coxa distal e joelho medial', mov: 'Extensão do joelho', reflexo: 'Patelar (L3–L4)' },
  { r: 'L4', pele: 'Face medial da perna e maléolo medial', mov: 'Dorsiflexão do tornozelo', reflexo: 'Patelar (L3–L4)' },
  { r: 'L5', pele: 'Face lateral da perna, dorso do pé e hálux', mov: 'Extensão do hálux', clin: 'Raiz comprimida na hérnia de disco L4–L5: pé caído e dormência no dorso do pé' },
  { r: 'S1', pele: 'Margem lateral do pé, dedo mínimo e calcanhar', mov: 'Flexão plantar', reflexo: 'Aquileu (S1)', clin: 'Raiz comprimida na hérnia de disco L5–S1: perda do reflexo aquileu' },
  { r: 'S2', pele: 'Face posterior da coxa e fossa poplítea' },
  { r: 'S3–S5', pele: 'Região perianal e períneo (área da sela)', mov: 'Esfíncter anal (S2–S4)', clin: 'Anestesia em sela com retenção urinária sugere síndrome da cauda equina' },
];
const COR = { C: [205, 60], T: [150, 45], L: [28, 80], S: [285, 45] };
const cor = (r, i) => { const [h, s] = COR[r[0]]; return `hsl(${h} ${s}% ${i % 2 ? 46 : 36}%)`; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function desenho() {
  const f = [], faixa = (r, x, y, w, h, rot = '') => f.push(`<rect data-d="${r}" x="${x}" y="${y}" width="${w}" height="${h}" fill="${cor(r, f.length)}"><title>${r}</title></rect>${rot ? `<text x="${x + w / 2}" y="${y + h / 2 + 3}">${rot}</text>` : ''}`);
  faixa('C3', 80, 62, 40, 20, 'C3'); faixa('C4', 40, 82, 120, 10, 'C4');
  let y = 92; // tronco: T2 a T12 e L1
  for (const [r, h] of [['T2', 8], ['T3', 8], ['T4', 10], ['T5', 8], ['T6', 10], ['T7', 10], ['T8', 10], ['T9', 10], ['T10', 12], ['T11', 12], ['T12', 14], ['L1', 38]]) {
    faixa(RAIZES.some((z) => z.r === r) ? r : `T${r.slice(1)}`, 54, y, 92, h, ['T4', 'T10', 'L1'].includes(r) ? r : ''); y += h;
  }
  for (const [lat, med] of [[26, 37], [163, 152]]) { // braços (palmas para a frente): lateral por fora
    faixa('C5', lat, 92, 11, 62); faixa('T2', med, 92, 11, 62); faixa('C6', lat, 154, 11, 62); faixa('T1', med, 154, 11, 52);
    faixa('C7', Math.min(lat, med) + 7, 216, 8, 22); faixa('C8', med + (med > lat ? 4 : 0), 206, 7, 32);
  }
  for (const [lat, med] of [[62, 78], [122, 106]]) { // pernas
    faixa('L2', Math.min(lat, med), 246, 32, 34, 'L2'); faixa('L3', Math.min(lat, med), 280, 32, 40, 'L3');
    faixa('L5', lat, 320, 16, 56, 'L5'); faixa('L4', med, 320, 16, 56, 'L4'); faixa('L5', med, 376, 16, 16); faixa('S1', lat, 376, 16, 16, 'S1');
  }
  return `<svg class="dm-fig" viewBox="0 0 200 400" role="img" aria-label="Esquema dos dermátomos, vista anterior">
    <defs><clipPath id="dm-corpo"><circle cx="100" cy="38" r="26"/><rect x="90" y="62" width="20" height="22"/><path d="M62 82h76a8 8 0 0 1 8 8v116l-8 30a8 8 0 0 1-8 6H70a8 8 0 0 1-8-6l-8-30V90a8 8 0 0 1 8-8z"/>
      <rect x="26" y="86" width="22" height="152" rx="11"/><rect x="152" y="86" width="22" height="152" rx="11"/><rect x="62" y="240" width="32" height="152" rx="14"/><rect x="106" y="240" width="32" height="152" rx="14"/></clipPath></defs>
    <g clip-path="url(#dm-corpo)"><rect width="200" height="400" fill="var(--panel-2)"/>${f.join('')}</g>
    <text x="100" y="42" class="dm-face">V</text></svg>`;
}
const ficha = (z) => `<strong>${z.r}</strong><span>${esc(z.pele)}</span>${z.mov ? `<span><b>Movimento:</b> ${esc(z.mov)}</span>` : ''}${z.reflexo ? `<span><b>Reflexo:</b> ${esc(z.reflexo)}</span>` : ''}${z.clin ? `<span class="dm-clin">${esc(z.clin)}</span>` : ''}`;

let dlg = null;
export function abrirDermatomos() {
  if (!dlg) {
    dlg = document.createElement('dialog'); dlg.className = 'pc-dialog dm';
    dlg.innerHTML = `<h2>Dermátomos</h2>
      <p class="pc-small">Esquema simplificado da vista anterior. Toque numa faixa ou numa raiz da lista. A face é do nervo trigêmeo (V), não das raízes cervicais.</p>
      <div class="dm-corpo">${desenho()}<div><p class="dm-sel" aria-live="polite">Toque numa faixa para ver a raiz.</p>
        <ul class="dm-lista">${RAIZES.map((z, i) => `<li><button type="button" data-d="${z.r}"><i style="background:${cor(z.r, i)}"></i>${ficha(z)}</button></li>`).join('')}</ul></div></div>
      <form method="dialog" class="pc-dialog-actions"><button class="btn">Fechar</button></form>`;
    dlg.addEventListener('click', (e) => {
      const r = e.target.closest('[data-d]')?.dataset.d; if (!r) return;
      const z = RAIZES.find((x) => x.r === r);
      dlg.querySelector('.dm-sel').innerHTML = z ? ficha(z) : `<strong>${r}</strong><span>Faixa do tronco entre os pontos de referência (T4 mamilos, T6 xifoide, T10 umbigo).</span>`;
      for (const x of dlg.querySelectorAll('rect[data-d]')) x.classList.toggle('sel', x.dataset.d === r);
      for (const x of dlg.querySelectorAll('.dm-lista button')) x.classList.toggle('sel', x.dataset.d === r);
    });
    document.body.append(dlg);
  }
  dlg.showModal();
}

// matéria pronta para a aba Estudar (sem IA): { questoes, cartoes }
export function materiaDermatomos(novoId, embaralhar) {
  const outras = (certa, lista) => embaralhar([...new Set(lista)].filter((x) => x !== certa)).slice(0, 3);
  const raizes = RAIZES.map((z) => z.r), questoes = [], cartoes = [];
  for (const z of RAIZES) {
    questoes.push({ id: novoId(), enunciado: `Qual raiz dá a sensibilidade desta área? ${z.pele}.`, certa: z.r, erradas: outras(z.r, raizes), explicacao: z.clin || '', topico: 'Dermátomos' });
    cartoes.push({ id: novoId(), frente: `Dermátomo de ${z.r}`, verso: z.pele });
    if (z.mov && !/Reflexo|Respiração|Esfíncter/.test(z.mov)) {
      questoes.push({ id: novoId(), enunciado: `Qual raiz é testada principalmente por este movimento? ${z.mov}.`, certa: z.r, erradas: outras(z.r, RAIZES.filter((x) => x.mov).map((x) => x.r)), explicacao: '', topico: 'Miótomos' });
      cartoes.push({ id: novoId(), frente: `Movimento-chave de ${z.r}`, verso: z.mov });
    }
  }
  const reflexos = [...new Set(RAIZES.map((z) => z.reflexo).filter(Boolean))];
  for (const rf of reflexos) {
    const [nome, raiz] = rf.match(/^(.*) \((.*)\)$/).slice(1);
    questoes.push({ id: novoId(), enunciado: `O reflexo ${nome.toLowerCase()} testa quais raízes?`, certa: raiz, erradas: outras(raiz, reflexos.map((x) => x.match(/\((.*)\)/)[1]).concat(['C8–T1', 'L1–L2', 'S2–S4'])), explicacao: '', topico: 'Reflexos' });
    cartoes.push({ id: novoId(), frente: `Reflexo ${nome.toLowerCase()}`, verso: raiz });
  }
  return { questoes, cartoes };
}
