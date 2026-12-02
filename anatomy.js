// Corpo 3D PROVISÓRIO feito de formas simples.
// Cada "parte" tem dados de estudo + uma função build() que devolve os objetos 3D.
// Quando trocarmos pelos modelos reais (Z-Anatomy / BodyParts3D), só o build() muda.
import * as THREE from 'three';

export const SYSTEMS = [
  // (a pele saiu: atrapalhava ver o resto e ninguém estudava por ela)
  { id: 'musculos',  label: 'Músculos',  opacity: 1,    visible: false, swatch: '#c0453b' },
  { id: 'esqueleto', label: 'Esqueleto', opacity: 1,    visible: true,  swatch: '#e9dfc8' },
  { id: 'orgaos',    label: 'Órgãos',    opacity: 1,    visible: true,  swatch: '#d0706f' },
  { id: 'arterias',  label: 'Artérias',  opacity: 1,    visible: false, swatch: '#d42a2a' },
  { id: 'veias',     label: 'Veias',     opacity: 1,    visible: false, swatch: '#3a6fd6' },
  { id: 'nervos',    label: 'Nervos',    opacity: 1,    visible: false, swatch: '#f2c94c' },
  { id: 'articulacoes', label: 'Articulações e ligamentos', opacity: 1, visible: false, swatch: '#a9c6d3' },
];

// Nervos e articulações: modelos do Z-Anatomy (CC BY-SA 4.0), encaixados no nosso esqueleto
function NERVES_JOINTS() {
  const n = (id, name, latin, desc) => ({ id, name, latin, desc, system: 'nervos', color: 0xe8c33a, build: () => [] });
  const j = (id, name, latin, desc, color = 0xb7cdd6) => ({ id, name, latin, desc, system: 'articulacoes', color, build: () => [] });
  return [
    n('medula-espinal', 'Medula espinal', 'Medulla spinalis', 'Continuação do encéfalo dentro do canal vertebral. Leva informações entre o corpo e o encéfalo e coordena reflexos; termina na cauda equina.'),
    n('nucleos-nervos-cranianos', 'Núcleos dos nervos cranianos', 'Nuclei nervorum cranialium', 'Grupos de neurônios no tronco encefálico onde os nervos cranianos se originam ou terminam.'),
    n('ramos-trigemeo', 'Ramos do nervo trigêmeo (V)', 'Rami nervi trigemini', 'Raízes e ramos do nervo trigêmeo: oftálmico, maxilar e mandibular, com seus ramos para a face, dentes e língua.'),
    n('partes-vestibulococlear', 'Partes do nervo vestibulococlear (VIII)', 'Partes nervi vestibulocochlearis', 'Nervos coclear (audição) e vestibular (equilíbrio), que formam o nervo vestibulococlear.'),
    n('nervos-cranianos', 'Nervos cranianos (I a XII)', 'Nervi craniales', 'Os 12 pares que saem do encéfalo (olfatório, óptico, oculomotor, troclear, trigêmeo, abducente, facial, vestibulococlear, glossofaríngeo, vago, acessório e hipoglosso) e seus ramos.'),
    n('plexo-braquial', 'Plexo braquial', 'Plexus brachialis', 'Rede formada pelos nervos C5 a T1 (raízes, troncos, divisões e fascículos). Dela saem todos os nervos do membro superior.'),
    n('nervo-mediano', 'Nervo mediano', 'Nervus medianus', 'Desce pelo meio do braço e antebraço e passa pelo túnel do carpo. Inerva a maioria dos flexores do antebraço e a sensibilidade do polegar ao anelar.'),
    n('nervo-ulnar', 'Nervo ulnar', 'Nervus ulnaris', 'Passa atrás do epicôndilo medial (o "osso do cotovelo" que dá choque). Inerva músculos pequenos da mão e a sensibilidade do dedo mínimo.'),
    n('nervo-radial', 'Nervo radial', 'Nervus radialis', 'Contorna o úmero pela parte de trás e inerva todos os extensores do braço e antebraço (tríceps, extensores do punho e dos dedos).'),
    n('nervo-axilar', 'Nervo axilar', 'Nervus axillaris', 'Contorna o colo cirúrgico do úmero e inerva o deltoide e o redondo menor, além da pele do ombro.'),
    n('nervo-musculocutaneo', 'Nervo musculocutâneo', 'Nervus musculocutaneus', 'Inerva os flexores do braço (bíceps, braquial, coracobraquial) e continua como nervo cutâneo lateral do antebraço.'),
    n('nervos-cutaneos-mediais', 'Nervos cutâneos mediais do braço e antebraço', 'Nervi cutanei mediales', 'Ramos do fascículo medial do plexo braquial que dão sensibilidade à pele da face interna do braço e do antebraço.'),
    n('plexo-lombar', 'Ramos do plexo lombar', 'Plexus lumbalis', 'Nervos ílio-hipogástrico, ilioinguinal, genitofemoral e cutâneo femoral lateral, que inervam a parede baixa do abdome, virilha e coxa.'),
    n('nervo-femoral', 'Nervo femoral', 'Nervus femoralis', 'Maior ramo do plexo lombar. Inerva o quadríceps e o sartório; continua como nervo safeno até a face interna da perna e do pé.'),
    n('nervo-obturatorio', 'Nervo obturatório', 'Nervus obturatorius', 'Passa pelo forame obturado da pelve e inerva os músculos adutores da coxa.'),
    n('nervo-isquiatico', 'Nervo isquiático', 'Nervus ischiadicus', 'O nervo mais grosso e longo do corpo. Desce por trás da coxa e se divide em tibial e fibular comum; sua compressão causa a "dor ciática".'),
    n('nervo-fibular', 'Nervo fibular comum', 'Nervus fibularis communis', 'Contorna o colo da fíbula, onde é vulnerável. Seus ramos superficial e profundo inervam os músculos da frente e da lateral da perna e o dorso do pé.'),
    n('nervo-tibial', 'Nervo tibial', 'Nervus tibialis', 'Desce pela panturrilha e passa atrás do maléolo medial. Inerva os músculos da panturrilha e a planta do pé (nervos plantares); forma o nervo sural.'),
    n('nervos-gluteos-pudendo', 'Nervos glúteos e pudendo', 'Nervi glutei et pudendus', 'Nervos glúteos superior e inferior (músculos do quadril), cutâneo femoral posterior e pudendo (períneo).'),
    n('nervos-intercostais', 'Nervos intercostais', 'Nervi intercostales', 'Correm abaixo de cada costela e inervam os músculos intercostais e a pele do tórax e do abdome.'),
    n('tronco-simpatico', 'Tronco simpático', 'Truncus sympathicus', 'Cadeia de gânglios ao lado da coluna, parte do sistema nervoso autônomo. Controla respostas de "luta ou fuga" (coração, vasos, suor, pupilas).'),
    j('lig-cruzados', 'Ligamentos cruzados do joelho', 'Ligamenta cruciata genus', 'Ligamentos cruzado anterior e posterior, dentro do joelho. Impedem que a tíbia deslize para frente ou para trás em relação ao fêmur.', 0xd6c9a8),
    j('meniscos', 'Meniscos', 'Menisci', 'Discos de cartilagem em forma de "C" entre o fêmur e a tíbia (medial e lateral). Amortecem impacto e estabilizam o joelho.', 0xc9d8de),
    j('lig-colaterais-joelho', 'Ligamentos colaterais do joelho', 'Ligamenta collateralia genus', 'Colateral tibial (medial) e fibular (lateral). Impedem que o joelho abra para os lados.', 0xd6c9a8),
    j('joelho', 'Cápsula e ligamentos do joelho', 'Capsula articularis genus', 'Cápsula articular, ligamentos poplíteos, meniscotibiais e o coxim gorduroso infrapatelar.'),
    j('ombro', 'Articulação do ombro', 'Articulatio humeri', 'Cápsula, lábio glenoidal e ligamentos glenoumerais e coracoumeral. É a articulação mais móvel e a que mais se desloca.'),
    j('articulacoes-clavicula', 'Articulações da clavícula', 'Articulationes sternoclavicularis et acromioclavicularis', 'Articulações esternoclavicular e acromioclavicular, com os ligamentos conoide e trapezoide que prendem a clavícula à escápula.'),
    j('cotovelo', 'Articulação do cotovelo', 'Articulatio cubiti', 'Cápsula, ligamentos colaterais radial e ulnar, ligamento anular do rádio e membrana interóssea do antebraço.'),
    j('punho-mao', 'Ligamentos do punho e da mão', 'Ligamenta carpi et manus', 'Ligamentos entre os ossos do carpo, metacarpos e falanges, e as cápsulas das articulações dos dedos.'),
    j('quadril', 'Articulação do quadril', 'Articulatio coxae', 'Cápsula, lábio do acetábulo e os ligamentos iliofemoral (o mais forte do corpo), pubofemoral, isquiofemoral e da cabeça do fêmur.'),
    j('lig-pelve', 'Ligamentos da pelve', 'Ligamenta pelvis', 'Ligamentos sacroilíacos, sacroespinal, sacrotuberal e iliolombar, sínfise púbica e membrana obturadora.'),
    j('tornozelo-pe', 'Ligamentos do tornozelo e do pé', 'Ligamenta tarsi et pedis', 'Ligamentos laterais e medial (deltoide) do tornozelo, tibiofibulares, ligamentos do tarso, metatarso e dedos, e a membrana interóssea da perna.'),
    j('discos-intervertebrais', 'Discos intervertebrais', 'Disci intervertebrales', 'Almofadas entre as vértebras, com anel fibroso por fora e núcleo pulposo por dentro. Absorvem impacto; a "hérnia de disco" é o núcleo escapando.', 0xc9d8de),
    j('lig-coluna', 'Ligamentos da coluna', 'Ligamenta columnae vertebralis', 'Ligamentos longitudinais anterior e posterior, amarelos, interespinais, supraespinal e nucal, que mantêm as vértebras unidas.'),
    j('atm', 'Articulação temporomandibular', 'Articulatio temporomandibularis', 'Articulação da mandíbula com o osso temporal: cápsula, disco articular e ligamento lateral, mais os ligamentos acessórios esfenomandibular e estilomandibular. Permite abrir a boca, mastigar e falar.'),
    j('lig-laringe', 'Ligamentos do hioide e da laringe', 'Ligamenta laryngis', 'Ligamento estilo-hióideo, que suspende o hioide do crânio, ligamentos tireo-hióideos, cricotireóideo mediano, cricofaríngeo e membrana quadrangular, que unem as cartilagens da laringe entre si, ao hioide e à faringe.'),
    j('lig-craniovertebrais', 'Ligamentos entre o crânio e a coluna', 'Ligamenta craniovertebralia', 'Ligamentos alares e apical do dente, ligamento cruciforme do atlas, membrana tectória e membranas atlanto-occipitais anterior e posterior. Prendem o dente do áxis e o atlas ao occipital e permitem o "sim" e o "não" da cabeça sem lesar a medula.'),
    j('suturas', 'Suturas do crânio', 'Suturae cranii', 'Articulações fibrosas entre os ossos da calvária: coronal (frontal e parietais), sagital (entre os parietais), lambdóidea (parietais e occipital) e escamosas (temporal e parietal). No recém-nascido ainda estão abertas, com as fontanelas.'),
    j('articulacoes-costelas', 'Articulações das costelas', 'Articulationes costovertebrales', 'Ligamentos que prendem as costelas às vértebras (radiado e costotransversário) e as membranas intercostais.'),
  ];
}

