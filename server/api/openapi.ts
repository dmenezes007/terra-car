const carThemes = ['imoveis', 'app', 'reserva-legal', 'vegetacao-nativa'];
const carSelectionBody = {
  required: true,
  content: {'application/json': {schema: {
    type: 'object',
    required: ['snapshot', 'theme', 'area'],
    properties: {
      snapshot: {type: 'string'},
      theme: {type: 'string', enum: carThemes},
      area: {type: 'object', description: 'GeoJSON Polygon com um anel fechado e até 300 posições em EPSG:4326'},
      relation: {type: 'string', enum: ['intersects', 'inside'], default: 'intersects'},
      clip: {type: 'boolean', default: false},
      after: {type: 'string', description: 'Cursor retornado pela página anterior'},
    },
  }}},
};

export const OPENAPI_SPEC = {
  openapi: '3.1.0',
  info: {
    title: 'Terra CAR API',
    version: '1.0.0',
    description:
      'API aberta de inteligência territorial e consulta granular desenvolvida pela plataforma Terra CAR (InovaCAR — Desafio 3). Acesso público sem autenticação obrigatória.',
    license: {
      name: 'Apache-2.0',
      url: 'https://www.apache.org/licenses/LICENSE-2.0.html',
    },
  },
  servers: [{url: '/api/v1', description: 'Servidor Terra CAR v1'}],
  tags: [
    {name: 'Operação', description: 'Saúde, prontidão e métricas técnicas'},
    {name: 'Fontes e Catálogo', description: 'Conectores oficiais, datasets e metadados'},
    {name: 'Território e Cartografia', description: 'Unidades territoriais, feições GeoJSON e camadas'},
    {name: 'Análise e Séries', description: 'Indicadores, séries históricas e consultas granulares'},
    {name: 'Exportações e Importação', description: 'Exportação seletiva e importação oficial SICAR'},
    {name: 'Conhecimento e Narrativas', description: 'Biblioteca regulatória Saber e storytelling'},
  ],
  paths: {
    '/car/catalog': {get: {summary: 'Edições oficiais e cobertura do CAR por UF e tema', responses: {'200': {description: 'Catálogo de edições'}, '503': {description: 'Base do CAR indisponível'}}}},
    '/car/compare': {get: {
      summary: 'Contagens de feições declaradas por UF e edição',
      parameters: [
        {name: 'theme', in: 'query', required: true, schema: {type: 'string', enum: carThemes}},
        {name: 'uf', in: 'query', required: true, schema: {type: 'string', pattern: '^[A-Z]{2}$'}},
        {name: 'otherUf', in: 'query', schema: {type: 'string', pattern: '^[A-Z]{2}$'}},
      ],
      responses: {'200': {description: 'Série de contagens por edição e UF'}},
    }},
    '/car/tiles/{snapshot}/{layer}/{z}/{x}/{y}.mvt': {get: {
      summary: 'Tile vetorial de uma edição do CAR',
      parameters: [
        {name: 'snapshot', in: 'path', required: true, schema: {type: 'string'}},
        {name: 'layer', in: 'path', required: true, schema: {type: 'string', enum: [...carThemes, 'densidade']}},
        ...['z', 'x', 'y'].map((name) => ({name, in: 'path', required: true, schema: {type: 'integer', minimum: 0}})),
      ],
      responses: {'200': {description: 'Tile binário MVT'}, '204': {description: 'Tema indisponível neste zoom'}},
    }},
    '/car/query': {post: {summary: 'Consulta espacial paginada do CAR', requestBody: carSelectionBody, responses: {'200': {description: 'Página de registros e cursor'}, '422': {description: 'Geometria inválida'}}}},
    '/car/export': {post: {summary: 'Exportação GeoJSON da seleção espacial do CAR', requestBody: carSelectionBody, responses: {'200': {description: 'Feições da seleção em GeoJSON'}, '422': {description: 'Geometria inválida ou seleção acima do limite síncrono'}}}},
    '/health': {get: {tags: ['Operação'], summary: 'Verificação de saúde da API', responses: {'200': {description: 'Serviço ativo'}}}},
    '/readiness': {get: {tags: ['Operação'], summary: 'Prontidão do núcleo e snapshots oficiais', responses: {'200': {description: 'Pronto para atendimento'}}}},
    '/sources': {get: {tags: ['Fontes e Catálogo'], summary: 'Registro estruturado de conectores e estado de verificação', responses: {'200': {description: 'Lista de conectores'}}}},
    '/sources/{id}/verify': {post: {tags: ['Fontes e Catálogo'], summary: 'Verificação HTTP ao vivo de um conector oficial na allowlist', parameters: [{name: 'id', in: 'path', required: true, schema: {type: 'string'}}], responses: {'200': {description: 'Resultado da verificação'}}}},
    '/datasets': {get: {tags: ['Fontes e Catálogo'], summary: 'Catálogo de conjuntos de dados e dicionário de atributos', responses: {'200': {description: 'Catálogo de datasets'}}}},
    '/datasets/{id}': {get: {tags: ['Fontes e Catálogo'], summary: 'Detalhes e dicionário de atributos de um dataset', parameters: [{name: 'id', in: 'path', required: true, schema: {type: 'string'}}], responses: {'200': {description: 'Dataset'}, '404': {description: 'Não encontrado'}}}},
    '/territories': {
      get: {
        tags: ['Território e Cartografia'],
        summary: 'Lista territórios oficiais (regiões, UFs, municípios RJ e biomas)',
        parameters: [
          {name: 'nivel', in: 'query', schema: {type: 'string', enum: ['regiao', 'uf', 'municipio', 'bioma']}},
          {name: 'regiao', in: 'query', schema: {type: 'string'}},
          {name: 'uf', in: 'query', schema: {type: 'string'}},
          {name: 'bioma', in: 'query', schema: {type: 'string'}},
          {name: 'q', in: 'query', schema: {type: 'string'}},
          {name: 'page', in: 'query', schema: {type: 'integer', minimum: 1}},
          {name: 'pageSize', in: 'query', schema: {type: 'integer', minimum: 1, maximum: 100}},
        ],
        responses: {'200': {description: 'Lista paginada de territórios'}},
      },
    },
    '/territories/{id}': {get: {tags: ['Território e Cartografia'], summary: 'Detalhes completos de um território por id ou código IBGE', parameters: [{name: 'id', in: 'path', required: true, schema: {type: 'string'}}], responses: {'200': {description: 'Território'}, '404': {description: 'Não encontrado'}}}},
    '/indicators': {get: {tags: ['Análise e Séries'], summary: 'Indicadores territoriais oficiais e derivados por escopo (BR ou RJ)', parameters: [{name: 'scope', in: 'query', schema: {type: 'string', enum: ['BR', 'RJ']}}], responses: {'200': {description: 'Lista de indicadores com proveniência'}}}},
    '/indicators/{id}': {get: {tags: ['Análise e Séries'], summary: 'Detalhes de um indicador específico', parameters: [{name: 'id', in: 'path', required: true, schema: {type: 'string'}}], responses: {'200': {description: 'Indicador'}, '404': {description: 'Não encontrado'}}}},
    '/timeseries': {get: {tags: ['Análise e Séries'], summary: 'Séries históricas reais (IBGE PAM 2015–2023) separadas por natureza', parameters: [{name: 'territoryId', in: 'query', schema: {type: 'string'}}], responses: {'200': {description: 'Séries temporais'}}}},
    '/features': {
      get: {
        tags: ['Território e Cartografia'],
        summary: 'Feições GeoJSON (EPSG:4326) com filtro opcional de bounding box e modo explícito',
        parameters: [
          {name: 'layer', in: 'query', schema: {type: 'string', enum: ['rj-municipios', 'br-ufs', 'demo-imoveis-rj', 'sicar-importados']}},
          {name: 'bbox', in: 'query', description: 'minLon,minLat,maxLon,maxLat', schema: {type: 'string'}},
          {name: 'fields', in: 'query', description: 'Lista de atributos separados por vírgula', schema: {type: 'string'}},
        ],
        responses: {'200': {description: 'FeatureCollection GeoJSON'}},
      },
    },
    '/features/{id}': {get: {tags: ['Território e Cartografia'], summary: 'Retorna uma feição GeoJSON individual', parameters: [{name: 'id', in: 'path', required: true, schema: {type: 'string'}}], responses: {'200': {description: 'Feição'}, '404': {description: 'Não encontrada'}}}},
    '/layers': {get: {tags: ['Território e Cartografia'], summary: 'Catálogo de camadas cartográficas disponíveis no Atlas', responses: {'200': {description: 'Lista de camadas'}}}},
    '/tiles/{layer}/{z}/{x}/{y}': {get: {tags: ['Território e Cartografia'], summary: 'Endpoint de tiles vetoriais (retorna 501 explícito fora do ambiente Martin/PostGIS)', parameters: [{name: 'layer', in: 'path', required: true, schema: {type: 'string'}}, {name: 'z', in: 'path', required: true, schema: {type: 'integer'}}, {name: 'x', in: 'path', required: true, schema: {type: 'integer'}}, {name: 'y', in: 'path', required: true, schema: {type: 'integer'}}], responses: {'501': {description: 'Servidor de tiles MVT requer modalidade de produção (Martin/PostGIS)'}}}},
    '/query': {post: {tags: ['Análise e Séries'], summary: 'Consulta Inteligente granular com filtros AND/OR, paginação, ordenação e projeção de colunas', responses: {'200': {description: 'Resultado granular paginado com telemetria real de bytes'}}}},
    '/exports': {post: {tags: ['Exportações e Importação'], summary: 'Gera exportação seletiva (CSV, JSON ou GeoJSON) com expiração automática', responses: {'201': {description: 'Exportação gerada'}, '501': {description: 'Formato GeoParquet requer backend DuckDB/Arrow em produção'}}}},
    '/exports/{id}': {get: {tags: ['Exportações e Importação'], summary: 'Baixa ou consulta metadados de uma exportação gerada', parameters: [{name: 'id', in: 'path', required: true, schema: {type: 'string'}}], responses: {'200': {description: 'Arquivo ou metadados'}, '404': {description: 'Exportação não encontrada ou expirada'}}}},
    '/imports/sicar': {post: {tags: ['Exportações e Importação'], summary: 'Importação manual validada de GeoJSON oficial baixado do SICAR (com remoção automática de PII)', responses: {'201': {description: 'Importação validada'}}}},
    '/narratives': {get: {tags: ['Conhecimento e Narrativas'], summary: 'Lista narrativas editoriais estruturadas em JSON', responses: {'200': {description: 'Narrativas'}}}},
    '/knowledge': {get: {tags: ['Conhecimento e Narrativas'], summary: 'Busca determinística na biblioteca regulatória e metodológica Saber', parameters: [{name: 'q', in: 'query', schema: {type: 'string'}}, {name: 'category', in: 'query', schema: {type: 'string'}}], responses: {'200': {description: 'Artigos regulatórios'}}}},
    '/metadata': {get: {tags: ['Fontes e Catálogo'], summary: 'Metadados institucionais, escopo piloto e matriz de rastreabilidade InovaCAR', responses: {'200': {description: 'Metadados'}}}},
    '/metrics': {get: {tags: ['Operação'], summary: 'Métricas técnicas reais de execução e cache da Terra CAR', responses: {'200': {description: 'Métricas'}}}},
    '/benchmark/run': {post: {tags: ['Operação'], summary: 'Executa medição reproduzível no Laboratório de Desempenho', responses: {'200': {description: 'Medição real de desempenho'}}}},
    '/openapi.json': {get: {tags: ['Fontes e Catálogo'], summary: 'Especificação OpenAPI 3.1.0 completa', responses: {'200': {description: 'Documento OpenAPI 3.1.0'}}}},
  },
};
