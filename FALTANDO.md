# O que está faltando no atlas

Atualizado em 01/12/2026. Todas as estruturas que o Z-Anatomy não tinha como modelo 3D já foram modeladas no Blender
(lista no fim). O que sobra abaixo não é modelo que falta: são escolhas de exibição, marcações de texto ou coisas
que não se aplicam a este corpo.

## Não se aplicam a este modelo
- Órgãos genitais femininos (útero, ovários, tubas uterinas, vagina) e mamas: o corpo do atlas é masculino;
  precisariam de um segundo modelo, de mulher
- Cartilagens costais da 11ª e 12ª costelas: não existem de fato (são costelas flutuantes, com ponta cartilaginosa mínima)

## Existem, mas ficam de fora de propósito (cobririam outras estruturas)
- Fáscias: bainha do músculo reto do abdome, fáscia toracolombar, retináculos dos flexores e extensores (punho e
  tornozelo), fáscia lata e fáscia da perna
- Pleura e omentos maior e menor (cobririam os pulmões e o intestino)
- Meninges do crânio: dura-máter, foice do cérebro e tentório do cerebelo (cobririam o encéfalo)

## Marcações de acidentes ósseos (pontos com nome, não são modelos 3D)
Feitas em 01/12/2026 (`_dev/landmarks-extra.html` gera `models/landmarks-extra.json`):
- Propagadas para todos os ossos equivalentes: o Z-Anatomy marca cada acidente num exemplar só (C4, T8, L2, L3,
  6ª costela, 3º metacarpal, 3º metatarsal, falanges do 3º dedo). O osso de origem é encaixado no de destino (ICP) e o
  ponto é colado na superfície; cada osso recebe só o que ele tem (ex.: fóveas costais só nas torácicas, com fóvea única
  na T11–T12; tubérculo carótico na C6; o áxis só com o arco; costelas 1, 11 e 12 sem as partes que não têm)
- Novas, posicionadas na malha: maxila, zigomático, nasal, lacrimal, palatino, concha nasal inferior, vômer, etmoide,
  ramo da mandíbula e patela
- Revisão: marcações cuja ponta caía no osso vizinho (cabeça do rádio na ulna, face auricular do ílio no sacro, face
  articular inferior da tíbia no tálus...) foram coladas no próprio osso; sulcos do poplíteo, do subclávio e do fibular
  longo e o tubérculo do adutor, que o filtro de "inserção muscular" escondia, voltaram

Sem pontos de propósito: semilunar, piramidal, pisiforme, trapezoide, capitato, cuneiformes, cartilagens costais e
sesamoides não têm acidentes com nome próprio na Terminologia Anatômica

## Observações
- O longuíssimo do lombo vem junto com o longuíssimo do tórax (parte lombar), como na nomenclatura atual
- O "espinal da cabeça" do Z-Anatomy é o semiespinal da cabeça (o app mostra com o nome certo; a parte torácica foi
  completada no Blender)
- As peças de nome ilegível do arquivo não são partes do coração: "????????" é um ramo colado à artéria coronária
  direita e os dois "?x" ficam no rosto

## Modelados por nós (Blender)
Estruturas que o Z-Anatomy não tinha e que modelamos no Blender, encaixadas nos órgãos vizinhos
(arquivo `_dev/modelos/Extras.fbx`, ligado no conversor como mais uma fonte).
- Baço (01/12/2026): moldado como um balão no espaço livre entre estômago, rim, cólon e diafragma, até ~160 ml
- Fascículos lateral e medial do plexo braquial (01/12/2026): o medial é o trecho inicial do ulnar do Z-Anatomy,
  e o lateral é um tubo novo das divisões anteriores até o mediano (mediano e ulnar foram encurtados para não sobrepor)
- Nervo frênico (01/12/2026): da ponta livre do ramo de C4 (com raízes de C3 e C5), sobre o escaleno anterior,
  pelo pericárdio até o diafragma; o direito ao lado da veia cava superior, o esquerdo sobre o ventrículo esquerdo
- Plexo cervical (01/12/2026): alças C2–C4, occipital menor, auricular magno, cervical transverso,
  supraclaviculares (medial, intermédio e lateral) e alça cervical (raiz superior saindo do hipoglosso)
- Nervo subcostal (01/12/2026): da raiz de T12, sob a 12ª costela, entre rim e quadrado do lombo,
  e entre o transverso e o oblíquo interno do abdome