// Ossos dos membros (antebraço, perna, mão e pé), um por estrutura; os pares juntam os dois lados
function LIMB_BONES(which) {
  const b = (id, name, latin, desc, region) => ({ id, name, latin, desc, region, system: 'esqueleto', color: 0xe9dfc8, build: () => [] });
  const N = ['1º', '2º', '3º', '4º', '5º'];
  const ROM = ['I', 'II', 'III', 'IV', 'V'];
  const phal = (where, region, toe) => ['proximal', 'media', 'distal'].flatMap((p) => N.flatMap((n, i) => {
    if (p === 'media' && i === 0) return []; // polegar e hálux só têm duas falanges
    const pt = { proximal: 'proximal', media: 'média', distal: 'distal' }[p];
    const dedo = toe ? (i === 0 ? 'do hálux' : `do ${n} dedo do pé`) : (i === 0 ? 'do polegar' : `do ${n} dedo da mão`);
    const desc = { proximal: 'Falange da base do dedo, que se articula com a cabeça do metacarpal/metatarsal.', media: 'Falange do meio do dedo, entre a proximal e a distal.', distal: 'Falange da ponta do dedo, com a tuberosidade que sustenta a polpa e a unha.' }[p]
      .replace('metacarpal/metatarsal', toe ? 'metatarsal' : 'metacarpal');
    return [b(`falange-${p}-${where}-${i + 1}`, `Falange ${pt} ${dedo}`, `Phalanx ${p === 'media' ? 'media' : p + 'is'} ${toe ? (i === 0 ? 'hallucis' : `digiti ${ROM[i]} pedis`) : (i === 0 ? 'pollicis' : `digiti ${ROM[i]} manus`)}`, desc, region)];
  }));
  if (which === 'superior') return [
    b('radio', 'Rádio', 'Radius', 'Osso lateral do antebraço, do lado do polegar. Gira em torno da ulna na pronação e supinação; sua ponta distal forma a maior parte da articulação do punho (fratura de Colles).', 'antebraco-ossos'),
    b('ulna', 'Ulna', 'Ulna', 'Osso medial do antebraço, do lado do dedo mínimo. O olécrano, sua ponta proximal, forma o "cotovelo" que se apoia na mesa e encaixa na tróclea do úmero.', 'antebraco-ossos'),
    ...[['escafoide', 'Escafoide', 'Os scaphoideum', 'O maior da fileira proximal, do lado do polegar. É o osso do carpo que mais fratura (queda com a mão espalmada) e pode perder a irrigação.'],
      ['semilunar', 'Semilunar', 'Os lunatum', 'Osso em meia-lua no centro da fileira proximal, articulado com o rádio. O mais luxado do carpo.'],
      ['piramidal', 'Piramidal', 'Os triquetrum', 'Osso da fileira proximal do lado do dedo mínimo, sob o pisiforme.'],
      ['pisiforme', 'Pisiforme', 'Os pisiforme', 'Pequeno osso sesamoide dentro do tendão do flexor ulnar do carpo; dá para palpar na base da palma, do lado do dedo mínimo.'],
      ['trapezio', 'Trapézio', 'Os trapezium', 'Osso da fileira distal na base do polegar; sua articulação em sela com o 1º metacarpal permite a oposição do polegar.'],
      ['trapezoide', 'Trapezoide', 'Os trapezoideum', 'Pequeno osso da fileira distal que se articula com o 2º metacarpal.'],
      ['capitato', 'Capitato', 'Os capitatum', 'O maior osso do carpo, no centro da fileira distal; articula-se com o 3º metacarpal.'],
      ['hamato', 'Hamato', 'Os hamatum', 'Osso da fileira distal do lado do dedo mínimo, com o hâmulo, um gancho que forma a borda do canal de Guyon.'],
    ].map(([id, name, latin, desc]) => b(`osso-${id}`, `Osso ${name.toLowerCase()}`, latin, `Osso do carpo (punho). ${desc}`, 'carpo')),
    ...N.map((n, i) => b(`metacarpal-${i + 1}`, `${n} osso metacarpal`, `Os metacarpi ${ROM[i]}`, (i === 0 ? 'Metacarpal do polegar: o mais curto e grosso, muito móvel graças à articulação em sela com o trapézio.' : `Osso da palma da mão que vai do carpo à base do ${n} dedo; sua cabeça forma o "nó" do dedo ao fechar a mão.`) + (i === 4 ? ' O colo do 5º metacarpal é o local da "fratura do boxeador".' : ''), 'metacarpo')),
    ...phal('mao', 'falanges-mao', false),
  ];
  return [
    b('tibia', 'Tíbia', 'Tibia', 'Osso medial e mais forte da perna (a "canela"), que suporta quase todo o peso do corpo; forma o maléolo medial no tornozelo.', 'perna-ossos'),
    b('fibula', 'Fíbula', 'Fibula', 'Osso lateral e fino da perna; quase não carrega peso, mas dá inserção a músculos e forma o maléolo lateral, que estabiliza o tornozelo.', 'perna-ossos'),
    b('talus', 'Tálus', 'Talus', 'Osso do tarso que se encaixa entre a tíbia e a fíbula (articulação do tornozelo) e transmite o peso do corpo ao pé. Não tem inserção muscular.', 'tarso'),
    b('calcaneo', 'Calcâneo', 'Calcaneus', 'O maior osso do pé, o osso do calcanhar. Recebe o tendão do calcâneo (de Aquiles) e é o primeiro a tocar o chão ao andar.', 'tarso'),
    b('osso-navicular', 'Osso navicular', 'Os naviculare', 'Osso do tarso em forma de barco no lado medial do pé, entre o tálus e os cuneiformes; sua tuberosidade recebe o tendão do tibial posterior.', 'tarso'),
    b('osso-cuboide', 'Osso cuboide', 'Os cuboideum', 'Osso do tarso no lado lateral do pé, à frente do calcâneo; tem um sulco por onde passa o tendão do fibular longo.', 'tarso'),
    b('cuneiforme-medial', 'Osso cuneiforme medial', 'Os cuneiforme mediale', 'O maior dos três cuneiformes; articula-se com o 1º metatarsal e recebe tendões do tibial anterior e do fibular longo.', 'tarso'),
    b('cuneiforme-intermedio', 'Osso cuneiforme intermédio', 'Os cuneiforme intermedium', 'O menor dos cuneiformes; articula-se com o 2º metatarsal, que fica encaixado entre os cuneiformes.', 'tarso'),
    b('cuneiforme-lateral', 'Osso cuneiforme lateral', 'Os cuneiforme laterale', 'Cuneiforme entre o intermédio e o cuboide; articula-se com o 3º metatarsal.', 'tarso'),
    ...N.map((n, i) => b(`metatarsal-${i + 1}`, `${n} osso metatarsal`, `Os metatarsi ${ROM[i]}`, (i === 0 ? 'Metatarsal do hálux: o mais curto e robusto, apoia boa parte do peso no impulso da marcha; sob sua cabeça ficam os sesamoides.' : `Osso do meio do pé que vai do tarso à base do ${n} dedo.`) + (i === 1 ? ' É o local mais comum de fratura por estresse (fratura da marcha).' : i === 4 ? ' Sua tuberosidade recebe o fibular curto e pode fraturar na torção do tornozelo.' : ''), 'metatarso')),
    ...phal('pe', 'falanges-pe', true),
    b('sesamoides-pe', 'Ossos sesamoides do pé', 'Ossa sesamoidea pedis', 'Dois pequenos ossos dentro dos tendões do flexor curto do hálux, sob a cabeça do 1º metatarsal; protegem o tendão e aumentam a alavanca.', 'metatarso'),
  ];
}

// Ossos do tronco, um por estrutura (região = subtítulo da lista)
function TRUNK_BONES() {
  const b = (id, name, latin, desc, region) => ({ id, name, latin, desc, region, system: 'esqueleto', color: 0xe9dfc8, build: () => [] });
  const ORD = ['Primeira', 'Segunda', 'Terceira', 'Quarta', 'Quinta', 'Sexta', 'Sétima', 'Oitava', 'Nona', 'Décima', 'Décima primeira', 'Décima segunda'];
  const LAT = ['prima', 'secunda', 'tertia', 'quarta', 'quinta', 'sexta', 'septima', 'octava', 'nona', 'decima', 'undecima', 'duodecima'];
  const ribKind = (n) => (n <= 7 ? 'Costela verdadeira: sua cartilagem se articula direto com o esterno.' : n <= 10 ? 'Costela falsa: sua cartilagem se une à cartilagem da costela de cima, sem chegar ao esterno.' : 'Costela flutuante: a ponta anterior fica livre na parede do abdome.');
  const ribExtra = { 1: ' É a mais curta, larga e curva; a artéria e a veia subclávias passam sobre ela.', 2: ' Tem a tuberosidade para o músculo serrátil anterior.', 11: '', 12: ' É a mais curta das flutuantes; serve de referência para o rim.' };
  const CERV = { 3: 'Vértebra cervical típica: corpo pequeno, forame transversário (por onde passa a artéria vertebral) e processo espinhoso bífido.',
    6: 'Vértebra cervical típica; o tubérculo anterior do processo transverso (tubérculo carótico) serve de referência para comprimir a artéria carótida.',
    7: 'Vértebra proeminente: tem o processo espinhoso mais longo do pescoço, fácil de palpar na base da nuca.' };
  return [
    b('atlas', 'Atlas (C1)', 'Atlas', 'Primeira vértebra cervical: um anel sem corpo e sem processo espinhoso, com massas laterais que sustentam o crânio. A articulação com o occipital permite o movimento de "sim".', 'coluna-cervical'),
    b('axis', 'Áxis (C2)', 'Axis', 'Segunda vértebra cervical, com o dente do áxis, um pino que sobe dentro do anel do atlas. A articulação entre os dois permite girar a cabeça (movimento de "não").', 'coluna-cervical'),
    ...[3, 4, 5, 6, 7].map((n) => b(`vertebra-c${n}`, `Vértebra C${n}`, `Vertebra cervicalis ${['', '', '', 'III', 'IV', 'V', 'VI', 'VII'][n]}`, CERV[n] || CERV[3], 'coluna-cervical')),
    ...Array.from({ length: 12 }, (_, i) => b(`vertebra-t${i + 1}`, `Vértebra T${i + 1}`, `Vertebra thoracica ${['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'][i]}`,
      'Vértebra torácica: tem fóveas costais no corpo e no processo transverso, onde se articulam as costelas, e processo espinhoso longo e inclinado para baixo.' + (i === 0 ? ' A T1 recebe a primeira costela inteira.' : i >= 10 ? ' Já se parece com uma vértebra lombar e se articula só com a cabeça da sua costela.' : ''), 'coluna-toracica')),
    ...Array.from({ length: 5 }, (_, i) => b(`vertebra-l${i + 1}`, `Vértebra L${i + 1}`, `Vertebra lumbalis ${['I', 'II', 'III', 'IV', 'V'][i]}`,
      'Vértebra lombar: corpo grande e robusto, que suporta o peso do tronco, e processo espinhoso curto e quadrado.' + (i === 3 ? ' A linha entre as cristas ilíacas passa na altura do processo espinhoso de L4 (referência para a punção lombar).' : i === 4 ? ' Articula-se com o sacro; é o nível mais comum de hérnia de disco junto com L4.' : ''), 'coluna-lombar')),
    b('sacro', 'Sacro', 'Os sacrum', 'Cinco vértebras sacrais fundidas em um osso triangular, encaixado entre os ossos do quadril. Transmite o peso da coluna para a pelve.', 'sacro-coccix'),
    b('coccix', 'Cóccix', 'Os coccygis', 'Três a cinco vértebras rudimentares fundidas na ponta da coluna. Ponto de fixação de músculos e ligamentos do assoalho pélvico.', 'sacro-coccix'),
    ...ORD.map((o, i) => b(`costela-${i + 1}`, `${o} costela`, `Costa ${LAT[i]}`, ribKind(i + 1) + (ribExtra[i + 1] || ''), 'costelas')),
    ...ORD.slice(0, 10).map((o, i) => b(`cartilagem-costal-${i + 1}`, `Cartilagem costal da ${o.toLowerCase()} costela`, `Cartilago costalis costae ${LAT[i]}`,
      i < 7 ? 'Cartilagem hialina que liga a costela ao esterno e dá elasticidade à caixa torácica na respiração.' : 'Cartilagem hialina que se une à cartilagem de cima, formando o arco costal (a borda inferior da caixa torácica).', 'costelas')),
    b('manubrio', 'Manúbrio do esterno', 'Manubrium sterni', 'Parte superior do esterno, onde se articulam as clavículas e as primeiras costelas. Tem a incisura jugular no topo.', 'esterno'),
    b('corpo-esterno', 'Corpo do esterno', 'Corpus sterni', 'Parte média e mais longa do esterno, onde se prendem as cartilagens da 2ª à 7ª costela. A junção com o manúbrio forma o ângulo do esterno, na altura da 2ª costela.', 'esterno'),
    b('processo-xifoide', 'Processo xifoide', 'Processus xiphoideus', 'Ponta inferior do esterno, cartilaginosa no jovem e ossificada no adulto. Referência para a massagem cardíaca, que deve ser feita acima dele.', 'esterno'),
  ];
}

