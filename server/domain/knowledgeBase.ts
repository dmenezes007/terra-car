import type { RegulatoryEntry } from '../../src/types/terracar.ts';

export const REGULATORY_KNOWLEDGE: RegulatoryEntry[] = [
  {
    id: 'car-definicao',
    topic: 'Entenda o CAR',
    title: 'Natureza jurídica e finalidade do Cadastro Ambiental Rural (CAR)',
    summary:
      'Registro público eletrônico nacional, obrigatório para todos os imóveis rurais, com finalidade de integrar informações ambientais das propriedades e posses rurais.',
    body: 'Instituído pelo art. 29 da Lei nº 12.651/2012 (Código Florestal), o CAR compõe base de dados estratégica para controle, monitoramento, planejamento ambiental e econômico e combate ao desmatamento. A inscrição no CAR possui natureza declaratória e não constitui título para fins de reconhecimento do direito de propriedade ou posse, tampouco elimina a necessidade de cumprimento do disposto no art. 2º da Lei nº 10.267/2001 (georreferenciamento fundiário junto ao INCRA).',
    keywords: ['car', 'cadastro ambiental rural', 'declaratório', 'propriedade', 'posse', 'sicar', 'lei 12651'],
    officialSource: 'Presidência da República — Casa Civil (Planalto)',
    legalProvision: 'Lei nº 12.651/2012, art. 29, caput e § 2º',
    jurisdiction: 'Federal',
    referenceDate: '2012-05-25',
    lastRevision: '2026-12-29',
    officialUrl: 'https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2012/lei/l12651.htm',
    reviewStatus: 'Verificado contra texto legal vigente',
    limitations:
      'Conteúdo informativo de referência; não substitui análise jurídica ou técnica individualizada nem decisão administrativa de órgão ambiental competente.',
    crossReferences: ['sicar-decreto-7830', 'regularizacao-pra', 'lei-14932-prazos'],
  },
  {
    id: 'sicar-decreto-7830',
    topic: 'Código Florestal',
    title: 'Sistema de Cadastro Ambiental Rural (SICAR) e dados públicos',
    summary:
      'Regulamenta o SICAR, define a estrutura de recebimento, gerenciamento e integração de dados do CAR e estabelece o caráter público das informações ambientais georreferenciadas.',
    body: 'O Decreto nº 7.830/2012 dispõe sobre o Sistema de Cadastro Ambiental Rural (SICAR) e estabelece normas gerais para os Programas de Regularização Ambiental (PRA). Define as informações declaratórias mínimas exigidas na inscrição — perímetro do imóvel, remanescentes de vegetação nativa, Áreas de Preservação Permanente (APP), áreas de uso restrito, áreas consolidadas e localização da Reserva Legal — preservando a proteção legal aplicável a dados pessoais dos declarantes.',
    keywords: ['sicar', 'decreto 7830', 'dados públicos', 'perímetro', 'imóvel rural', 'temas ambientais'],
    officialSource: 'Presidência da República — Casa Civil (Planalto)',
    legalProvision: 'Decreto nº 7.830/2012, arts. 2º a 12',
    jurisdiction: 'Federal',
    referenceDate: '2012-10-17',
    lastRevision: '2026-12-29',
    officialUrl: 'https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2012/decreto/d7830.htm',
    reviewStatus: 'Verificado contra texto legal vigente',
    limitations:
      'Regulamentações estaduais podem estabelecer procedimentos complementares de análise e retificação junto aos órgãos ambientais estaduais.',
    crossReferences: ['car-definicao', 'dados-abertos-lgpd', 'regularizacao-pra'],
  },
  {
    id: 'app-conceito',
    topic: 'Áreas de Preservação Permanente',
    title: 'Áreas de Preservação Permanente (APP) e faixas marginais',
    summary:
      'Área protegida, coberta ou não por vegetação nativa, com função ambiental de preservar recursos hídricos, paisagem, estabilidade geológica e biodiversidade.',
    body: 'Conforme o art. 3º, inciso II, e o art. 4º da Lei nº 12.651/2012, consideram-se APP em zonas rurais ou urbanas as faixas marginais de cursos d’água naturais perenes e intermitentes (de 30 m a 500 m conforme a largura do curso d’água), entorno de nascentes e olhos d’água perenes (raio mínimo de 50 m), entorno de lagos e lagoas naturais, encostas com declividade superior a 45°, restingas fixadoras de dunas ou estabilizadoras de mangues, manguezais, bordas de tabuleiros e topos de morros que atendam aos critérios legais. Regras específicas de recomposição para áreas consolidadas até 22 de julho de 2008 constam no art. 61-A.',
    keywords: ['app', 'preservação permanente', 'rios', 'nascentes', 'hidrografia', 'faixa marginal', 'encosta', 'art 4'],
    officialSource: 'Presidência da República — Casa Civil (Planalto)',
    legalProvision: 'Lei nº 12.651/2012, arts. 3º (II), 4º e 61-A',
    jurisdiction: 'Federal',
    referenceDate: '2012-05-25',
    lastRevision: '2026-12-29',
    officialUrl: 'https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2012/lei/l12651.htm',
    reviewStatus: 'Verificado contra texto legal vigente',
    limitations:
      'A delimitação técnica de APP depende de base hidrográfica e altimétrica em escala compatível e análise pelo órgão ambiental competente; o Terra CAR não certifica conformidade de APP.',
    crossReferences: ['area-consolidada', 'vegetacao-nativa'],
  },
  {
    id: 'reserva-legal',
    topic: 'Reserva Legal',
    title: 'Percentuais mínimos e função da Reserva Legal por bioma',
    summary:
      'Área localizada no interior de uma propriedade ou posse rural destinada a assegurar o uso econômico sustentável dos recursos naturais e a conservação da biodiversidade.',
    body: 'O art. 12 da Lei nº 12.651/2012 determina que todo imóvel rural deve manter área com cobertura de vegetação nativa, a título de Reserva Legal, observados os seguintes percentuais mínimos em relação à área do imóvel: I — na Amazônia Legal: 80% em área de florestas, 35% em área de cerrado e 20% em área de campos gerais; II — nas demais regiões do País (incluindo o Estado do Rio de Janeiro, inserido no bioma Mata Atlântica): 20%. Imóveis com até 4 módulos fiscais em 22 de julho de 2008 possuem regime específico previsto no art. 67.',
    keywords: ['reserva legal', 'bioma', 'amazônia', 'cerrado', 'mata atlântica', '20%', '80%', 'art 12', 'art 67'],
    officialSource: 'Presidência da República — Casa Civil (Planalto)',
    legalProvision: 'Lei nº 12.651/2012, arts. 3º (III), 12 e 67',
    jurisdiction: 'Federal',
    referenceDate: '2012-05-25',
    lastRevision: '2026-12-29',
    officialUrl: 'https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2012/lei/l12651.htm',
    reviewStatus: 'Verificado contra texto legal vigente',
    limitations:
      'O cômputo de APP no cálculo de Reserva Legal e eventuais mecanismos de compensação dependem de verificação dos requisitos legais do art. 15 e do art. 66.',
    crossReferences: ['app-conceito', 'vegetacao-nativa', 'modulo-fiscal'],
  },
  {
    id: 'vegetacao-nativa',
    topic: 'Vegetação nativa',
    title: 'Remanescentes de vegetação nativa no contexto do CAR',
    summary:
      'Cobertura vegetal original ou em regeneração natural pertencente aos ecossistemas brasileiros, mapeada no CAR como camada ambiental estruturante.',
    body: 'A declaração de remanescentes de vegetação nativa no CAR permite identificar a cobertura florestal e campestre existente no imóvel rural, servindo de subsídio para a delimitação da Reserva Legal, identificação de excedentes passíveis de Cota de Reserva Ambiental (CRA) e monitoramento de regeneração. A cobertura declarada no CAR deve ser distinguida de mapeamentos independentes por sensoriamento remoto (como PRODES/INPE e MapBiomas), que possuem metodologias, escalas e datas de referência próprias.',
    keywords: ['vegetação nativa', 'remanescente', 'floresta', 'biomas', 'cra', 'regeneração'],
    officialSource: 'Lei nº 12.651/2012 e documentação metodológica SICAR',
    legalProvision: 'Lei nº 12.651/2012, arts. 29 e 44',
    jurisdiction: 'Federal',
    referenceDate: '2012-05-25',
    lastRevision: '2026-12-29',
    officialUrl: 'https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2012/lei/l12651.htm',
    reviewStatus: 'Verificado contra texto legal vigente',
    limitations:
      'Dados declarados de vegetação nativa refletem a interpretação vetorial do declarante na data da inscrição ou retificação, sujeita à análise do órgão ambiental.',
    crossReferences: ['reserva-legal', 'metodologia-deduplicacao'],
  },
  {
    id: 'area-consolidada',
    topic: 'Áreas consolidadas',
    title: 'Área rural consolidada e o marco temporal de 22 de julho de 2008',
    summary:
      'Área de imóvel rural com ocupação antrópica preexistente a 22 de julho de 2008, com edificações, benfeitorias ou atividades agrossilvipastoris.',
    body: 'Definida no art. 3º, inciso IV, da Lei nº 12.651/2012, a área rural consolidada estabelece o marco temporal legal para aplicação das regras transitórias de continuidade de atividades agrossilvipastoris, ecoturismo e turismo rural, bem como para a definição de faixas de recomposição em APP (art. 61-A) proporcionais ao tamanho do imóvel em módulos fiscais.',
    keywords: ['área consolidada', '2008', 'marco temporal', 'agrossilvipastoril', 'recomposição', 'art 61-a'],
    officialSource: 'Presidência da República — Casa Civil (Planalto)',
    legalProvision: 'Lei nº 12.651/2012, arts. 3º (IV) e 61-A',
    jurisdiction: 'Federal',
    referenceDate: '2012-05-25',
    lastRevision: '2026-12-29',
    officialUrl: 'https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2012/lei/l12651.htm',
    reviewStatus: 'Verificado contra texto legal vigente',
    limitations:
      'A caracterização efetiva de área consolidada depende de comprovação técnica e validação pelo órgão estadual competente no processo de análise do CAR.',
    crossReferences: ['app-conceito', 'regularizacao-pra'],
  },
  {
    id: 'regularizacao-pra',
    topic: 'Programa de Regularização Ambiental',
    title: 'Programa de Regularização Ambiental (PRA) e Termo de Compromisso',
    summary:
      'Conjunto de ações ou iniciativas a serem desenvolvidas por proprietários e posseiros rurais para adequar e promover a regularização ambiental.',
    body: 'Previsto no art. 59 da Lei nº 12.651/2012 e regulamentado pelos Decretos nº 7.830/2012 e nº 8.235/2014, o PRA é implementado pelos Estados e pelo Distrito Federal. A inscrição no CAR é condição obrigatória para a adesão ao PRA, que se formaliza mediante assinatura de Termo de Compromisso contemplando obrigações de recomposição, regeneração ou compensação de passivos ambientais identificados na análise do cadastro.',
    keywords: ['pra', 'regularização ambiental', 'termo de compromisso', 'decreto 8235', 'passivo ambiental', 'art 59'],
    officialSource: 'Presidência da República — Casa Civil (Planalto)',
    legalProvision: 'Lei nº 12.651/2012, art. 59; Decreto nº 8.235/2014',
    jurisdiction: 'Federal',
    referenceDate: '2014-05-05',
    lastRevision: '2026-12-29',
    officialUrl: 'https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2014/decreto/d8235.htm',
    reviewStatus: 'Verificado contra texto legal vigente',
    limitations:
      'Cada unidade federativa regulamenta fluxos, prazos operacionais e instrumentos específicos do seu PRA estadual (no RJ, sob competência do INEA).',
    crossReferences: ['lei-14932-prazos', 'sicar-decreto-7830'],
  },
  {
    id: 'lei-14932-prazos',
    topic: 'Regularização ambiental',
    title: 'Atualizações da Lei nº 14.932/2024 sobre inscrição no CAR e adesão ao PRA',
    summary:
      'Altera dispositivos da Lei nº 12.651/2012 referentes aos prazos de inscrição no CAR para fins de adesão ao PRA e benefícios previstos na norma.',
    body: 'A Lei nº 14.932, de 23 de julho de 2024, atualizou o art. 29 da Lei nº 12.651/2012 quanto aos prazos e condições para requerimento de adesão ao Programa de Regularização Ambiental (PRA) após a notificação do órgão competente sobre a análise do CAR, diferenciando imóveis acima de 4 módulos fiscais e imóveis de até 4 módulos fiscais. Recomenda-se consultar sempre o texto consolidado vigente no Portal da Legislação do Planalto.',
    keywords: ['lei 14932', '2024', 'prazo', 'adesão pra', 'módulos fiscais', 'atualização legal'],
    officialSource: 'Presidência da República — Casa Civil (Planalto)',
    legalProvision: 'Lei nº 14.932/2024 (altera a Lei nº 12.651/2012)',
    jurisdiction: 'Federal',
    referenceDate: '2024-07-23',
    lastRevision: '2026-12-29',
    officialUrl: 'https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2024/lei/l14932.htm',
    reviewStatus: 'Verificado contra texto legal vigente',
    limitations:
      'Verifique eventuais alterações legislativas ou decisões judiciais posteriores à data de revisão registrada.',
    crossReferences: ['car-definicao', 'regularizacao-pra'],
  },
  {
    id: 'dados-abertos-lgpd',
    topic: 'Dados abertos',
    title: 'Transparência ambiental, Lei de Acesso à Informação e proteção de dados (LGPD)',
    summary:
      'Conciliação entre a publicidade dos dados ambientais georreferenciados e a minimização de dados pessoais conforme a Lei nº 13.709/2018.',
    body: 'A publicidade das camadas geoespaciais ambientais e estatísticas territoriais decorre da Lei nº 12.527/2011 (LAI) e da legislação ambiental. Simultaneamente, o Terra CAR aplica o princípio da minimização de dados previsto na Lei nº 13.709/2018 (LGPD): a plataforma não coleta, armazena nem exibe CPF, CNPJ, nomes de proprietários ou dados pessoais sensíveis em suas consultas públicas.',
    keywords: ['dados abertos', 'lai', 'lgpd', 'privacidade', 'cpf', 'cnpj', 'transparência'],
    officialSource: 'Lei nº 12.527/2011 (LAI) e Lei nº 13.709/2018 (LGPD)',
    legalProvision: 'Lei nº 12.527/2011; Lei nº 13.709/2018, art. 6º (III)',
    jurisdiction: 'Federal',
    referenceDate: '2018-08-14',
    lastRevision: '2026-12-29',
    officialUrl: 'https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm',
    reviewStatus: 'Verificado contra texto legal vigente',
    limitations:
      'Integração futura com APIs institucionais restritas do Conecta gov.br exigirá controle de acesso baseado em papéis (RBAC) e base legal específica.',
    crossReferences: ['sicar-decreto-7830'],
  },
  {
    id: 'cartografia-crs',
    topic: 'Cartografia',
    title: 'Sistemas de Referência (EPSG:4326, SIRGAS 2000) e cálculo geodésico de área',
    summary:
      'Padronização de coordenadas geográficas no intercâmbio GeoJSON e cálculo de hectares com correção esférica/elipsoidal.',
    body: 'O intercâmbio vetorial em GeoJSON (RFC 7946) utiliza coordenadas geográficas em graus decimais (EPSG:4326 / WGS 84, praticamente equivalente ao SIRGAS 2000 em escalas regionais), enquanto a renderização cartográfica em tela utiliza projeção Web Mercator (EPSG:3857). O cálculo de área em hectares nunca deve ser executado diretamente em graus quadrados: o Terra CAR utiliza áreas oficiais geodésicas fornecidas pelo IBGE (km² × 100 = ha) e fórmulas de excesso esférico sobre o raio médio WGS 84 para geometrias importadas.',
    keywords: ['cartografia', 'epsg:4326', 'sirgas 2000', 'epsg:3857', 'geojson', 'hectares', 'área geodésica'],
    officialSource: 'IBGE — Resolução PR nº 1/2005 (SIRGAS 2000) e RFC 7946 (GeoJSON)',
    legalProvision: 'Padrão Geodésico Brasileiro SIRGAS 2000 / OGC',
    jurisdiction: 'Técnico-Metodológico',
    referenceDate: '2016-08-01',
    lastRevision: '2026-12-29',
    officialUrl: 'https://www.ibge.gov.br/geociencias/informacoes-sobre-posicionamento-geodesico/sirgas.html',
    reviewStatus: 'Referência metodológica aberta',
    limitations:
      'Malhas simplificadas de baixa resolução servem à visualização e agregação rápida; cálculos cadastrais oficiais exigem geometrias originais de alta precisão em projeção equivalente (ex.: Albers Equal Area).',
    crossReferences: ['metodologia-deduplicacao'],
  },
  {
    id: 'metodologia-deduplicacao',
    topic: 'Metodologias',
    title: 'Diferença entre área declarada agregada e área territorial deduplicada',
    summary:
      'Por que a soma simples das áreas declaradas de imóveis no CAR pode superar a área geográfica oficial do município.',
    body: 'Como o CAR possui natureza autodeclaratória, polígonos de diferentes registros podem apresentar sobreposições parciais ou totais (por exemplo, sobreposição entre cadastros vizinhos, retificações pendentes ou sobreposição com áreas públicas). Assim, a soma aritmética das áreas declaradas (área bruta agregada) não representa cobertura territorial única. Análises espaciais rigorosas exigem união geométrica (ST_Union / dissolução espacial) para obter área territorial deduplicada, e sobreposições geométricas jamais devem ser interpretadas automaticamente como irregularidade ambiental.',
    keywords: ['deduplicação', 'sobreposição', 'área declarada', 'metodologia', 'st_union', 'cálculo'],
    officialSource: 'Metodologia Aberta Terra CAR / Boas Práticas GIS',
    legalProvision: 'Documentação Técnica de Geoprocessamento',
    jurisdiction: 'Técnico-Metodológico',
    referenceDate: '2026-12-29',
    lastRevision: '2026-12-29',
    officialUrl: 'https://www.ibge.gov.br/',
    reviewStatus: 'Referência metodológica aberta',
    limitations:
      'No Modo A (Protótipo), as áreas oficiais exibidas por município e UF correspondem à malha oficial deduplicada do IBGE; camadas de demonstração CAR são claramente identificadas.',
    crossReferences: ['cartografia-crs', 'vegetacao-nativa'],
  },
  {
    id: 'modulo-fiscal',
    topic: 'Glossário',
    title: 'Módulo Fiscal (MF) e classificação fundiária-ambiental',
    summary:
      'Unidade de medida agrária expressa em hectares, fixada pelo INCRA para cada município brasileiro.',
    body: 'O Módulo Fiscal varia entre 5 e 110 hectares conforme o município, considerando o tipo de exploração predominante, a renda obtida e o conceito de propriedade familiar. No Código Florestal, o enquadramento em até 4 módulos fiscais (pequena propriedade ou posse rural familiar) define regimes diferenciados para recomposição de APP consolidada (art. 61-A), Reserva Legal (art. 67) e apoio técnico público à inscrição no CAR.',
    keywords: ['módulo fiscal', 'glossário', 'incra', 'pequena propriedade', '4 módulos fiscais', 'hectares'],
    officialSource: 'INCRA / Lei nº 8.629/1993 e Lei nº 12.651/2012',
    legalProvision: 'Lei nº 12.651/2012, arts. 3º (V), 61-A e 67',
    jurisdiction: 'Federal',
    referenceDate: '2012-05-25',
    lastRevision: '2026-12-29',
    officialUrl: 'https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2012/lei/l12651.htm',
    reviewStatus: 'Verificado contra texto legal vigente',
    limitations: 'Consulte a tabela oficial vigente do INCRA para confirmar o valor exato do módulo fiscal de um município específico.',
    crossReferences: ['reserva-legal', 'area-consolidada'],
  },
  {
    id: 'faq-importacao-sicar',
    topic: 'Guias de utilização',
    title: 'Como importar dados públicos baixados oficialmente do portal SICAR',
    summary:
      'Passo a passo legítimo para visualizar camadas oficiais obtidas via Consulta Pública do CAR sem violar restrições de acesso.',
    body: 'Como o portal oficial de Consulta Pública do CAR utiliza verificação humana (CAPTCHA) para downloads estaduais e municipais em Shapefile, o Terra CAR respeita integralmente essa barreira e não automatiza downloads restritos. O usuário pode obter o arquivo diretamente no portal oficial (consultapublica.car.gov.br), converter o recorte desejado para GeoJSON (EPSG:4326) removendo quaisquer campos pessoais e carregá-lo diretamente no módulo Atlas ou via endpoint de importação local validada para análise imediata na sessão.',
    keywords: ['guia', 'perguntas frequentes', 'importação', 'sicar', 'geojson', 'shapefile', 'captcha'],
    officialSource: 'Guia Técnico Terra CAR',
    legalProvision: 'Conformidade de Acesso Público e Minimização LGPD',
    jurisdiction: 'Técnico-Metodológico',
    referenceDate: '2026-12-29',
    lastRevision: '2026-12-29',
    officialUrl: 'https://consultapublica.car.gov.br/',
    reviewStatus: 'Referência metodológica aberta',
    limitations:
      'No Modo A, arquivos GeoJSON importados pelo usuário têm limite de 2 MB por upload e permanecem confinados à sessão atual do servidor.',
    crossReferences: ['dados-abertos-lgpd', 'sicar-decreto-7830'],
  },
];

export function searchKnowledgeBase(query?: string, topic?: string): RegulatoryEntry[] {
  let results = REGULATORY_KNOWLEDGE;
  if (topic && topic !== 'Todos') {
    const normalizedTopic = topic.toLowerCase();
    results = results.filter((entry) => entry.topic.toLowerCase() === normalizedTopic);
  }
  if (query && query.trim().length > 0) {
    const terms = query
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .split(/\s+/)
      .filter(Boolean);

    results = results.filter((entry) => {
      const haystack = [
        entry.title,
        entry.summary,
        entry.body,
        entry.topic,
        entry.legalProvision,
        ...entry.keywords,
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