- Músculos do tronco (01/12/2026), moldados entre os vizinhos do Z-Anatomy:
  psoas menor (sobre o psoas maior, tendão até a eminência iliopúbica); intertransversários anteriores e posteriores
  do pescoço (com as raízes nervosas passando entre eles) e do tórax (T10–L1); subcostais (face interna das
  costelas 6–12); puborretal (alça atrás da junção anorretal); bulboesponjoso e isquiocavernoso (capas sobre o bulbo
  e os ramos do pênis); transversos superficial e profundo do períneo; esfíncter externo da uretra; cremaster
  (em volta do ducto deferente, do anel inguinal profundo ao testículo)
- Íleo, ceco, reto e canal anal (01/12/2026): já existiam, mas dentro de outras peças do Z-Anatomy (o "jejuno" ia até
  o ceco, o "colo ascendente" incluía o ceco e o "colo sigmoide" descia até o ânus). Foram cortados no Blender:
  jejuno = 2/5 iniciais do tubo, íleo = 3/5 finais; ceco abaixo da entrada do íleo; reto do sacro (S3) até o
  puborretal; canal anal daí até o ânus
- Timo (01/12/2026): dois lobos no espaço entre o esterno e os grandes vasos (tamanho de adulto, ~22 ml)
- Pericárdio (01/12/2026): saco em volta do coração e do início dos grandes vasos, aberto na frente como numa dissecção
- Ducto torácico e cisterna do quilo (01/12/2026): da cisterna (L1–L2, à direita da aorta) entre a aorta e a ázigo,
  cruzando para a esquerda em T4–T5, até o ângulo venoso esquerdo
- Nervos do tronco (01/12/2026): os intercostais agora são 11 nervos separados (1º ao 11º); tronco lombossacral
  (das pontas livres de L4 e L5 até o plexo sacral); glúteo inferior (abaixo do piriforme até o glúteo máximo);
  coccígeo; cone medular (ponta da medula, separada) e filamento terminal (até o cóccix); aracnoide-máter e
  pia-máter espinais; nervos esplâncnicos maior, menor e imo; plexo celíaco (com os gânglios celíacos e
  aorticorrenais), plexo cardíaco, plexo hipogástrico superior, nervos hipogástricos e plexos hipogástricos
  inferiores; ramos posteriores dos nervos espinais (C3 ao sacro, com ramos medial e lateral) e nervo occipital maior
- Músculos e tendões dos membros (01/12/2026): o tendão do quadríceps e o ligamento da patela já vinham dentro do
  "reto femoral" do Z-Anatomy e foram separados; articular do joelho, articular do cotovelo, aponeurose do bíceps
  (sobre os flexores, na fossa cubital) e palmar curto (sobre a eminência hipotenar) modelados
- Cabeça e pescoço (01/12/2026):
  ligamentos alares, do ápice do dente, cruciforme do atlas, membrana tectória e membranas atlantoccipitais;
  suturas coronal, sagital, lambdóidea e escamosas (tiradas da linha de contato entre os ossos);
  ligamento pterigoespinhoso refeito;
  músculos do palato mole (levantador e tensor do véu palatino, músculo da úvula, palatoglosso), estiloglosso,
  intrínsecos da língua (longitudinais superior e inferior, transverso, vertical), vocal, estapédio, tensor do
  tímpano, abaixador do supercílio e auriculares anterior, superior e posterior;
  veias cerebrais superiores, cerebral média superficial, anastomóticas superior e inferior, cerebrais internas,
  basais e cerebral magna; plexo pterigóideo; veias emissárias e diploicas (dentro da díploe);
  orelha externa (pavilhão, montado a partir das partes da pele do Z-Anatomy) e meato acústico externo;
  canais semicirculares anterior, posterior e lateral (separados do "vestíbulo"); nariz externo (a partir da pele);
  conchas nasais superior e média
- Tronco (01/12/2026): linfonodos cervicais profundos, submandibulares, axilares, traqueobronquiais, lombares,
  mesentéricos superiores, ilíacos e inguinais; troncos jugular, subclávio, broncomediastinal, lombar e intestinal
  e ducto linfático direito; septo interventricular, cúspides anteriores das valvas mitral e tricúspide e músculo
  papilar anterior do ventrículo esquerdo; intertransversários mediais do lombo; parte torácica do semiespinal da cabeça
- Ossos (01/12/2026): osso do quadril dividido em ílio, ísquio e púbis (pelas linhas da cartilagem trirradiada, que
  se encontram no acetábulo; os acidentes ósseos foram redistribuídos); sesamoides da mão (dois, na cabeça do 1º metacarpal)
