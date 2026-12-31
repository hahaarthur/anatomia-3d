# Anatomia 3D

Atlas de anatomia humana em 3D para estudo, feito para o navegador (funciona como app no celular — PWA).

Camadas: pele, esqueleto, músculos, órgãos, artérias, veias, nervos e articulações/ligamentos, com fichas em português, quiz e acidentes ósseos.

A aba **Estudar** transforma PDF, slides, fotos e textos em resumo, questões, simulado e flashcards com revisão espaçada. Tudo fica guardado no aparelho. A geração usa a chave da API da Anthropic de quem está usando (guardada só no aparelho) ou qualquer chat de IA, copiando o pedido e colando a resposta. Também cria questões e flashcards a partir das fichas do atlas, sem IA.

Também na aba Estudar: caso clínico interativo (a IA faz o paciente), tirar dúvida de uma questão, questões no estilo residência, mnemônicos, mapa mental e áudio do resumo, flashcards de imagem (tapar partes), plano de estudos até a prova, painel de progresso e compartilhamento de matéria por arquivo.

No 3D, cada músculo tem ficha de estudo (origem, inserção, inervação, irrigação e ação) e as estruturas mais cobradas têm correlação clínica (`fichas.js`, dados em `models/fichas-*.json` e `models/clinica-*.json`). Nervos e artérias mostram o território que suprem, e há um plano de corte axial, coronal ou sagital. O quiz ganhou perguntas de ficha, casos clínicos para tocar na estrutura e a prova prática (30 s por estação, resposta escrita). Esses textos foram escritos com IA a partir de conteúdo de livro-texto e ainda não passaram por revisão de um professor.

## Rodar localmente

```powershell
powershell -ExecutionPolicy Bypass -File serve.ps1
```

Depois abra http://localhost:8080

## Créditos e licenças

- **Modelos 3D** (`models/*.glb`): [Z-Anatomy](https://github.com/LluisV/Z-Anatomy), licença
  [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), baseados no
  [BodyParts3D](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html) © The Database Center for Life Science
  (CC BY 4.0). Os arquivos convertidos e adaptados neste repositório seguem a mesma licença **CC BY-SA 4.0**.
- **Peças reais** (`pecas/`): fotografias e esquemas numerados de David L. Bassett, MD —
  [Bassett Collection of Stereoscopic Images of Human Anatomy](https://lane.stanford.edu/biomed-resources/bassett/),
  © Stanford University, licença [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Fotos reduzidas e
  legendas traduzidas para o português; as versões adaptadas seguem a mesma licença **CC BY-SA 4.0**.
- **Texturas** (`textures/`): CC0 —
  [ambientCG Sponge001](https://ambientcg.com/view?id=Sponge001),
  [TextureCan Others 0001](https://www.texturecan.com/details/137/),
  [TextureCan Food 0012](https://www.texturecan.com/details/233/),
  [TextureCan Plants 0007](https://www.texturecan.com/details/272/).
- **Bibliotecas**: [three.js](https://threejs.org) (MIT), [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh) (MIT).
- Textos das fichas e dos acidentes ósseos escritos para este projeto.

As ferramentas de conversão ficam em `_dev/` (os arquivos brutos do Z-Anatomy não estão no repositório).

Os exames de TC e RM mostrados no corte axial (`exames/`) são cortes reduzidos do Visible Human Project. Courtesy of the U.S. National Library of Medicine.

A sincronização entre aparelhos e os baralhos da turma são opcionais e usam um projeto Supabase de quem configura (Estudar, Conta). As tabelas estão em `sync.sql`. Para o site inteiro já abrir ligado a um servidor, preencha `sync-config.json` com a Project URL e a chave pública (nunca a secreta).

O tutor do Estudar roda no próprio aparelho (`estudo-tutor.js`): entende a pergunta e responde com as fichas do atlas e as matérias da pessoa, sem serviço pago. A função `supabase/functions/tutor/index.ts` (Claude no servidor) ficou no repositório como opção, mas o app não a usa. As turmas com nome e membros estão na segunda parte do `sync.sql`.