// Ossos e órgãos que só existem no modelo real (Z-Anatomy)
function EXTRA_BONES_ORGANS() {
  const b = (id, name, latin, desc) => ({ id, name, latin, desc, system: 'esqueleto', color: 0xe9dfc8, build: () => [] });
  const o = (id, name, latin, desc, color) => ({ id, name, latin, desc, system: 'orgaos', color, build: () => [] });
  return [
    b('dentes', 'Dentes', 'Dentes', 'Dentição permanente: incisivos, caninos, pré-molares e molares. Cortam, rasgam e trituram o alimento.'),
    b('hioide', 'Osso hioide', 'Os hyoideum', 'Osso em "U" no pescoço que não se articula com nenhum outro osso. Sustenta a língua e serve de apoio para músculos da deglutição.'),
    b('ossiculos', 'Ossículos da audição', 'Ossicula auditus', 'Martelo, bigorna e estribo, os menores ossos do corpo, na orelha média. Transmitem a vibração do tímpano para a orelha interna.'),
    o('olhos', 'Olho (bulbo do olho)', 'Bulbus oculi', 'Globo ocular com esclera, córnea, íris, cristalino, corpo vítreo e retina. Focalizam a luz e a transformam em sinais para o nervo óptico.', 0xece6dc),
    o('esofago', 'Esôfago', 'Oesophagus', 'Tubo muscular de cerca de 25 cm que leva o alimento da faringe ao estômago por ondas de contração (peristaltismo).', 0xd38f80),
    o('pancreas', 'Pâncreas', 'Pancreas', 'Glândula atrás do estômago. Produz enzimas digestivas (lançadas no duodeno) e hormônios como a insulina e o glucagon.', 0xe2b46e),
    o('vesicula', 'Vesícula biliar e ducto colédoco', 'Vesica biliaris', 'Bolsa sob o fígado que armazena e concentra a bile, liberada pelo ducto colédoco no duodeno para digerir gorduras.', 0x6f9a4e),
    o('glandulas-endocrinas', 'Glândulas endócrinas', 'Glandulae endocrinae', 'Tireoide, paratireoides, suprarrenais, hipófise e pineal. Produzem hormônios que regulam metabolismo, crescimento, estresse e sono.', 0xc9785f),
    o('glandulas-salivares', 'Glândulas salivares', 'Glandulae salivariae', 'Parótida, submandibular e sublingual. Produzem a saliva, que umedece o alimento e inicia a digestão do amido.', 0xe0b08f),
    o('faringe-laringe', 'Faringe, palato mole e epiglote', 'Pharynx et larynx', 'Via comum do ar e do alimento (naso, oro e laringofaringe). A epiglote fecha a laringe ao engolir para o alimento não ir para a traqueia.', 0xd99a8c),
    o('boca', 'Boca (língua e gengiva)', 'Lingua et gingiva', 'A língua move o alimento, permite a fala e contém as papilas gustativas; a gengiva envolve e protege a base dos dentes.', 0xd77a7a),
    o('genitais', 'Órgãos genitais masculinos', 'Organa genitalia masculina', 'Testículos, epidídimos, ductos deferentes, glândulas seminais, próstata e pênis. Produzem e conduzem os espermatozoides e o sêmen.', 0xc98a86),
  ];
}

// Vasos: só existem no modelo real (cada camada é um arquivo GLB carregado sob demanda)
function VESSELS() {
  const art = (id, name, latin, desc) => ({ id, name, latin, desc, system: 'arterias', color: 0xc8232c, build: () => [] });
  const vei = (id, name, latin, desc) => ({ id, name, latin, desc, system: 'veias', color: 0x2f5fbf, build: () => [] });
  return [
    art('aorta', 'Aorta', 'Aorta', 'Maior artéria do corpo. Sai do ventrículo esquerdo, forma um arco e desce pelo tórax e abdome, distribuindo sangue oxigenado para todo o corpo.'),
    art('arterias-coronarias', 'Artérias coronárias', 'Arteriae coronariae', 'Primeiros ramos da aorta. Correm na superfície do coração e o irrigam; sua obstrução causa o infarto.'),
    art('arterias-pulmonares', 'Tronco e artérias pulmonares', 'Truncus et arteriae pulmonales', 'Levam sangue pobre em oxigênio do ventrículo direito até os pulmões. São as únicas artérias que transportam sangue venoso.'),
    art('carotidas', 'Artérias carótidas', 'Arteriae carotides', 'Sobem pelo pescoço levando sangue à cabeça. A carótida comum se divide em interna (encéfalo) e externa (face e couro cabeludo).'),
    art('arterias-cerebrais', 'Artérias do encéfalo', 'Arteriae cerebri', 'Artérias cerebrais anterior, média e posterior, vertebrais, basilar e ramos. Unidas pelas comunicantes, formam o círculo arterial na base do encéfalo.'),
    art('arterias-face', 'Artérias da face e do crânio', 'Arteriae faciei', 'Ramos da carótida externa: facial, temporal superficial, maxilar, occipital, labiais e meníngea média. Irrigam face, couro cabeludo, dentes e meninges.'),
    art('arterias-orbita', 'Artéria oftálmica e ramos (órbita)', 'Arteria ophthalmica', 'A artéria oftálmica, primeiro ramo da carótida interna, e seus ramos: irrigam o olho, a retina, a glândula lacrimal, as pálpebras, a testa e parte da cavidade nasal.'),
    art('arterias-ombro', 'Artérias subclávia e axilar', 'Arteriae subclavia et axillaris', 'Levam sangue ao membro superior, pescoço e parede do tórax. A subclávia passa a se chamar axilar ao cruzar a primeira costela.'),
    art('arterias-membro-superior', 'Artérias do braço e antebraço', 'Arteriae membri superioris', 'Artéria braquial (onde se mede a pressão), que se divide em radial (onde se sente o pulso) e ulnar, formando os arcos da mão.'),
    art('arterias-abdominais', 'Artérias do abdome', 'Arteriae abdominis', 'Tronco celíaco, mesentéricas superior e inferior e artérias renais. Irrigam estômago, fígado, baço, pâncreas, intestinos e rins.'),
    art('arterias-pelve', 'Artérias ilíacas', 'Arteriae iliacae', 'A aorta se divide nas ilíacas comuns, que se separam em interna (órgãos da pelve) e externa (que segue para a coxa).'),
    art('arterias-membro-inferior', 'Artérias da coxa e perna', 'Arteriae membri inferioris', 'Artéria femoral, poplítea (atrás do joelho) e tibiais anterior e posterior, que chegam até o pé.'),
    art('arterias-tronco', 'Artérias da parede do tórax', 'Arteriae parietis thoracis', 'Artérias intercostais, subcostais, brônquicas e esofágicas, que saem da aorta torácica para a parede do tórax e órgãos próximos.'),
    vei('veias-cavas', 'Veias cavas', 'Venae cavae', 'As duas maiores veias do corpo. A cava superior traz o sangue da cabeça e braços; a inferior, do abdome e pernas. Ambas chegam ao átrio direito.'),
    vei('veias-pulmonares', 'Veias pulmonares', 'Venae pulmonales', 'Trazem sangue rico em oxigênio dos pulmões ao átrio esquerdo. São as únicas veias com sangue arterial.'),
    vei('veias-cardiacas', 'Veias do coração', 'Venae cordis', 'Recolhem o sangue do próprio músculo cardíaco e o levam ao seio coronário, que desemboca no átrio direito.'),
    vei('seios-durais', 'Seios da dura-máter', 'Sinus durae matris', 'Canais venosos entre as camadas da dura-máter (sagital superior, transverso, sigmoide, cavernoso…). Drenam o sangue do encéfalo para as veias jugulares internas.'),
    vei('veias-face', 'Veias da face e do couro cabeludo', 'Venae faciei et capitis', 'Veia facial, retromandibular, temporais superficiais, maxilares, auricular posterior e occipital. Drenam a face e o couro cabeludo para as jugulares.'),
    vei('veias-orbita', 'Veias oftálmicas (órbita)', 'Venae ophthalmicae', 'Veias oftálmicas superior e inferior: drenam o olho e a órbita para o seio cavernoso e se comunicam com a veia facial, por isso infecções da face podem chegar ao crânio.'),
    vei('veias-encefalo', 'Veias do encéfalo', 'Venae cerebri', 'Veias cerebrais superiores, que sobem pela superfície do cérebro até o seio sagital superior; veia cerebral média superficial e veias anastomóticas superior e inferior; e as veias profundas (cerebrais internas e basais), que se juntam na veia cerebral magna, embaixo do esplênio do corpo caloso.'),
    vei('veias-diploicas-emissarias', 'Veias diploicas e emissárias', 'Venae diploicae et emissariae', 'Veias diploicas correm por dentro da díploe dos ossos do crânio; veias emissárias atravessam o crânio (mastóidea, condilar, parietal, do forame oval) e ligam os seios da dura às veias de fora, um caminho por onde infecções do couro cabeludo podem chegar ao crânio.'),
    vei('veias-renais-gonadais', 'Veias renais e testiculares', 'Venae renales et testiculares', 'As veias renais levam o sangue filtrado pelos rins à cava inferior; as testiculares drenam as gônadas (a esquerda desemboca na veia renal esquerda).'),
    vei('veias-pescoco', 'Veias do pescoço (jugulares e braquiocefálicas)', 'Venae colli', 'Jugulares interna, externa e anterior, vertebral, tireóidea superior, lingual, subclávia e braquiocefálica. A jugular interna drena o encéfalo e se une à subclávia formando a braquiocefálica; as duas braquiocefálicas formam a cava superior.'),
    vei('veias-membro-superior', 'Veias do membro superior', 'Venae membri superioris', 'Veias profundas (braquiais, radiais, ulnares) e superficiais (cefálica, basílica e mediana do cotovelo, muito usada para coletar sangue).'),
    vei('veias-porta-hepaticas', 'Sistema porta e veias hepáticas', 'Systema portae hepatis', 'A veia porta leva ao fígado o sangue do intestino, estômago e baço para ser processado; as veias hepáticas devolvem esse sangue à cava inferior.'),
    vei('veias-tronco', 'Veias ázigo e da parede do tronco', 'Venae azygos et parietis trunci', 'Sistema ázigo, intercostais, lombares e epigástricas. Drenam a parede do tórax e abdome e servem de via alternativa entre as cavas.'),
    vei('veias-pelve', 'Veias da pelve', 'Venae pelvis', 'Veias ilíacas e seus afluentes (glúteas, sacrais, pudendas, testiculares), que drenam a pelve e se unem para formar a cava inferior.'),
    vei('veias-membro-inferior', 'Veias da coxa e perna', 'Venae membri inferioris', 'Veias profundas (femoral, poplítea, tibiais) e superficiais, como a safena magna, a veia mais longa do corpo.'),
  ];
}

