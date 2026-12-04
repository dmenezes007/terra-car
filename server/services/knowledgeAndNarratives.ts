import type {KnowledgeArticle, NarrativeStory} from '../domain/types.ts';

const RETRIEVED_AT = '2026-12-04T14:20:00Z';

export const KNOWLEDGE_ARTICLES: KnowledgeArticle[] = [
  {
    id: 'entenda-car',
    category: 'Entenda o CAR',
    title: 'O que é o Cadastro Ambiental Rural (CAR)',
    summary:
      'Registro público eletrônico nacional, obrigatório para todos os imóveis rurais, com finalidade de integrar informações ambientais das propriedades e posses rurais.',
    body: [
      'Instituído pela Lei nº 12.651/2012 (art. 29) e regulamentado pelo Decreto nº 7.830/2012, o Cadastro Ambiental Rural (CAR) é um registro público eletrônico de âmbito nacional voltado ao controle, monitoramento, planejamento ambiental e econômico e ao combate ao desmatamento.',
      'A inscrição no CAR tem natureza declaratória e não constitui título para fins de reconhecimento do direito de propriedade ou posse, tampouco elimina a necessidade de cumprimento do disposto no art. 2º da Lei nº 10.267/2001 (georreferenciamento fundiário junto ao INCRA).',
      'As informações declaradas passam por análise do órgão estadual ou distrital competente (ou análise dinamizada), podendo resultar em pendências, retificações ou homologação para fins de regularização ambiental.',
    ],
    normativeSource: 'Lei nº 12.651/2012 e Decreto nº 7.830/2012',
    legalArticles: 'Art. 29 da Lei nº 12.651/2012; Arts. 2º a 8º do Decreto nº 7.830/2012',
    jurisdiction: 'Federal (Brasil)',
    updatedAt: '2024-07-24',
    officialUrl: 'https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2012/lei/l12651.htm',
    reviewStatus: 'Verificado em texto consolidado',
    limitations:
      'Conteúdo informativo de caráter geral. Não substitui parecer jurídico, análise técnica individualizada ou decisão administrativa do órgão ambiental competente.',
    keywords: ['car', 'sicar', 'cadastro', 'registro', 'declaratorio', 'imovel rural', 'art 29'],
    relatedIds: ['codigo-florestal', 'pra-regularizacao', 'lei-14932-2024'],
  },
  {
    id: 'codigo-florestal',
    category: 'Código Florestal',
    title: 'Lei nº 12.651/2012 — Proteção da Vegetação Nativa',
    summary:
      'Marco legal federal que estabelece normas gerais sobre a proteção da vegetação nativa, Áreas de Preservação Permanente, Reserva Legal, exploração florestal e instrumentos econômicos.',
    body: [
      'A Lei nº 12.651, de 25 de maio de 2012, estabelece normas gerais sobre a proteção da vegetação, áreas de Preservação Permanente e as áreas de Reserva Legal, a exploração florestal, o suprimento de matéria-prima florestal, o controle da origem dos produtos florestais e o controle e prevenção dos incêndios florestais.',
      'O texto legal diferencia regimes jurídicos para áreas rurais consolidadas até 22 de julho de 2008 e estabelece regras escalonadas conforme o tamanho do imóvel em módulos fiscais, reconhecendo a função socioambiental da propriedade rural e a relevância da agricultura familiar.',
    ],
    normativeSource: 'Lei nº 12.651/2012',
    legalArticles: 'Arts. 1º-A, 3º, 4º, 12, 29 e 59 a 68',
    jurisdiction: 'Federal (Brasil)',
    updatedAt: '2024-07-24',
    officialUrl: 'https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2012/lei/l12651.htm',
    reviewStatus: 'Verificado em texto consolidado',
    limitations:
      'Estados e o Distrito Federal possuem competência suplementar para editar normas específicas de regulamentação do PRA.',
    keywords: ['codigo florestal', '12651', 'vegetacao nativa', 'marco legal', '2008', 'modulo fiscal'],
    relatedIds: ['app-conceito', 'reserva-legal', 'area-consolidada'],
  },
  {
    id: 'app-conceito',
    category: 'Áreas de Preservação Permanente',
    title: 'Áreas de Preservação Permanente (APP)',
    summary:
      'Áreas protegidas, cobertas ou não por vegetação nativa, com função ambiental de preservar recursos hídricos, paisagem, estabilidade geológica e biodiversidade.',
    body: [
      'Nos termos do art. 3º, inciso II, da Lei nº 12.651/2012, APP é a área protegida, coberta ou não por vegetação nativa, com a função ambiental de preservar os recursos hídricos, a paisagem, a estabilidade geológica e a biodiversidade, facilitar o fluxo gênico de fauna e flora, proteger o solo e assegurar o bem-estar das populações humanas.',
      'O art. 4º elenca faixas marginais de cursos d’água naturais (de 30m a 500m conforme largura do leito regular), entornos de nascentes e olhos d’água perenes (raio mínimo de 50m), encostas com declividade superior a 45°, topos de morros, restingas fixadoras de dunas e manguezais.',
      'No CAR, os polígonos de hidrografia e APP declarados constituem camada essencial para avaliação de passivos e recomposição no âmbito do PRA.',
    ],
    normativeSource: 'Lei nº 12.651/2012',
    legalArticles: 'Art. 3º, II; Art. 4º; Art. 61-A (áreas consolidadas em APP)',
    jurisdiction: 'Federal (Brasil)',
    updatedAt: '2024-07-24',
    officialUrl: 'https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2012/lei/l12651.htm',
    reviewStatus: 'Verificado em texto consolidado',
    limitations:
      'A delimitação técnica de APP depende de hidrografia em escala compatível e verificação de campo ou imagem de alta resolução; sobreposições automatizadas não constituem autuação.',
    keywords: ['app', 'preservacao permanente', 'nascente', 'rio', 'hidrografia', 'encosta', 'art 4'],
    relatedIds: ['codigo-florestal', 'reserva-legal', 'area-consolidada'],
  },
  {
    id: 'reserva-legal',
    category: 'Reserva Legal',
    title: 'Reserva Legal — Percentuais por Bioma e Regime Legal',
    summary:
      'Área localizada no interior de propriedade ou posse rural destinada a assegurar o uso econômico sustentável dos recursos naturais e a conservação da biodiversidade.',
    body: [
      'De acordo com o art. 12 da Lei nº 12.651/2012, todo imóvel rural deve manter área com cobertura de vegetação nativa, a título de Reserva Legal, observados os seguintes percentuais mínimos em relação à área do imóvel:',
      'Na Amazônia Legal: 80% no imóvel situado em área de florestas; 35% em área de cerrado; e 20% em área de campos gerais. Nas demais regiões do País — incluindo o Estado do Rio de Janeiro (bioma Mata Atlântica) — o percentual mínimo geral é de 20%.',
      'O art. 67 prevê regime diferenciado para imóveis rurais que detinham, em 22 de julho de 2008, área de até 4 módulos fiscais e remanescente de vegetação nativa em percentuais inferiores aos previstos no art. 12.',
    ],
    normativeSource: 'Lei nº 12.651/2012',
    legalArticles: 'Art. 3º, III; Arts. 12 a 24; Art. 67',
    jurisdiction: 'Federal (Brasil)',
    updatedAt: '2024-07-24',
    officialUrl: 'https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2012/lei/l12651.htm',
    reviewStatus: 'Verificado em texto consolidado',
    limitations:
      'A regularidade da Reserva Legal depende de validação pelo órgão ambiental estadual competente e observância das regras de cômputo e compensação.',
    keywords: ['reserva legal', 'rl', '20%', '80%', '35%', 'mata atlantica', 'art 12', 'art 67'],
    relatedIds: ['app-conceito', 'pra-regularizacao', 'entenda-car'],
  },
  {
    id: 'pra-regularizacao',
    category: 'Programa de Regularização Ambiental',
    title: 'Programa de Regularização Ambiental (PRA) e Decreto nº 8.235/2014',
    summary:
      'Conjunto de ações e iniciativas desenvolvidas por produtores e órgãos ambientais visando adequar e promover a regularização ambiental de passivos em APP, Reserva Legal e Áreas de Uso Restrito.',
    body: [
      'O Decreto nº 8.235/2014 estabelece normas gerais complementares aos Programas de Regularização Ambiental dos Estados e do Distrito Federal e institui o Programa Mais Ambiente Brasil.',
      'A inscrição do imóvel rural no CAR é condição obrigatória para a adesão ao PRA. Uma vez identificados passivos ambientais de supressão irregular ocorrida até 22 de julho de 2008, o proprietário ou possuidor pode firmar Termo de Compromisso prevendo recomposição, regeneração natural ou compensação, conforme regulamentação estadual.',
    ],
    normativeSource: 'Lei nº 12.651/2012 e Decreto nº 8.235/2014',
    legalArticles: 'Art. 59 da Lei nº 12.651/2012; Arts. 1º a 12 do Decreto nº 8.235/2014',
    jurisdiction: 'Federal com execução Estadual/Distrital',
    updatedAt: '2024-07-24',
    officialUrl: 'https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2014/decreto/d8235.htm',
    reviewStatus: 'Verificado em texto consolidado',
    limitations:
      'A operacionalização do PRA varia conforme normas estaduais (no Rio de Janeiro, sob competência do INEA/SEAS).',
    keywords: ['pra', 'regularizacao', '8235', 'termo de compromisso', 'passivo', 'recomposicao'],
    relatedIds: ['lei-14932-2024', 'entenda-car', 'area-consolidada'],
  },
  {
    id: 'lei-14932-2024',
    category: 'Regularização ambiental',
    title: 'Lei nº 14.932/2024 — Atualizações de Prazos e Regras do CAR/PRA',
    summary:
      'Norma federal de 2024 que altera dispositivos da Lei nº 12.651/2012 relacionados ao CAR, unificação de cadastros e prazos ligados à adesão ao PRA.',
    body: [
      'A Lei nº 14.932, de 23 de julho de 2024, promoveu atualizações no regime jurídico do Cadastro Ambiental Rural e da adesão ao Programa de Regularização Ambiental, buscando harmonizar obrigações cadastrais e procedimentos de regularização no território nacional.',
      'Consulte sempre o texto oficial consolidado no portal da Presidência da República (Planalto) para verificar a redação vigente e eventuais regulamentações infralegais posteriores.',
    ],
    normativeSource: 'Lei nº 14.932/2024',
    legalArticles: 'Alterações à Lei nº 12.651/2012 e Lei nº 9.393/1996',
    jurisdiction: 'Federal (Brasil)',
    updatedAt: '2024-07-24',
    officialUrl: 'https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2024/lei/L14932.htm',
    reviewStatus: 'Verificado em texto consolidado',
    limitations:
      'Verifique eventual regulamentação posterior e prazos específicos divulgados pelo órgão ambiental estadual.',
    keywords: ['14932', '2024', 'prazo', 'adesao', 'pra', 'atualizacao', 'car'],
    relatedIds: ['pra-regularizacao', 'entenda-car', 'codigo-florestal'],
  },
  {
    id: 'area-consolidada',
    category: 'Áreas consolidadas',
    title: 'Área Rural Consolidada e Remanescentes de Vegetação Nativa',
    summary:
      'Distinção conceitual entre ocupações antrópicas preexistentes a 22 de julho de 2008 e áreas de vegetação nativa remanescente.',
    body: [
      'A Lei nº 12.651/2012 (art. 3º, IV) define área rural consolidada como a área de imóvel rural com ocupação antrópica preexistente a 22 de julho de 2008, com edificações, benfeitorias ou atividades agrossilvipastoris, admitida a adoção do regime de pousio.',
      'Remanescentes de vegetação nativa correspondem às áreas com cobertura vegetal primária ou secundária em estágios de regeneração, fundamentais para a manutenção de serviços ecossistêmicos e cumprimento de Reserva Legal e APP.',
    ],
    normativeSource: 'Lei nº 12.651/2012',
    legalArticles: 'Art. 3º, IV; Arts. 61-A a 68',
    jurisdiction: 'Federal (Brasil)',
    updatedAt: '2024-07-24',
    officialUrl: 'https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2012/lei/l12651.htm',
    reviewStatus: 'Verificado em texto consolidado',
    limitations:
      'A comprovação da consolidação histórica requer evidências cartográficas e imagens de satélite de referência de julho de 2008.',
    keywords: ['area consolidada', 'vegetacao nativa', '2008', 'pousio', 'ocupacao'],
    relatedIds: ['codigo-florestal', 'app-conceito', 'reserva-legal'],
  },
  {
    id: 'metodologia-cartografica',
    category: 'Metodologias',
    title: 'Projeções, Cálculo Geodésico de Área e Sobreposições no CAR',
    summary:
      'Boas práticas geoespaciais aplicadas na Terra CAR: EPSG:4326, cálculo elipsoidal WGS84 e distinção entre área declarada agregada e área geográfica deduplicada.',
    body: [
      'Nunca se deve calcular hectares diretamente a partir de coordenadas em graus decimais (EPSG:4326), pois o comprimento de um grau de longitude varia com a latitude. Na Terra CAR, todos os cálculos espaciais de área utilizam cálculo geodésico sobre elipsoide WGS84 (via Turf.js em modo protótipo e PostGIS ST_Area(geography) ou projeção cônica equivalente de Albers em produção).',
      'Um erro frequente na análise do CAR é somar áreas de polígonos declarados sem deduplicação espacial. Como imóveis declarados podem apresentar sobreposições entre si ou com terras públicas/UCs, a soma simples das áreas declaradas pode ultrapassar a área geográfica total do município. A Terra CAR sempre separa explicitamente área territorial oficial (IBGE), área declarada agregada e área geodésica.',
    ],
    normativeSource: 'Padrões OGC, EPSG:4326 / SIRGAS 2000 (EPSG:4674) e Metodologia Terra CAR',
    legalArticles: 'Especificação técnica geoespacial interna',
    jurisdiction: 'Técnica / Nacional',
    updatedAt: '2026-12-04',
    officialUrl: 'https://www.ibge.gov.br/geociencias/informacoes-sobre-posicionamento-geodesico/sirgas.html',
    reviewStatus: 'Referência técnica oficial',
    limitations:
      'Malhas IBGE com qualidade mínima são adequadas para visualização temática e consultas rápidas; análises fundiárias exigem precisão topográfica oficial.',
    keywords: ['geodesica', 'epsg', '4326', 'sirgas', 'sobreposicao', 'deduplicada', 'hectares', 'cartografia'],
    relatedIds: ['dados-abertos-privacidade', 'entenda-car'],
  },
  {
    id: 'dados-abertos-privacidade',
    category: 'Dados abertos',
    title: 'Transparência Ativa, LGPD e Minimização de Dados Pessoais',
    summary:
      'Por que a Terra CAR democratiza dados ambientais públicos sem coletar ou expor CPF, CNPJ ou dados pessoais de titulares.',
    body: [
      'O Decreto nº 7.830/2012 e a Lei de Acesso à Informação (Lei nº 12.527/2011) garantem publicidade às informações ambientais de interesse coletivo constantes no CAR, preservando simultaneamente dados pessoais protegidos pela Lei Geral de Proteção de Dados (Lei nº 13.709/2018 — LGPD).',
      'Por princípio de Privacy by Design, a Terra CAR não realiza consultas por CPF ou CNPJ, não exige cadastro do cidadão para acesso aos dados públicos e remove automaticamente eventuais atributos pessoais durante importações manuais de arquivos GeoJSON/CSV.',
    ],
    normativeSource: 'Lei nº 12.527/2011 (LAI) e Lei nº 13.709/2018 (LGPD)',
    legalArticles: 'Arts. 3º e 8º da LAI; Art. 6º, III (Necessidade) da LGPD',
    jurisdiction: 'Federal (Brasil)',
    updatedAt: '2026-12-04',
    officialUrl: 'https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm',
    reviewStatus: 'Verificado em texto consolidado',
    limitations:
      'O acesso a dados restritos de gestão interna requer futura camada autenticada com controle de perfil e base legal institucional.',
    keywords: ['lgpd', 'privacidade', 'dados abertos', 'lai', 'cpf', 'cnpj', 'transparencia'],
    relatedIds: ['entenda-car', 'metodologia-cartografica'],
  },
  {
    id: 'glossario-essencial',
    category: 'Glossário',
    title: 'Glossário Territorial e Ambiental (IRU, AST, PCT, MF, MVT, PMTiles)',
    summary:
      'Definições rápidas dos principais termos cadastrais, jurídicos e de engenharia geoespacial presentes na plataforma.',
    body: [
      'IRU (Imóvel Rural): propriedade ou posse rural privada cadastrada no CAR. AST (Assentamento da Reforma Agrária): perímetro de projeto de assentamento. PCT (Território de Povos e Comunidades Tradicionais): área de uso coletivo reconhecida.',
      'Módulo Fiscal (MF): unidade de medida agrária em hectares fixada pelo INCRA para cada município (varia de 5 a 110 ha no Brasil).',
      'MVT / PMTiles / GeoParquet: formatos abertos modernos de entrega geoespacial que permitem transferir apenas os recortes e atributos necessários ao navegador, reduzindo drasticamente tráfego de rede e processamento operacional.',
    ],
    normativeSource: 'Manual Técnico do SICAR / INCRA / Especificações OGC',
    legalArticles: 'Terminologia oficial de referência',
    jurisdiction: 'Nacional / Padrões Abertos',
    updatedAt: '2026-12-04',
    officialUrl: 'https://www.car.gov.br/',
    reviewStatus: 'Referência técnica oficial',
    limitations: 'Resumo operacional para consulta rápida.',
    keywords: ['glossario', 'iru', 'ast', 'pct', 'modulo fiscal', 'mvt', 'pmtiles', 'geoparquet'],
    relatedIds: ['entenda-car', 'metodologia-cartografica'],
  },
];

