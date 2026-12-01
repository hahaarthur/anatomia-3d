# O que está faltando no atlas

Estruturas que o modelo Z-Anatomy não tem (só aparece o nome do grupo no arquivo, sem a malha 3D),
ou que têm uma malha tão simples que não serve. Para entrarem no app, precisariam de outra fonte de modelo 3D
com licença compatível (CC BY / CC BY-SA) ou ser modeladas à mão.

Atualizado em 01/12/2026.

## Veias da cabeça
- Veias do encéfalo (veia cerebral magna, veias cerebrais superficiais e profundas)
- Plexo pterigóideo
- Veias emissárias e diploicas

## Músculos da cabeça e do pescoço
- Músculos do palato mole: levantador do véu palatino, tensor do véu palatino, músculo da úvula, palatoglosso
- Estiloglosso
- Músculos intrínsecos da língua (longitudinais, transverso, vertical)
- Músculos auriculares (anterior, superior, posterior)
- Músculo vocal
- Músculos da orelha média: estapédio e tensor do tímpano
- Abaixador do supercílio

## Músculos do tronco
- Intertransversários mediais do lombo (só os laterais existem)
- Semiespinal da cabeça: só a parte de cima existe (o Z-Anatomy a chama de "espinal da cabeça" e o app já mostra
  com o nome certo); falta a origem nas vértebras torácicas, onde quase não há espaço livre no modelo
- O longuíssimo do lombo não falta: vem junto com o longuíssimo do tórax (parte lombar), como na nomenclatura atual
- Bainha do músculo reto do abdome e fáscia toracolombar (existem como fáscia, mas ficam de fora para não cobrir os músculos)

## Músculos dos membros
- Retináculos dos flexores e extensores (punho e tornozelo), fáscia lata e fáscia da perna: existem como fáscia,
  mas ficam de fora para não cobrir os músculos

## Ossos do crânio
- Acidentes ósseos dos ossos da face (maxila, zigomático, nasal, lacrimal, palatino, vômer, conchas):
  o modelo só traz marcações no frontal, parietal, occipital, temporal e esfenoide

## Ossos do tronco
- Acidentes ósseos: o modelo marca cada acidente em um exemplar só. Têm marcações o atlas, o áxis, a C4,
  a T8, a L2, a L3, o sacro, o cóccix, a 6ª costela, o manúbrio e o corpo do esterno; as outras vértebras e costelas
  aparecem sem pontos (os acidentes são os mesmos dos exemplares)
- Ílio, ísquio e púbis vêm fundidos no osso do quadril (não dá para separar)
- Cartilagens costais da 11ª e 12ª costelas (não existem de fato: são costelas flutuantes, com ponta cartilaginosa mínima)

## Ossos dos membros
- Acidentes da mão e do pé marcados em um exemplar só (3º metacarpal, 3º metatarsal, falanges do 3º dedo,
  escafoide, trapézio, hamato, navicular, cuboide); os outros ossos da mão e do pé aparecem sem pontos
- Acidentes da clavícula, escápula, úmero, fêmur e patela: só os que o modelo traz (não foram revisados um a um)
- Ossos sesamoides da mão

## Ligamentos e articulações da cabeça
- Suturas do crânio (coronal, sagital, lambdóidea, escamosa)
- Ligamentos entre o crânio e a coluna: alares, apical do dente, cruciforme do atlas, membrana tectória,
  membranas atlanto-occipitais
- Ligamento pterigoespinhoso: existe, mas com só 12 triângulos (parece uma linha de rótulo), então fica de fora

## Órgãos do tronco
- Linfonodos e os outros vasos linfáticos (troncos linfáticos, ducto linfático direito)
- Órgãos genitais femininos (útero, ovários, tubas uterinas, vagina) e mamas: o modelo é masculino
- Coração: faltam algumas partes das valvas (cúspide anterior da mitral e da tricúspide, músculo papilar anterior
  do ventrículo esquerdo) e o septo. As peças de nome ilegível do arquivo não são essas: "????????" é um ramo colado
  à artéria coronária direita e os dois "?x" ficam no rosto
- Pleura e omentos maior e menor: existem no modelo, mas ficam de fora para não cobrir os pulmões e o intestino

## Órgãos da cabeça
- Nariz externo (pele e partes moles) e conchas nasais superior e média (só a cavidade nasal como um todo)
- Orelha externa (pavilhão e meato acústico externo) e canais semicirculares separados
- Meninges: a dura-máter, a foice e o tentório existem no modelo, mas ficam de fora para não cobrir o encéfalo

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