const v = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = v(0, 1, 0);

function ellipsoid([x, y, z], r, s = [1, 1, 1]) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 20));
  m.position.set(x, y, z);
  m.scale.set(...s);
  return m;
}
function orient(m, A, B) {
  m.position.copy(A).add(B).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(UP, B.clone().sub(A).normalize());
  return m;
}
function rod(a, b, r, rTop = r) {
  const A = v(...a), B = v(...b);
  return orient(new THREE.Mesh(new THREE.CylinderGeometry(rTop, r, A.distanceTo(B), 16)), A, B);
}
function capsule(a, b, r) {
  const A = v(...a), B = v(...b);
  return orient(new THREE.Mesh(new THREE.CapsuleGeometry(r, A.distanceTo(B), 8, 20)), A, B);
}
// Cria o lado direito e esquerdo (s = 1 / -1 espelha no eixo X)
const both = (fn) => [fn(1), fn(-1)];

function ribs() {
  const out = [];
  const gap = 0.6; // abertura na frente, onde fica o esterno
  for (let i = 0; i < 10; i++) {
    const r = 0.1 + 0.045 * Math.sin((Math.PI * (i + 1)) / 11);
    const torus = new THREE.Mesh(new THREE.TorusGeometry(r, 0.008, 8, 48, Math.PI * 2 - gap));
    torus.rotation.z = Math.PI * 1.5 + gap / 2;
    const g = new THREE.Group();
    g.add(torus);
    g.rotation.x = -Math.PI / 2;
    g.scale.set(1, 0.7, 1);
    g.position.set(0, 1.44 - i * 0.036, -0.005);
    out.push(g);
  }
  return out;
}

function spine() {
  const out = [];
  for (let i = 0; i < 24; i++) {
    const t = i / 23;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.016, 14));
    m.position.set(0, 0.99 + t * 0.55, -0.07 + 0.018 * Math.sin(t * Math.PI * 2));
    out.push(m);
  }
  out.push(ellipsoid([0, 0.94, -0.07], 0.04, [1, 1.3, 0.6])); // sacro
  return out;
}

function pelvis() {
  const m = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.028, 12, 40));
  m.rotation.x = Math.PI / 2;
  m.scale.set(1.15, 0.8, 1.6);
  m.position.set(0, 0.95, -0.02);
  return [m];
}