export function searchKnowledge(query?: string, category?: string): KnowledgeArticle[] {
  let results = [...KNOWLEDGE_ARTICLES];
  if (category && category !== 'Todas') {
    results = results.filter((a) => a.category.toLowerCase() === category.toLowerCase());
  }
  if (query && query.trim().length > 0) {
    const terms = query
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .split(/\s+/)
      .filter(Boolean);

    results = results.filter((article) => {
      const haystack = [
        article.title,
        article.summary,
        article.category,
        article.normativeSource,
        article.legalArticles,
        ...article.keywords,
        ...article.body,
      ]
        .join(' ')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');

      return terms.every((t) => haystack.includes(t));
    });
  }
  return results;
}

export const NARRATIVE_STORIES: NarrativeStory[] = [
  {
    id: 'brasil-todas-dimensoes',
    slug: 'o-brasil-em-todas-as-dimensoes',
    title: 'O Brasil em todas as suas dimensões',
    subtitle:
      'Como a escala continental do território brasileiro exige infraestrutura aberta, granular e transparente para democratizar os dados ambientais.',
    readingTimeMin: 4,
    updatedAt: '2026-12-04',
    category: 'Território e Escala',
    provenance: {
      institution: 'IBGE (Malhas v3, Censo Agro 2017, PAM 2023) + Síntese Editorial Terra CAR',
      dataset: 'Recorte Nacional (27 UFs) e Piloto Estadual (92 municípios do Rio de Janeiro)',
      referenceDate: '2017–2023',
      retrievedAt: RETRIEVED_AT,
      version: 'v1.0',
      license: 'Apache 2.0 / Dados Abertos IBGE',
      methodology: 'Narrativa orientada por dados oficiais verificados via API IBGE.',
      transformations: ['Agregação nacional e estadual com cálculo geodésico WGS84'],
      limitations: ['Polígonos individuais do CAR dependem de importação manual ou credenciamento Conecta gov.br.'],
      status: 'Dado oficial',
      officialUrl: 'https://servicodados.ibge.gov.br/',
    },
    chapters: [
      {
        id: 'ch-1',
        index: '01',
        title: 'Um continente distribuído em seis biomas e 5.570 municípios',
        body: 'Com mais de 851 milhões de hectares de extensão oficial (IBGE), o Brasil concentra uma das maiores diversidades ecológicas e fundiárias do planeta. Consultar dados ambientais nessa escala sem filtros granulares obriga cidadãos, pesquisadores e gestores a baixar gigabytes de arquivos fechados para responder perguntas simples.',
        highlightMetric: {
          label: 'Unidades da Federação integradas via API IBGE',
          value: '27 UFs · 5 Regiões',
          source: 'IBGE Localidades & Malhas v3',
          status: 'Dado oficial',
        },
        mapView: {center: [-52.0, -14.5], zoom: 3.4, focusLayer: 'br-ufs'},
        illustration: 'territorial-layers',
        altText: 'Ilustração isométrica de camadas territoriais brasileiras sobrepostas.',
        reference: 'IBGE — Divisão Territorial Brasileira e Malha Municipal Digital.',
      },
      {
        id: 'ch-2',
        index: '02',
        title: 'O território-piloto: Estado do Rio de Janeiro na Mata Atlântica',
        body: 'Para comprovar eficiência computacional com rigor, a Terra CAR inicia seu recorte granular nos 92 municípios do Estado do Rio de Janeiro — território integralmente inserido no bioma Mata Atlântica, onde relevo acidentado, bacias hidrográficas estratégicas e pequenas propriedades tornam a precisão cartográfica decisiva.',
        highlightMetric: {
          label: 'Municípios do piloto com malha oficial e séries históricas',
          value: '92 municípios (RJ)',
          source: 'IBGE Malhas v3 + Censo Agro 2017 + PAM 2015–2023',
          status: 'Dado oficial',
        },
        mapView: {center: [-42.85, -22.25], zoom: 7.4, focusLayer: 'rj-municipios'},
        illustration: 'satellite-scan',
        altText: 'Ilustração de satélite escaneando faixas da Mata Atlântica fluminense.',
        reference: 'IBGE — Malha Municipal do Estado do Rio de Janeiro (Código UF 33).',
      },
      {
        id: 'ch-3',
        index: '03',
        title: 'Do download monolítico à consulta territorial inteligente',
        body: 'Em vez de transferir arquivos estaduais integrais a cada acesso, a arquitetura do Núcleo da Terra CAR combina índices espaciais, projeção seletiva de colunas, cache com ETag e recorte por bounding box — reduzindo drasticamente o tráfego de dados e democratizando o acesso até em conexões móveis.',
        highlightMetric: {
          label: 'Estratégia arquitetural verificável',
          value: 'Laboratório de Desempenho ao vivo',
          source: 'Módulo Monitor / Dados — Terra CAR',
          status: 'Dado derivado',
        },
        mapView: {center: [-43.17, -22.51], zoom: 9.6, focusLayer: 'rj-municipios', highlightId: 'mun-3303906'},
        illustration: 'seed-network',
        altText: 'Ilustração de dados territoriais distribuídos em rede aberta.',
        reference: 'Desafio 3 do InovaCAR — Enap e instituições parceiras.',
      },
    ],
  },
  {
    id: 'declaracao-a-regularizacao',
    slug: 'da-declaracao-a-regularizacao',
    title: 'Da declaração à regularização',
    subtitle:
      'O percurso legal previsto no Código Florestal: inscrição declaratória, análise técnica, retificação e adesão ao Programa de Regularização Ambiental.',
    readingTimeMin: 3,
    updatedAt: '2026-12-04',
    category: 'Regulação Ambiental',
    provenance: {
      institution: 'Legislação Federal Consolidada (Lei nº 12.651/2012, Decretos nº 7.830/2012 e 8.235/2014)',
      dataset: 'Fluxo normativo da regularização ambiental rural',
      referenceDate: '2024',
      retrievedAt: RETRIEVED_AT,
      version: 'Atualizado pela Lei nº 14.932/2024',
      license: 'Domínio Público (Legislação Federal)',
      methodology: 'Síntese jurídica determinística baseada em textos legais oficiais.',
      transformations: [],
      limitations: ['Não substitui análise administrativa do órgão ambiental competente.'],
      status: 'Dado oficial',
      officialUrl: 'https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2012/lei/l12651.htm',
    },
    chapters: [
      {
        id: 'reg-1',
        index: '01',
        title: 'Inscrição declaratória: o ponto de partida',
        body: 'Todo imóvel rural deve ser inscrito no CAR mediante declaração georreferenciada do perímetro, das Áreas de Preservação Permanente, da Reserva Legal, dos remanescentes de vegetação nativa e das áreas consolidadas. A inscrição é o primeiro passo — não é título de propriedade nem certidão automática de regularidade.',
        mapView: {center: [-42.53, -22.28], zoom: 9.2, focusLayer: 'rj-municipios', highlightId: 'mun-3303401'},
        illustration: 'regularization-flow',
        altText: 'Diagrama vetorial do fluxo da inscrição declaratória à análise.',
        reference: 'Art. 29 da Lei nº 12.651/2012.',
      },
      {
        id: 'reg-2',
        index: '02',
        title: 'Análise, validação e tratamento de sobreposições',
        body: 'Sobreposições geométricas entre declarações ou divergências em relação a bases hidrográficas são tratadas na etapa de análise pelo órgão estadual competente. Por rigor técnico e jurídico, alertas ou sobreposições cartográficas nunca devem ser tratados automaticamente como comprovação de infração.',
        mapView: {center: [-41.32, -21.75], zoom: 8.8, focusLayer: 'rj-municipios', highlightId: 'mun-3301009'},
        illustration: 'territorial-layers',
        altText: 'Camadas de análise geométrica e ambiental.',
        reference: 'Decreto nº 7.830/2012 e Decreto nº 8.235/2014.',
      },
      {
        id: 'reg-3',
        index: '03',
        title: 'Adesão ao PRA e recomposição sustentável',
        body: 'Quando identificados passivos anteriores a 22 de julho de 2008, o produtor pode aderir ao Programa de Regularização Ambiental (PRA), pactuando recomposição, regeneração natural ou compensação com segurança jurídica e apoio técnico.',
        mapView: {center: [-44.44, -22.46], zoom: 9.4, focusLayer: 'rj-municipios', highlightId: 'mun-3304201'},
        illustration: 'seed-network',
        altText: 'Ilustração de regeneração ambiental conectada a dados abertos.',
        reference: 'Art. 59 da Lei nº 12.651/2012 e Lei nº 14.932/2024.',
      },
    ],
  },
  {
    id: 'camadas-invisiveis-terra',
    slug: 'as-camadas-invisiveis-da-terra',
    title: 'As camadas invisíveis da terra',
    subtitle:
      'Solo, água, vegetação nativa, limites administrativos e cadastro ambiental: como cada camada revela uma dimensão distinta do mesmo território.',
    readingTimeMin: 3,
    updatedAt: '2026-12-04',
    category: 'Cartografia e Ciência',
    provenance: {
      institution: 'IBGE + INPE TerraBrasilis + Metodologia Cartográfica Terra CAR',
      dataset: 'Integração multicamada aberta',
      referenceDate: '2023–2026',
      retrievedAt: RETRIEVED_AT,
      version: 'v1.0',
      license: 'Dados Abertos / CC BY-SA 4.0',
      methodology: 'Sobreposição cartográfica com separação rigorosa de proveniência e escala.',
      transformations: ['Projeção EPSG:4326 e cálculo geodésico WGS84'],
      limitations: ['Camadas vetoriais oficiais do SICAR exigem importação oficial ou credenciais institucionais.'],
      status: 'Dado derivado',
      officialUrl: 'https://terrabrasilis.dpi.inpe.br/',
    },
    chapters: [
      {
        id: 'cam-1',
        index: '01',
        title: 'Limites administrativos e chave única IBGE',
        body: 'Toda interoperabilidade territorial começa por um identificador comum. A Terra CAR adota o código oficial de 7 dígitos do IBGE como espinha dorsal para cruzar estatísticas censitárias, séries agrícolas e recortes ambientais sem ambiguidade nominal.',
        mapView: {center: [-43.2, -22.4], zoom: 7.6, focusLayer: 'rj-municipios'},
        illustration: 'territorial-layers',
        altText: 'Camadas cartográficas integradas por código IBGE.',
        reference: 'IBGE — Código de Municípios da Divisão Territorial Brasileira.',
      },
      {
        id: 'cam-2',
        index: '02',
        title: 'Monitoramento orbital e distinção entre alerta e consolidado',
        body: 'Serviços abertos como o INPE TerraBrasilis oferecem camadas de monitoramento (PRODES consolidado anual e DETER alertas rápidos). A arquitetura de conectores da Terra CAR preserva explicitamente a diferença metodológica entre estimativas, alertas e dados consolidados.',
        mapView: {center: [-55.0, -9.0], zoom: 4.3, focusLayer: 'br-ufs'},
        illustration: 'satellite-scan',
        altText: 'Ilustração de sensoriamento remoto sobre biomas.',
        reference: 'INPE — TerraBrasilis OGC WMS.',
      },
    ],
  },
  {
    id: 'dados-que-transformam',
    slug: 'dados-que-transformam',
    title: 'Dados que transformam',
    subtitle:
      'Como APIs abertas, exportação seletiva e proveniência explícita potencializam pesquisa científica, políticas públicas e governança ambiental.',
    readingTimeMin: 3,
    updatedAt: '2026-12-04',
    category: 'Inovação Pública',
    provenance: {
      institution: 'Terra CAR — Arquitetura Aberta (InovaCAR Desafio 3)',
      dataset: 'Especificação OpenAPI 3.1 e Laboratório de Desempenho',
      referenceDate: '2026',
      retrievedAt: RETRIEVED_AT,
      version: 'v1.0',
      license: 'Apache 2.0',
      methodology: 'Acesso aberto sem cadastro obrigatório, com rastreabilidade completa de fontes.',
      transformations: [],
      limitations: ['Métricas de redução de volume são medidas em tempo real no Laboratório de Desempenho da instância.'],
      status: 'Dado derivado',
      officialUrl: 'https://www.gov.br/car/pt-br',
    },
    chapters: [
      {
        id: 'dat-1',
        index: '01',
        title: 'Acesso sem fricção burocrática e custo operacional reduzido',
        body: 'Ao oferecer consultas granulares via interface visual e API REST documentada em OpenAPI 3.1, universidades, prefeituras, cooperativas e jornalistas acessam exatamente o município e as variáveis de que precisam — em segundos, no celular ou no computador, sem cadastro obrigatório.',
        mapView: {center: [-42.85, -22.25], zoom: 7.4, focusLayer: 'rj-municipios'},
        illustration: 'seed-network',
        altText: 'Rede aberta de dados territoriais acessíveis.',
        reference: 'Terra CAR OpenAPI 3.1 (/api/v1/openapi.json).',
      },
      {
        id: 'dat-2',
        index: '02',
        title: 'Rastreabilidade e auditabilidade em cada número',
        body: 'Cada indicador, gráfico e exportação gerada pela Terra CAR carrega instituição de origem, data de referência, método de cálculo e limitações interpretativas. Transparência metodológica é o alicerce da confiança pública.',
        mapView: {center: [-47.9, -15.8], zoom: 4.0, focusLayer: 'br-ufs'},
        illustration: 'regularization-flow',
        altText: 'Fluxo auditável de proveniência de dados.',
        reference: 'Princípios de Dados Abertos e Transparência Metodológica.',
      },
    ],
  },
];