// Músculos que só existem no modelo real. Tons levemente diferentes ajudam a separar vizinhos.
function MORE_MUSCLES() {
  const tones = [0xc0453b, 0xb03d35, 0xc85a4a, 0xa8433a, 0xb9473f];
  const list = [
    // braço e antebraço
    ['triceps', 'Tríceps braquial', 'Musculus triceps brachii', 'Músculo de trás do braço, com três cabeças (longa, lateral e medial). É o principal extensor do cotovelo.'],
    ['braquiorradial', 'Braquiorradial', 'Musculus brachioradialis', 'Músculo da lateral do antebraço, do úmero ao rádio. Flexiona o cotovelo, principalmente com a mão na posição de "segurar um copo".'],
    ['pronador-redondo', 'Pronador redondo', 'Musculus pronator teres', 'Cruza a frente do antebraço junto ao cotovelo. Gira o antebraço com a palma para baixo (pronação) e ajuda a flexionar o cotovelo.'],
    ['flexor-radial-carpo', 'Flexor radial do carpo', 'Musculus flexor carpi radialis', 'Músculo superficial da frente do antebraço. Flexiona o punho e inclina a mão para o lado do polegar.'],
    ['palmar-longo', 'Palmar longo', 'Musculus palmaris longus', 'Músculo fino com tendão longo no meio do punho. Ajuda a flexionar o punho; falta em cerca de 1 a cada 7 pessoas.'],
    ['flexor-ulnar-carpo', 'Flexor ulnar do carpo', 'Musculus flexor carpi ulnaris', 'Músculo da borda interna do antebraço. Flexiona o punho e inclina a mão para o lado do dedo mínimo.'],
    ['flexor-superficial-dedos', 'Flexor superficial dos dedos', 'Musculus flexor digitorum superficialis', 'Camada intermediária do antebraço. Dobra os dedos (do indicador ao mínimo) na articulação do meio.'],
    ['flexor-profundo-dedos', 'Flexor profundo dos dedos', 'Musculus flexor digitorum profundus', 'Músculo profundo do antebraço. É o único que dobra a ponta dos dedos (articulação distal).'],
    ['flexor-longo-polegar', 'Flexor longo do polegar', 'Musculus flexor pollicis longus', 'Músculo profundo do antebraço que dobra a ponta do polegar, essencial para a pinça.'],
    ['pronador-quadrado', 'Pronador quadrado', 'Musculus pronator quadratus', 'Músculo quadrado e profundo logo acima do punho. É o principal responsável por virar a palma para baixo.'],
    ['supinador', 'Supinador', 'Musculus supinator', 'Músculo profundo junto ao cotovelo que gira o antebraço com a palma para cima (supinação).'],
    ['extensor-radial-carpo', 'Extensores radiais do carpo', 'Musculi extensores carpi radiales', 'Extensor radial longo e curto, na parte de trás do antebraço. Estendem o punho e o inclinam para o lado do polegar.'],
    ['extensor-ulnar-carpo', 'Extensor ulnar do carpo', 'Musculus extensor carpi ulnaris', 'Músculo da borda posterior interna do antebraço. Estende o punho e o inclina para o lado do dedo mínimo.'],
    ['extensor-dedos', 'Extensor dos dedos', 'Musculus extensor digitorum', 'Músculo do dorso do antebraço (com o extensor do dedo mínimo). Estica os dedos e ajuda a estender o punho.'],
    ['musculos-polegar', 'Abdutor longo e extensores do polegar', 'Musculi pollicis et indicis', 'Grupo profundo do dorso do antebraço: abdutor longo do polegar, extensores longo e curto do polegar e extensor do indicador.'],
    ['tenares', 'Músculos tenares', 'Musculi thenares', 'Músculos da "almofada" do polegar na palma (abdutor curto, flexor curto e adutor do polegar). Permitem a oposição do polegar.'],
    // quadril e coxa
    ['gluteo-medio', 'Glúteo médio', 'Musculus gluteus medius', 'Fica na lateral do quadril, sob o glúteo máximo. Afasta a coxa e mantém a pelve nivelada ao andar.'],
    ['gluteo-minimo', 'Glúteo mínimo', 'Musculus gluteus minimus', 'O menor e mais profundo dos glúteos. Ajuda o glúteo médio a afastar a coxa e estabilizar a pelve.'],
    ['tensor-fascia-lata', 'Tensor da fáscia lata', 'Musculus tensor fasciae latae', 'Músculo pequeno na frente e lateral do quadril. Tensiona a faixa iliotibial e ajuda a flexionar e afastar a coxa.'],
    ['sartorio', 'Sartório', 'Musculus sartorius', 'O músculo mais longo do corpo, cruzando a coxa em diagonal. Flexiona quadril e joelho (posição de "sentar de pernas cruzadas").'],
    ['gracil', 'Grácil', 'Musculus gracilis', 'Músculo longo e fino na parte interna da coxa. Aproxima a coxa e ajuda a flexionar o joelho.'],
    ['adutores', 'Adutores da coxa', 'Musculi adductores', 'Grupo na parte interna da coxa (adutor longo, curto, magno e mínimo). Aproximam as pernas uma da outra.'],
    ['biceps-femoral', 'Bíceps femoral', 'Musculus biceps femoris', 'Isquiotibial da parte de trás e lateral da coxa, com duas cabeças. Flexiona o joelho e estende o quadril.'],
    ['semitendinoso', 'Semitendinoso', 'Musculus semitendinosus', 'Isquiotibial da parte de trás e interna da coxa, com um tendão longo. Flexiona o joelho e estende o quadril.'],
    ['semimembranoso', 'Semimembranoso', 'Musculus semimembranosus', 'Isquiotibial mais profundo da parte de trás e interna da coxa. Flexiona o joelho e estende o quadril.'],
    // perna e pé
    ['tibial-anterior', 'Tibial anterior', 'Musculus tibialis anterior', 'Músculo da frente da canela. Levanta a ponta do pé (dorsiflexão) e evita que o pé "arraste" ao andar.'],
    ['extensor-longo-dedos', 'Extensor longo dos dedos', 'Musculus extensor digitorum longus', 'Músculo da frente da perna (com o fibular terceiro). Estica os dedos do pé e levanta a ponta do pé.'],
    ['extensor-longo-halux', 'Extensor longo do hálux', 'Musculus extensor hallucis longus', 'Músculo da frente da perna que estica o dedão do pé (hálux).'],
    ['fibulares', 'Fibulares longo e curto', 'Musculi fibulares', 'Músculos da lateral da perna (antigos "peroneiros"). Viram a sola do pé para fora (eversão) e protegem contra a torção do tornozelo.'],
    ['soleo', 'Sóleo', 'Musculus soleus', 'Músculo largo da panturrilha, sob o gastrocnêmio. Junto com ele forma o tendão de Aquiles e ergue o calcanhar.'],
    ['plantar', 'Plantar', 'Musculus plantaris', 'Músculo pequeno com tendão muito longo na panturrilha. Ajuda fracamente o gastrocnêmio.'],
    ['popliteo', 'Poplíteo', 'Musculus popliteus', 'Músculo pequeno atrás do joelho. "Destrava" o joelho estendido, girando a tíbia levemente.'],
    ['tibial-posterior', 'Tibial posterior', 'Musculus tibialis posterior', 'Músculo profundo da panturrilha. Sustenta o arco do pé e vira a sola para dentro (inversão).'],
    ['flexor-longo-dedos', 'Flexor longo dos dedos', 'Musculus flexor digitorum longus', 'Músculo profundo da panturrilha que dobra os quatro dedos menores do pé.'],
    ['flexor-longo-halux', 'Flexor longo do hálux', 'Musculus flexor hallucis longus', 'Músculo profundo da panturrilha que dobra o dedão; importante no impulso final da marcha.'],
    ['musculos-pe', 'Músculos do pé', 'Musculi pedis', 'Músculos curtos do próprio pé (flexor curto dos dedos, extensores curtos, flexor curto e adutor do hálux). Dão firmeza ao arco e movem os dedos.'],
    // pescoço, ombro e costas
    ['trapezio', 'Trapézio', 'Musculus trapezius', 'Grande músculo em losango no pescoço e costas, com partes descendente, transversa e ascendente. Move e estabiliza a escápula.'],
    ['supraespinal', 'Supraespinal', 'Musculus supraspinatus', 'Músculo do manguito rotador acima da espinha da escápula. Inicia o afastamento do braço e estabiliza o ombro.'],
    ['infraespinal', 'Infraespinal', 'Musculus infraspinatus', 'Músculo do manguito rotador abaixo da espinha da escápula. Gira o braço para fora.'],
    ['redondo-maior', 'Redondo maior', 'Musculus teres major', 'Músculo na borda inferior da escápula. Aproxima o braço do corpo e o gira para dentro.'],
    ['redondo-menor', 'Redondo menor', 'Musculus teres minor', 'Pequeno músculo do manguito rotador. Gira o braço para fora e estabiliza o ombro.'],
    ['subescapular', 'Subescapular', 'Musculus subscapularis', 'Músculo do manguito rotador na face da escápula voltada para as costelas. Gira o braço para dentro.'],
    ['grande-dorsal', 'Grande dorsal', 'Musculus latissimus dorsi', 'O músculo mais largo das costas. Puxa o braço para baixo e para trás, como ao remar ou fazer barra.'],
    ['subclavio', 'Subclávio', 'Musculus subclavius', 'Pequeno músculo sob a clavícula. Abaixa e estabiliza a clavícula durante os movimentos do ombro.'],
    ['obliquo-interno', 'Oblíquo interno do abdome', 'Musculus obliquus internus abdominis', 'Camada intermediária da parede lateral do abdome, com fibras cruzando as do oblíquo externo. Gira e flexiona o tronco.'],
    ['transverso-abdome', 'Transverso do abdome', 'Musculus transversus abdominis', 'Camada mais profunda da parede abdominal, com fibras horizontais. Funciona como uma "cinta" que comprime o abdome e estabiliza a coluna.'],
    ['quadrado-lombar', 'Quadrado lombar', 'Musculus quadratus lumborum', 'Músculo da parede posterior do abdome, entre a pelve e a última costela. Inclina o tronco para o lado e estabiliza a coluna lombar.'],
    ['intercostais', 'Músculos intercostais', 'Musculi intercostales', 'Intercostais externos, internos e íntimos, entre as costelas, e o transverso do tórax. Movem as costelas na respiração.'],
    ['eretor-espinha', 'Eretor da espinha', 'Musculus erector spinae', 'Colunas musculares ao lado da coluna (iliocostal, longuíssimo e espinal). Estendem e mantêm a coluna ereta.'],
    ['transversoespinais', 'Músculos transversoespinais', 'Musculi transversospinales', 'Multífidos, semiespinais, rotadores, interespinais, intertransversários e levantadores das costelas. Músculos profundos que estabilizam e giram as vértebras.'],
    ['serratil-posterior', 'Serráteis posteriores', 'Musculi serrati posteriores', 'Serrátil posterior superior e inferior, finos músculos das costas que ajudam a elevar e abaixar as costelas.'],
    ['assoalho-pelvico', 'Assoalho pélvico', 'Diaphragma pelvis', 'Levantador do ânus (iliococcígeo, pubococcígeo, puboanal), coccígeo e esfíncter externo do ânus. Sustentam os órgãos da pelve e controlam a continência.'],
    ['anconeo', 'Ancôneo', 'Musculus anconeus', 'Pequeno músculo atrás do cotovelo que ajuda o tríceps a estender o antebraço.'],
    ['musculos-mao', 'Músculos da mão', 'Musculi manus', 'Hipotenares (abdutor, flexor e oponente do dedo mínimo), lumbricais, interósseos dorsais e palmares e a aponeurose palmar. Fazem os movimentos finos dos dedos.'],
    ['rotadores-quadril', 'Rotadores laterais do quadril', 'Musculi rotatores laterales coxae', 'Piriforme, obturadores interno e externo, gêmeos superior e inferior e quadrado femoral. Giram a coxa para fora e estabilizam o quadril.'],
    // cabeça e pescoço (Z-Anatomy), agrupados por região como no Netter
    ['epicranio', 'Músculos do couro cabeludo (epicrânio)', 'Musculus epicranius', 'Ventres frontal e occipital do occipitofrontal, unidos pela aponeurose epicrânica (gálea), e o temporoparietal. O frontal ergue as sobrancelhas e enruga a testa.'],
    ['mimica-olho-nariz', 'Músculos da expressão facial: olho e nariz', 'Musculi faciei (oculi et nasi)', 'Orbicular do olho (partes orbital e palpebral), corrugador do supercílio, prócero, nasal e abaixador do septo, além dos tarsos das pálpebras. Fecham os olhos, franzem a testa e mexem as narinas. Inervados pelo nervo facial.'],
    ['mimica-boca', 'Músculos da expressão facial: boca', 'Musculi faciei (oris)', 'Orbicular da boca, zigomáticos maior e menor, risório, levantadores do lábio e do ângulo da boca, abaixadores, mentual e bucinador. Fazem o sorriso, a tristeza, o assobio e mantêm o alimento entre os dentes. Inervados pelo nervo facial.'],
    ['mastigacao', 'Músculos da mastigação', 'Musculi masticatorii', 'Temporal, masseter (partes superficial e profunda) e pterigóideos medial e lateral. Fecham, abrem e movem a mandíbula para os lados. Inervados pelo nervo mandibular (V3).'],
    ['musculos-olho', 'Músculos extrínsecos do bulbo do olho', 'Musculi externi bulbi oculi', 'Retos superior, inferior, medial e lateral, oblíquos superior (com a tróclea) e inferior, levantador da pálpebra superior e o anel tendíneo comum onde os retos se originam. Movem o olho em todas as direções.'],
    ['lingua', 'Músculos da língua', 'Musculi linguae', 'Extrínsecos (genioglosso, hioglosso e estiloglosso), que movem a língua, e intrínsecos (longitudinais superior e inferior, transverso e vertical), que mudam a sua forma para falar e engolir. Inervados pelo nervo hipoglosso.'],
    ['palato-mole', 'Músculos do palato mole', 'Musculi palati mollis', 'Levantador e tensor do véu palatino, músculo da úvula e palatoglosso. Elevam e tensionam o palato ao engolir e falar, fechando a passagem para o nariz, e abrem a tuba auditiva (tensor do véu palatino).'],
    ['orelha-media', 'Músculos da orelha média', 'Musculi ossiculorum auditus', 'Estapédio (no estribo) e tensor do tímpano (no martelo), os menores músculos esqueléticos do corpo. Contraem com sons fortes e amortecem a vibração dos ossículos.'],
    ['faringe', 'Músculos da faringe', 'Musculi pharyngis', 'Constritores superior, médio e inferior, estilofaríngeo e palatofaríngeo. Empurram o alimento para o esôfago ao engolir.'],
    ['laringe', 'Músculos da laringe', 'Musculi laryngis', 'Cricotireóideo, cricoaritenóideos, tireoaritenóideo e aritenóideos. Abrem, fecham e tensionam as pregas vocais para respirar e falar.'],
    ['supra-hioideos', 'Músculos supra-hióideos', 'Musculi suprahyoidei', 'Digástrico (ventres anterior e posterior e tendão intermédio), estilo-hióideo, milo-hióideo e genio-hióideo. Elevam o hioide ao engolir e ajudam a abrir a boca.'],
    ['infra-hioideos', 'Músculos infra-hióideos', 'Musculi infrahyoidei', 'Esterno-hióideo, esternotireóideo, tireo-hióideo e omo-hióideo, os músculos em fita do pescoço. Abaixam o hioide e a laringe depois da deglutição.'],
    ['pescoco-superficial', 'Músculos superficiais do pescoço', 'Musculi colli superficiales', 'Platisma, lâmina fina sob a pele do pescoço, e esternocleidomastóideo, que gira a cabeça para o lado oposto e flexiona o pescoço.'],
    ['suboccipitais', 'Músculos suboccipitais', 'Musculi suboccipitales', 'Retos posteriores maior e menor e oblíquos superior e inferior da cabeça. Pequenos músculos sob o occipital que estendem e giram a cabeça; delimitam o trígono suboccipital.'],
    ['pre-vertebrais', 'Músculos pré-vertebrais', 'Musculi prevertebrales', 'Longo do pescoço, longo da cabeça e retos anterior e lateral da cabeça, à frente da coluna cervical. Flexionam a cabeça e o pescoço.'],
    ['escalenos', 'Músculos escalenos', 'Musculi scaleni', 'Escalenos anterior, médio e posterior, das vértebras cervicais às duas primeiras costelas. Inclinam o pescoço e elevam as costelas na respiração forçada; o plexo braquial passa entre o anterior e o médio.'],
    ['esplenios', 'Músculos esplênios', 'Musculi splenii', 'Esplênio da cabeça e esplênio do pescoço, faixas na nuca sobre os músculos profundos. Estendem e giram a cabeça e o pescoço.'],
  ];
  return list.map(([id, name, latin, desc], i) => ({ id, name, latin, desc, system: 'musculos', color: tones[i % tones.length], build: () => [] }));
}

const PARTS = [
  // ---------- Pele ----------
  {
    id: 'pele', name: 'Pele', latin: 'Integumentum commune', system: 'pele', color: 0xd9a58b,
    desc: 'Maior órgão do corpo. Protege contra agentes externos, ajuda a regular a temperatura e abriga receptores de tato, dor e pressão.',
    build: () => [
      ellipsoid([0, 1.65, 0.01], 0.115, [0.95, 1.1, 1.05]),
      capsule([0, 1.48, 0], [0, 1.56, 0], 0.05),
      Object.assign(capsule([0, 0.98, 0], [0, 1.36, 0], 0.17), {}),
      capsule([-0.2, 1.44, 0], [0.2, 1.44, 0], 0.06),
      ...both((s) => capsule([s * 0.2, 1.44, 0], [s * 0.245, 1.15, 0], 0.05)),
      ...both((s) => capsule([s * 0.245, 1.15, 0], [s * 0.285, 0.88, 0.03], 0.04)),
      ...both((s) => ellipsoid([s * 0.29, 0.8, 0.03], 0.05, [0.6, 1.3, 0.35])),
      ellipsoid([0, 0.93, 0], 0.17, [1, 0.6, 0.75]),
      ...both((s) => capsule([s * 0.1, 0.9, 0], [s * 0.1, 0.5, 0.01], 0.075)),
      ...both((s) => capsule([s * 0.1, 0.5, 0.01], [s * 0.1, 0.08, -0.01], 0.055)),
      ...both((s) => ellipsoid([s * 0.1, 0.035, 0.05], 0.06, [0.75, 0.45, 1.8])),
    ].map((m, i) => { if (i === 2) m.scale.z = 0.75; return m; }),
  },

  // ---------- Esqueleto ----------
  // crânio: um osso por estrutura (neurocrânio e viscerocrânio); os pares juntam os dois lados
  ...[
    ['osso-frontal', 'Osso frontal', 'Os frontale', 'Osso da testa e do teto das órbitas (neurocrânio, ímpar). Contém os seios frontais e se articula com os parietais pela sutura coronal.'],
    ['osso-parietal', 'Ossos parietais', 'Os parietale', 'Par de ossos que formam o teto e as laterais do crânio (neurocrânio). Unem-se entre si pela sutura sagital, ao frontal pela coronal e ao occipital pela lambdóidea.'],
    ['osso-occipital', 'Osso occipital', 'Os occipitale', 'Osso da nuca e da base posterior do crânio (neurocrânio, ímpar). Tem o forame magno, por onde passa a medula, e os côndilos que se articulam com o atlas.'],
    ['osso-temporal', 'Ossos temporais', 'Os temporale', 'Par de ossos nas laterais e na base do crânio (neurocrânio). Abrigam a orelha média e interna (parte petrosa), o processo mastoide e a fossa da articulação temporomandibular.'],
    ['osso-esfenoide', 'Osso esfenoide', 'Os sphenoidale', 'Osso ímpar em forma de borboleta no centro da base do crânio (neurocrânio). Tem a sela turca, que abriga a hipófise, as asas maiores e menores e os processos pterigoides.'],
    ['osso-etmoide', 'Osso etmoide', 'Os ethmoidale', 'Osso ímpar e leve entre as órbitas (neurocrânio). Forma o teto da cavidade nasal (lâmina crivosa, por onde passam os nervos olfatórios) e contém as células etmoidais.'],
    ['maxila', 'Maxilas', 'Maxilla', 'Par de ossos do maxilar superior (viscerocrânio). Sustentam os dentes superiores e formam parte do palato, do assoalho das órbitas e das paredes do nariz; contêm os seios maxilares.'],
    ['osso-zigomatico', 'Ossos zigomáticos', 'Os zygomaticum', 'Par de ossos das maçãs do rosto (viscerocrânio). Formam a parede lateral das órbitas e, com o temporal, o arco zigomático.'],
    ['osso-nasal', 'Ossos nasais', 'Os nasale', 'Par de pequenos ossos que formam a ponte do nariz (viscerocrânio).'],
    ['osso-lacrimal', 'Ossos lacrimais', 'Os lacrimale', 'Par de ossos pequenos e finos na parede medial da órbita (viscerocrânio). Formam a fossa do saco lacrimal, que drena a lágrima para o nariz.'],
    ['osso-palatino', 'Ossos palatinos', 'Os palatinum', 'Par de ossos em forma de "L" atrás das maxilas (viscerocrânio). Formam a parte posterior do palato duro e parte das paredes do nariz e das órbitas.'],
    ['concha-nasal-inferior', 'Conchas nasais inferiores', 'Concha nasalis inferior', 'Par de lâminas ósseas curvas na parede lateral da cavidade nasal (viscerocrânio). Aquecem e umidificam o ar inspirado.'],
    ['vomer', 'Vômer', 'Vomer', 'Osso ímpar e fino que forma a parte posterior e inferior do septo nasal (viscerocrânio).'],
  ].map(([id, name, latin, desc]) => ({ id, name, latin, desc, system: 'esqueleto', color: 0xe9dfc8, build: () => [] })),
  {
    id: 'mandibula', name: 'Mandíbula', latin: 'Mandibula', system: 'esqueleto', color: 0xe9dfc8,
    desc: 'Único osso móvel do crânio. Articula-se com o osso temporal (articulação temporomandibular) e permite mastigar e falar.',
    build: () => [ellipsoid([0, 1.575, 0.035], 0.065, [1, 0.45, 0.9])],
  },
  // tronco: cada vértebra, par de costelas, cartilagem costal e parte do esterno é uma estrutura própria
  ...TRUNK_BONES(),
  {
    id: 'clavicula', name: 'Clavícula', latin: 'Clavicula', system: 'esqueleto', color: 0xe9dfc8,
    desc: 'Liga o membro superior ao tronco, entre o esterno e a escápula. É um dos ossos mais fraturados do corpo.',
    build: () => both((s) => rod([s * 0.02, 1.46, 0.08], [s * 0.18, 1.48, -0.01], 0.01)),
  },
  {
    id: 'escapula', name: 'Escápula', latin: 'Scapula', system: 'esqueleto', color: 0xe9dfc8,
    desc: 'Osso triangular nas costas, conhecido como omoplata. Articula-se com o úmero e a clavícula e ancora vários músculos do ombro.',
    build: () => both((s) => ellipsoid([s * 0.11, 1.37, -0.1], 0.07, [0.85, 1, 0.12])),
  },
  {
    id: 'umero', name: 'Úmero', latin: 'Humerus', system: 'esqueleto', color: 0xe9dfc8,
    desc: 'Osso do braço, do ombro ao cotovelo. Sua cabeça se encaixa na escápula, formando a articulação do ombro.',
    build: () => both((s) => rod([s * 0.2, 1.45, 0], [s * 0.24, 1.16, 0], 0.02, 0.024)),
  },
  ...LIMB_BONES('superior'),
  {
    id: 'ilio', name: 'Ílio', latin: 'Os ilium', system: 'esqueleto', color: 0xe9dfc8,
    desc: 'Parte superior e mais larga do osso do quadril, com a asa e a crista ilíaca (o "osso da cintura"). Forma a parte de cima do acetábulo e se articula com o sacro. No adulto está fundido ao ísquio e ao púbis.',
    build: pelvis,
  },
  {
    id: 'isquio', name: 'Ísquio', latin: 'Os ischii', system: 'esqueleto', color: 0xe9dfc8,
    desc: 'Parte posterior e inferior do osso do quadril. Seu túber isquiático é o osso em que nos sentamos e dá origem aos músculos posteriores da coxa. No adulto está fundido ao ílio e ao púbis.',
    build: () => [],
  },
  {
    id: 'pubis', name: 'Púbis', latin: 'Os pubis', system: 'esqueleto', color: 0xe9dfc8,
    desc: 'Parte anterior do osso do quadril, com os ramos superior e inferior em volta do forame obturado. Os dois púbis se unem na sínfise púbica. No adulto está fundido ao ílio e ao ísquio.',
    build: () => [],
  },
  {
    id: 'sesamoides-mao', name: 'Ossos sesamoides da mão', latin: 'Ossa sesamoidea manus', system: 'esqueleto', color: 0xe9dfc8,
    desc: 'Dois pequenos ossos na face palmar da cabeça do 1º metacarpal, dentro dos tendões do flexor curto e do adutor do polegar, de cada lado do tendão do flexor longo do polegar. Aumentam a alavanca e protegem os tendões.',
    build: () => [],
  },
  {
    id: 'femur', name: 'Fêmur', latin: 'Femur', system: 'esqueleto', color: 0xe9dfc8,
    desc: 'Osso da coxa e o maior e mais resistente osso do corpo. Liga o quadril ao joelho.',
    build: () => both((s) => rod([s * 0.09, 0.92, 0], [s * 0.1, 0.5, 0.01], 0.026, 0.024)),
  },
  {
    id: 'patela', name: 'Patela', latin: 'Patella', system: 'esqueleto', color: 0xe9dfc8,
    desc: 'Osso sesamoide do joelho (antiga "rótula"), dentro do tendão do quadríceps. Protege a articulação e melhora a alavanca do músculo.',
    build: () => both((s) => ellipsoid([s * 0.1, 0.49, 0.042], 0.025, [1, 1.15, 0.5])),
  },
  ...LIMB_BONES('inferior'),

  // ---------- Músculos ----------
  {
    id: 'peitoral', name: 'Peitoral maior', latin: 'Musculus pectoralis major', system: 'musculos', color: 0xc0453b,
    desc: 'Grande músculo do peito. Aproxima o braço do corpo (adução), gira para dentro e ajuda a levantá-lo para frente.',
    build: () => both((s) => ellipsoid([s * 0.07, 1.38, 0.1], 0.075, [1, 0.6, 0.3])),
  },
  // Os músculos abaixo só existem no modelo real (sem forma provisória).
  {
    id: 'deltoide', name: 'Deltoide', latin: 'Musculus deltoideus', system: 'musculos', color: 0xc0453b,
    desc: 'Dá o contorno arredondado do ombro, com partes clavicular, acromial e espinal. Sua principal ação é afastar o braço do corpo (abdução).',
    build: () => [],
  },
  {
    id: 'biceps', name: 'Bíceps braquial', latin: 'Musculus biceps brachii', system: 'musculos', color: 0xb9473f,
    desc: 'Músculo da frente do braço com duas cabeças (longa e curta). Dobra o cotovelo e gira o antebraço com a palma para cima (supinação).',
    build: () => [],
  },
  {
    id: 'reto-abdome', name: 'Reto do abdome', latin: 'Musculus rectus abdominis', system: 'musculos', color: 0xc0453b,
    desc: 'Músculo vertical da frente do abdome (o "tanquinho"). Flexiona o tronco e ajuda a aumentar a pressão abdominal, como ao tossir ou fazer força.',
    build: () => [],
  },
  {
    id: 'gluteo', name: 'Glúteo máximo', latin: 'Musculus gluteus maximus', system: 'musculos', color: 0xb03d35,
    desc: 'Um dos maiores músculos do corpo. Estende e gira o quadril para fora; essencial para levantar, subir escadas e correr.',
    build: () => [],
  },
  {
    id: 'quadriceps', name: 'Quadríceps femoral', latin: 'Musculus quadriceps femoris', system: 'musculos', color: 0xc85a4a,
    desc: 'Grupo de 4 músculos na frente da coxa: reto femoral e vastos lateral, medial e intermédio. Estende o joelho; fundamental para ficar de pé, andar e chutar.',
    build: () => [],
  },
  {
    id: 'gastrocnemio', name: 'Gastrocnêmio', latin: 'Musculus gastrocnemius', system: 'musculos', color: 0xb5443b,
    desc: 'Músculo da panturrilha com duas cabeças (medial e lateral). Ergue o calcanhar (flexão plantar), permitindo ficar na ponta dos pés e dar impulso ao andar.',
    build: () => [],
  },
  {
    id: 'peitoral-menor', name: 'Peitoral menor', latin: 'Musculus pectoralis minor', system: 'musculos', color: 0xb03d35,
    desc: 'Músculo fino sob o peitoral maior. Puxa a escápula para frente e para baixo e ajuda na respiração forçada.',
    build: () => [],
  },
  {
    id: 'serratil', name: 'Serrátil anterior', latin: 'Musculus serratus anterior', system: 'musculos', color: 0xc85a4a,
    desc: 'Músculo em forma de serra na lateral das costelas. Leva a escápula para frente (como ao dar um soco) e a mantém junto ao tórax.',
    build: () => [],
  },
  {
    id: 'obliquo-externo', name: 'Oblíquo externo do abdome', latin: 'Musculus obliquus externus abdominis', system: 'musculos', color: 0xb9473f,
    desc: 'Maior e mais superficial músculo lateral do abdome. Gira e inclina o tronco e comprime as vísceras abdominais.',
    build: () => [],
  },
  {
    id: 'romboides', name: 'Romboides', latin: 'Musculi rhomboidei', system: 'musculos', color: 0xa8433a,
    desc: 'Romboide maior e menor, entre a coluna e a escápula. Aproximam as escápulas da coluna (retração).',
    build: () => [],
  },
  {
    id: 'levantador-escapula', name: 'Levantador da escápula', latin: 'Musculus levator scapulae', system: 'musculos', color: 0xc0453b,
    desc: 'Músculo do pescoço que eleva a escápula, como ao encolher os ombros. Também inclina o pescoço para o lado.',
    build: () => [],
  },
  {
    id: 'braquial', name: 'Braquial', latin: 'Musculus brachialis', system: 'musculos', color: 0xb5443b,
    desc: 'Fica sob o bíceps, na frente do braço. É o principal flexor do cotovelo, em qualquer posição da mão.',
    build: () => [],
  },
  {
    id: 'coracobraquial', name: 'Coracobraquial', latin: 'Musculus coracobrachialis', system: 'musculos', color: 0xc85a4a,
    desc: 'Músculo pequeno na parte interna do braço. Ajuda a levar o braço para frente e para perto do corpo.',
    build: () => [],
  },
  {
    id: 'psoas', name: 'Psoas maior', latin: 'Musculus psoas major', system: 'musculos', color: 0xb03d35,
    desc: 'Músculo profundo que liga a coluna lombar ao fêmur. É o principal flexor do quadril (levantar a coxa).',
    build: () => [],
  },
  {
    id: 'diafragma', name: 'Diafragma', latin: 'Diaphragma', system: 'musculos', color: 0xc9665a,
    desc: 'Músculo em forma de cúpula que separa o tórax do abdome. É o principal músculo da respiração: ao contrair, puxa o ar para os pulmões.',
    build: () => [],
  },

  ...MORE_MUSCLES(),
  ...NERVES_JOINTS(),
  ...EXTRA_BONES_ORGANS(),

  // ---------- Órgãos ----------
  {
    id: 'encefalo', name: 'Encéfalo', latin: 'Encephalon', system: 'orgaos', color: 0xe3a0a8,
    desc: 'Centro de controle do corpo, dentro do crânio: cérebro, cerebelo e tronco encefálico. Pesa cerca de 1,3 a 1,4 kg num adulto.',
    build: () => [ellipsoid([0, 1.68, -0.005], 0.085, [0.9, 0.8, 1.05])],
  },
  {
    id: 'coracao', name: 'Coração', latin: 'Cor', system: 'orgaos', color: 0xb8302f,
    desc: 'Músculo que bombeia o sangue pelo corpo. Tem 4 câmaras (2 átrios e 2 ventrículos) e bate cerca de 100 mil vezes por dia.',
    build: () => [ellipsoid([0.025, 1.3, 0.04], 0.045, [0.9, 1.1, 0.8])],
  },
  {
    id: 'pulmoes', name: 'Pulmões', latin: 'Pulmones', system: 'orgaos', color: 0xe08a93,
    desc: 'Onde acontece a troca de gases: entra oxigênio e sai gás carbônico. O direito tem 3 lobos e o esquerdo 2, para dar espaço ao coração.',
    build: () => both((s) => ellipsoid([s * 0.075, 1.32, -0.005], 0.058, [0.95, 1.75, 1.1])),
  },
  {
    id: 'bronquios', name: 'Árvore brônquica', latin: 'Arbor bronchialis', system: 'orgaos', color: 0xd9848c,
    desc: 'Rede de tubos que leva o ar da traqueia até o fundo dos pulmões. Os brônquios se dividem em ramos cada vez menores até chegar aos alvéolos.',
    build: () => [],
  },
  {
    id: 'figado', name: 'Fígado', latin: 'Hepar', system: 'orgaos', color: 0x8a3b2c,
    desc: 'Maior glândula do corpo, do lado direito do abdome. Produz a bile, armazena energia e neutraliza substâncias tóxicas.',
    build: () => [ellipsoid([-0.05, 1.17, 0.02], 0.07, [1.35, 0.6, 0.85])],
  },
  {
    id: 'estomago', name: 'Estômago', latin: 'Gaster', system: 'orgaos', color: 0xd99a7a,
    desc: 'Bolsa muscular que recebe o alimento e o mistura com ácido e enzimas, iniciando a digestão das proteínas.',
    build: () => [ellipsoid([0.055, 1.15, 0.03], 0.045, [1.2, 0.9, 0.8])],
  },
  {
    id: 'rins', name: 'Rins', latin: 'Renes', system: 'orgaos', color: 0x9b3a3a,
    desc: 'Dois órgãos em forma de feijão nas costas. Filtram o sangue, eliminam resíduos pela urina e ajudam a controlar a pressão arterial.',
    build: () => both((s) => ellipsoid([s * 0.065, 1.08, -0.055], 0.03, [0.7, 1.25, 0.6])),
  },
  {
    id: 'intestinos', name: 'Intestinos', latin: 'Intestinum', system: 'orgaos', color: 0xe0a98f,
    desc: 'O intestino delgado absorve a maior parte dos nutrientes; o grosso absorve água e forma as fezes.',
    build: () => {
      const m = new THREE.Mesh(new THREE.TorusKnotGeometry(0.055, 0.016, 120, 12, 3, 5));
      m.position.set(0, 1.01, 0.03);
      m.scale.set(1.1, 0.8, 0.6);
      return [m];
    },
  },
  {
    id: 'bexiga', name: 'Bexiga urinária', latin: 'Vesica urinaria', system: 'orgaos', color: 0xd8b26a,
    desc: 'Bolsa muscular na pelve que armazena a urina vinda dos rins até o momento de urinar.',
    build: () => [ellipsoid([0, 0.9, 0.045], 0.028, [1.1, 0.9, 0.9])],
  },
];

// Nomes das regiões (subtítulos da lista) — artérias e veias agora são uma estrutura por vaso,
// carregadas de models/parts-extra.json; estes grupos só organizam a lista.
// Os antigos grupos (vasos, músculos, nervos, articulações) viram subtítulos da lista
export const REGION_LABELS = Object.fromEntries([...VESSELS(), ...PARTS].map((v) => [v.id, v.name]));
// esqueleto: subtítulos "Cabeça" (ossos do crânio juntos) e "Tronco e membros"
const HEAD_BONES = /^(osso-(frontal|parietal|occipital|temporal|esfenoide|etmoide|zigomatico|nasal|lacrimal|palatino)|maxila|concha-nasal-inferior|vomer|mandibula|dentes|hioide|ossiculos)$/;
REGION_LABELS['ossos-cabeca'] = 'Cabeça';
REGION_LABELS['ossos-corpo'] = 'Cinturas, membros e pelve';
Object.assign(REGION_LABELS, { 'coluna-cervical': 'Coluna cervical', 'coluna-toracica': 'Coluna torácica', 'coluna-lombar': 'Coluna lombar', 'sacro-coccix': 'Sacro e cóccix', costelas: 'Costelas e cartilagens costais', esterno: 'Esterno' });
const LIMB_REGION = { clavicula: 'cintura-escapular', escapula: 'cintura-escapular', umero: 'braco-osso', ilio: 'cintura-pelvica', isquio: 'cintura-pelvica', pubis: 'cintura-pelvica', 'sesamoides-mao': 'metacarpo', femur: 'coxa-ossos', patela: 'coxa-ossos' };
for (const p of PARTS) if (p.system === 'esqueleto' && !p.region) p.region = HEAD_BONES.test(p.id) ? 'ossos-cabeca' : LIMB_REGION[p.id] || 'ossos-corpo';
Object.assign(REGION_LABELS, {
  'cintura-escapular': 'Membro superior: cíngulo do membro superior (clavícula e escápula)', 'braco-osso': 'Membro superior: braço (úmero)',
  'antebraco-ossos': 'Membro superior: antebraço (rádio e ulna)', carpo: 'Membro superior: carpo (punho)', metacarpo: 'Membro superior: metacarpo (palma)',
  'falanges-mao': 'Membro superior: falanges da mão', 'cintura-pelvica': 'Membro inferior: osso do quadril (ílio, ísquio e púbis)', 'coxa-ossos': 'Membro inferior: coxa e joelho (fêmur e patela)',
  'perna-ossos': 'Membro inferior: perna (tíbia e fíbula)', tarso: 'Membro inferior: tarso', metatarso: 'Membro inferior: metatarso e sesamoides', 'falanges-pe': 'Membro inferior: falanges do pé',
});
// órgãos da cabeça e sistema nervoso: estruturas separadas, agrupadas por região
Object.assign(REGION_LABELS, {
  'lobo-frontal': 'Encéfalo: lobo frontal', 'lobo-parietal': 'Encéfalo: lobo parietal', 'lobo-temporal': 'Encéfalo: lobo temporal',
  'lobo-occipital': 'Encéfalo: lobo occipital', insula: 'Encéfalo: ínsula', 'sistema-limbico': 'Encéfalo: sistema límbico',
  'substancia-branca': 'Encéfalo: substância branca e comissuras', 'nucleos-da-base': 'Encéfalo: núcleos da base',
  diencefalo: 'Encéfalo: diencéfalo (tálamo e hipotálamo)', ventriculos: 'Encéfalo: ventrículos e plexo corioide',
  'tronco-encefalico': 'Tronco encefálico (mesencéfalo, ponte e bulbo)', cerebelo: 'Cerebelo', 'medula-espinal': 'Medula espinal',
  'aparelho-lacrimal': 'Aparelho lacrimal', orelha: 'Orelha média e interna', 'cavidade-nasal': 'Cavidade nasal',
  'cartilagens-laringe': 'Cartilagens da laringe', 'cartilagens-nariz': 'Cartilagens do nariz',
  'ramos-facial': 'Ramos do nervo facial (VII)', 'orgaos-tronco': 'Tronco (tórax, abdome e pelve)',
});
// músculos do tronco agrupados por região e camada (como no Netter)
Object.assign(REGION_LABELS, {
  'torax-anterior': 'Músculos da parede anterior do tórax (peitorais e serrátil)',
  'torax-parede': 'Diafragma e músculos da parede torácica',
  'abdome-anterolateral': 'Músculos da parede anterolateral do abdome',
  'abdome-posterior': 'Músculos da parede posterior do abdome',
  'dorso-superficial': 'Músculos superficiais do dorso',
  'dorso-intermedio': 'Músculos intermédios do dorso (serráteis posteriores)',
  'eretor-espinha': 'Músculos profundos do dorso: eretor da espinha',
  transversoespinais: 'Músculos profundos do dorso: transversoespinais',
  'dorso-profundo-curtos': 'Músculos profundos do dorso: interespinais, intertransversários e levantadores das costelas',
  'assoalho-pelvico': 'Diafragma da pelve (levantador do ânus, puborretal, coccígeo) e esfíncter externo do ânus',
  perineo: 'Músculos do períneo (bulboesponjoso, isquiocavernoso, transversos e esfíncter da uretra)',
});
// nervos do tronco agrupados por região
Object.assign(REGION_LABELS, {
  'nervo-espinal': 'Medula espinal e nervo espinal (raízes, gânglio, cauda equina, meninges)',
  'ramos-posteriores': 'Ramos posteriores dos nervos espinais (dorso e nuca)',
  'plexo-cervical': 'Plexo cervical: alças, ramos cutâneos e alça cervical',
  'nervo-frenico': 'Nervo frênico (C3–C5)',
  'plexo-braquial': 'Plexo braquial: raízes, troncos, divisões e fascículos',
  'plexo-braquial-ramos': 'Plexo braquial: ramos supraclaviculares e infraclaviculares',
  'nervos-intercostais': 'Nervos intercostais e subcostal (ramos anteriores dos nervos torácicos)',
  'plexo-lombar': 'Plexo lombar: ramos da parede do abdome e da virilha',
  'plexo-sacral': 'Plexo sacral: nervos glúteos, pudendo e cutâneo femoral posterior',
  'tronco-simpatico': 'Sistema nervoso autônomo: tronco simpático, nervos esplâncnicos e plexos',
});
// músculos dos membros agrupados por região e compartimento (como no Netter)
Object.assign(REGION_LABELS, {
  ombro: 'Membro superior: ombro (deltoide e manguito rotador)',
  'braco-anterior': 'Membro superior: braço, compartimento anterior (flexores)',
  'braco-posterior': 'Membro superior: braço, compartimento posterior (extensores)',
  'antebraco-anterior-superficial': 'Membro superior: antebraço anterior, camada superficial',
  'antebraco-anterior-profundo': 'Membro superior: antebraço anterior, camada profunda',
  'antebraco-posterior-superficial': 'Membro superior: antebraço posterior, camada superficial',
  'antebraco-posterior-profundo': 'Membro superior: antebraço posterior, camada profunda',
  mao: 'Membro superior: mão (tênares, hipotênares, lumbricais e interósseos)',
  'regiao-glutea': 'Membro inferior: região glútea (glúteos, tensor da fáscia lata e rotadores laterais)',
  'coxa-anterior': 'Membro inferior: coxa, compartimento anterior',
  'coxa-medial': 'Membro inferior: coxa, compartimento medial (adutores)',
  'coxa-posterior': 'Membro inferior: coxa, compartimento posterior (isquiotibiais)',
  'perna-anterior': 'Membro inferior: perna, compartimento anterior',
  'perna-lateral': 'Membro inferior: perna, compartimento lateral (fibulares)',
  'perna-posterior-superficial': 'Membro inferior: perna posterior, camada superficial (tríceps sural)',
  'perna-posterior-profundo': 'Membro inferior: perna posterior, camada profunda',
  pe: 'Membro inferior: pé',
});
// órgãos do tronco: cada estrutura separada (lobos, segmentos, câmaras, valvas...), a região vira subtítulo
Object.assign(REGION_LABELS, {
  pulmoes: 'Pulmões (lobos)', bronquios: 'Traqueia e árvore brônquica', coracao: 'Coração (câmaras, valvas e músculos papilares)',
  figado: 'Fígado (segmentos hepáticos)', vesicula: 'Vesícula biliar e ducto colédoco', pancreas: 'Pâncreas e ductos pancreáticos',
  esofago: 'Esôfago', estomago: 'Estômago', intestinos: 'Intestinos, tênias e mesocolo', rins: 'Rins e ureteres',
  bexiga: 'Bexiga urinária e uretra', genitais: 'Órgãos genitais masculinos', baco: 'Baço', 'sistema-linfatico': 'Sistema linfático (timo, linfonodos, troncos e ductos linfáticos)', 'nariz-externo': 'Nariz externo',
});
// órgãos que continuam como peça inteira (tórax, abdome e pelve) ganham um subtítulo próprio
for (const p of PARTS) if (p.system === 'orgaos' && !p.region) p.region = 'orgaos-tronco';
// Áreas do corpo: o nível da lista entre a camada e a região, para achar as coisas por onde ficam no corpo
export const BODY_AREAS = [
  ['cabeca', 'Cabeça e pescoço'], ['encefalo', 'Encéfalo e medula espinal'], ['torax', 'Tórax'], ['abdome', 'Abdome'],
  ['pelve', 'Pelve e períneo'], ['dorso', 'Dorso e coluna'], ['membro-superior', 'Membro superior'],
  ['membro-inferior', 'Membro inferior'], ['varias', 'Várias regiões'],
];
const AREA_REGIONS = {
  cabeca: 'arterias-cerebrais carotidas arterias-face arterias-orbita lig-laringe atm suturas lig-craniovertebrais ossos-cabeca lingua faringe epicranio mimica-olho-nariz mimica-boca mastigacao musculos-olho pre-vertebrais escalenos pescoco-superficial supra-hioideos infra-hioideos laringe palato-mole orelha-media nucleos-nervos-cranianos nervos-cranianos ramos-trigemeo ramos-facial partes-vestibulococlear plexo-cervical faringe-laringe glandulas-salivares boca cavidade-nasal cartilagens-nariz cartilagens-laringe aparelho-lacrimal olhos orelha nariz-externo veias-pescoco veias-face seios-durais veias-orbita veias-diploicas-emissarias veias-encefalo',
  encefalo: 'ventriculos nucleos-da-base lobo-occipital substancia-branca lobo-frontal sistema-limbico lobo-temporal lobo-parietal insula diencefalo cerebelo tronco-encefalico medula-espinal nervo-espinal',
  torax: 'arterias-tronco aorta arterias-pulmonares arterias-coronarias articulacoes-costelas costelas esterno torax-parede torax-anterior nervos-intercostais nervo-frenico esofago bronquios pulmoes coracao veias-cardiacas veias-pulmonares veias-cavas veias-tronco',
  abdome: 'arterias-abdominais abdome-posterior abdome-anterolateral plexo-lombar figado vesicula pancreas intestinos estomago rins baco veias-porta-hepaticas veias-renais-gonadais',
  pelve: 'arterias-pelve lig-pelve assoalho-pelvico perineo plexo-sacral bexiga genitais veias-pelve',
  dorso: 'lig-coluna discos-intervertebrais coluna-cervical coluna-toracica coluna-lombar sacro-coccix suboccipitais eretor-espinha transversoespinais dorso-profundo-curtos esplenios dorso-superficial dorso-intermedio ramos-posteriores tronco-simpatico',
  'membro-superior': 'arterias-ombro arterias-membro-superior cotovelo punho-mao ombro articulacoes-clavicula cintura-escapular braco-osso antebraco-ossos carpo metacarpo falanges-mao braco-anterior antebraco-anterior-profundo antebraco-anterior-superficial braco-posterior antebraco-posterior-superficial antebraco-posterior-profundo mao nervo-radial plexo-braquial-ramos nervo-axilar nervo-mediano nervos-cutaneos-mediais nervo-ulnar plexo-braquial nervo-musculocutaneo veias-membro-superior',
  'membro-inferior': 'arterias-membro-inferior quadril tornozelo-pe lig-colaterais-joelho joelho meniscos lig-cruzados cintura-pelvica coxa-ossos perna-ossos tarso metatarso falanges-pe regiao-glutea perna-anterior pe coxa-medial perna-lateral coxa-posterior perna-posterior-superficial perna-posterior-profundo coxa-anterior nervo-femoral nervo-obturatorio nervo-isquiatico nervo-tibial nervo-fibular veias-membro-inferior',
  varias: 'glandulas-endocrinas sistema-linfatico',
};
export const AREA_OF_REGION = {};
for (const [area, list] of Object.entries(AREA_REGIONS)) for (const r of list.split(' ')) AREA_OF_REGION[r] ??= area;
// dentro de uma área, o subtítulo não precisa repetir "Membro superior: ..." ou "Encéfalo: ..."
export const regionShort = (label) => label.replace(/^(Membro (superior|inferior)|Encéfalo): /, '').replace(/^./, (c) => c.toUpperCase());

const SYSTEM_COLORS = { arterias: [0xc8232c], veias: [0x2f5fbf], nervos: [0xe8c33a], articulacoes: [0xb7cdd6],
  musculos: [0xc0453b, 0xb03d35, 0xc85a4a, 0xa8433a, 0xb9473f] }; // tons levemente diferentes separam músculos vizinhos

// extra: { id: [sistema, nome, latim, descrição, região] } vindo de models/parts-extra.json.
// Sistemas presentes no extra usam SÓ os itens individuais (as entradas fixas daquele sistema saem).
export function buildParts(extra = {}) {
  const extraDefs = Object.entries(extra)
    .filter(([, e]) => e[1])
    .map(([id, [system, name, latin, desc, region]], i) => {
      const tones = SYSTEM_COLORS[system] || [0xb0b0b0];
      return { id, system, name, latin, desc, region, color: tones[i % tones.length], build: () => [] };
    });
  const dynamic = new Set(extraDefs.map((d) => d.system));
  // órgãos: o tronco continua em peças inteiras; a cabeça e o sistema nervoso viraram estruturas separadas
  const regions = new Set(extraDefs.map((d) => d.region));
  const PARTIAL = new Set(['orgaos']);
  const REPLACED = new Set(['encefalo']); // virou várias regiões (lobos, cerebelo, tronco...)
  const SKIN_SHELL = new Set(['o-auricle', 'o-external-nose']);
  const keep = (d) => (PARTIAL.has(d.system) ? !regions.has(d.id) && !REPLACED.has(d.id) : !dynamic.has(d.system));
  const shown = new Set(SYSTEMS.map((s) => s.id)); // sistemas fora da lista (pele) não entram
  return [...PARTS.filter(keep), ...extraDefs].filter((d) => shown.has(d.system)).map((def) => {
    const bone = def.system === 'esqueleto';
    // órgãos usam material "físico" (permite a camada úmida/clearcoat)
    const Mat = def.system === 'orgaos' ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
    const material = new Mat({
      color: bone ? 0xcdb48e : def.color, // osso real: marfim levemente amarelado, não branco chapado
      // osso: um pouco menos fosco e menos luz "de ambiente", para a luz direta desenhar o relevo
      roughness: bone ? 0.62 : def.system === 'orgaos' ? 0.42 : def.system === 'musculos' ? 0.55 : 0.6,
      metalness: 0,
      envMapIntensity: bone ? 0.6 : 0.7,
      // nariz e orelha vêm da pele (casca com face de dentro): só a face de fora, senão a de dentro aparece em manchas
      side: SKIN_SHELL.has(def.id) ? THREE.FrontSide : THREE.DoubleSide,
    });
    const group = new THREE.Group();
    group.name = def.id;
    const part = { ...def, group, material, real: false };
    for (const obj of def.build()) {
      group.add(obj);
      obj.traverse((c) => {
        if (c.isMesh) {
          c.material = material;
          c.userData.part = part;
          if (def.system === 'pele') c.renderOrder = 2;
        }
      });
    }
    return part;
  });
}
