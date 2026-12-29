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
      format: {type: 'string', enum: ['geojson','xlsx'], default: 'geojson'},
      clip: {type: 'boolean', default: false},
      after: {type: 'string', description: 'Cursor retornado pela página anterior'},
    },
  }}},
};


export const OPENAPI_SPEC = {
  openapi: '3.1.0',
  info: {
    title: 'Terra CAR — API Interna de Inteligência Territorial Aberta',
    version: '1.0.0',
    summary: 'API versionada do Núcleo computacional Terra CAR para acesso granular a dados territoriais abertos.',
    description:
      'Endpoints internos do aplicativo Terra CAR (Modo A — Protótipo Funcional). Não constitui API oficial governamental. Toda resposta inclui metadados de proveniência e classificação (official, derived, demonstration, conceptual).',
    license: {
      name: 'Apache 2.0 (código original Terra CAR)',
      identifier: 'Apache-2.0',
    },
  },
  servers: [
    {
      url: '/api/v1',
      description: 'Instância local / preview Terra CAR',
    },
  ],
  paths: {
    '/national/catalog': {get: {summary: 'Contagens estaduais SICAR e coberturas locais',responses:{'200':{description:'Inventário nacional'}}}},
    '/national/features': {get: {summary: 'Página de até 100 feições por retângulo em EPSG:4326',
      parameters: ['uf','bbox','theme','start','live'].map(name=>({name,in:'query',required:['uf','bbox'].includes(name),schema:{type:'string'}})),
      responses:{'200':{description:'GeoJSON com origem e paginação'},'400':{description:'Recorte inválido'},'404':{description:'Tema ausente'},'413':{description:'Reduza o recorte'},'503':{description:'Fonte indisponível'}}}},
    '/car/readiness': {get: {summary: 'PostGIS e cobertura publicada', responses: {'200': {description: 'Pronto'}, '503': {description: 'Sem dados ou banco indisponivel'}}}},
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
    '/car/export': {post: {summary: 'Exportação GeoJSON ou XLSX da seleção espacial do CAR', requestBody: carSelectionBody, responses: {'200': {description: 'Feições da seleção em GeoJSON'}, '422': {description: 'Geometria inválida ou seleção acima do limite síncrono'}}}},

    '/health': { get: { summary: 'Verificação de saúde do servidor', responses: { '200': { description: 'Servidor ativo' } } } },
    '/readiness': { get: { summary: 'Verificação de prontidão dos conjuntos de dados locais', responses: { '200': { description: 'Pronto' } } } },
    '/sources': { get: { summary: 'Registro de conectores e status de verificação das fontes externas', responses: { '200': { description: 'Lista de fontes registradas' } } } },
    '/sources/{id}/probe': { post: { summary: 'Teste de disponibilidade sob demanda em fonte permitida na allowlist', responses: { '200': { description: 'Resultado real da sondagem' } } } },
    '/datasets': { get: { summary: 'Catálogo de conjuntos de dados disponíveis e dicionário de atributos', responses: { '200': { description: 'Catálogo de datasets' } } } },
    '/datasets/{id}': { get: { summary: 'Detalhe e dicionário de um conjunto de dados', responses: { '200': { description: 'Dataset encontrado' }, '404': { description: 'Não encontrado' } } } },
    '/territories': { get: { summary: 'Lista de territórios oficiais (UFs e municípios do piloto RJ)', responses: { '200': { description: 'Territórios' } } } },
    '/territories/{id}': { get: { summary: 'Detalhes de um território por código IBGE ou ID interno', responses: { '200': { description: 'Território encontrado' }, '404': { description: 'Não encontrado' } } } },
    '/indicators': { get: { summary: 'Indicadores territoriais e agrícolas calculados deterministicamente', responses: { '200': { description: 'Lista de indicadores' } } } },
    '/indicators/{id}': { get: { summary: 'Indicador individual com metodologia e limitações', responses: { '200': { description: 'Indicador' }, '404': { description: 'Não encontrado' } } } },
    '/timeseries': { get: { summary: 'Séries históricas verificadas (IBGE PAM 2014–2023)', responses: { '200': { description: 'Séries históricas' } } } },
    '/features': { get: { summary: 'Feições GeoJSON filtráveis por camada e bounding box (EPSG:4326)', responses: { '200': { description: 'FeatureCollection GeoJSON' } } } },
    '/features/{id}': { get: { summary: 'Feição GeoJSON individual por código IBGE ou ID', responses: { '200': { description: 'Feature GeoJSON' }, '404': { description: 'Não encontrada' } } } },
    '/layers': { get: { summary: 'Camadas cartográficas disponíveis para o Atlas', responses: { '200': { description: 'Lista de camadas' } } } },
    '/tiles/{layer}/{z}/{x}/{y}': {
      get: {
        summary: 'Endpoint reservado para Vector Tiles MVT (Modo B — Produção com Martin/PostGIS)',
        responses: {
          '501': { description: 'Modo A utiliza GeoJSON simplificado via /features; tiles MVT binários exigem infraestrutura PostGIS/Martin (Modo B).' },
        },
      },
    },
    '/query': {
      post: {
        summary: 'Consulta granular estruturada com validação estrita (.strict), operadores AND/OR, semântica espacial explícita (intersects/contains/centroid), paginação e projeção de colunas',
        responses: {
          '200': { description: 'Resultado paginado com métricas reais de transferência e semântica espacial aplicada' },
          '400': { description: 'Parâmetros inválidos ou filtros desconhecidos rejeitados' },
        },
      },
    },
    '/exports': {
      post: {
        summary: 'Geração de exportação seletiva (CSV UTF-8 BOM, JSON, GeoJSON ou OOXML .xlsx binário real com aba de Proveniência) com expiração de 15 minutos',
        parameters: [{name: 'download', in: 'query', schema: {type:'string', enum:['1']}, description: 'Entrega o arquivo na mesma resposta'}],
        responses: { '200': {description:'Arquivo solicitado'}, '201': { description: 'Exportação pronta para download' }, '400': { description: 'Solicitação inválida' } },
      },
    },
    '/exports/{id}': { get: { summary: 'Download binário/textual do arquivo exportado', responses: { '200': { description: 'Arquivo gerado' }, '404': { description: 'Expirado ou inexistente' } } } },
    '/import/geojson': {
      post: {
        summary: 'Pipeline de ingestão controlada em quarentena para GeoJSON público (WGS 84, anéis fechados, SHA-256 e allowlist estrita de atributos públicos LGPD). Nunca marca automaticamente como oficial.',
        responses: {
          '201': { description: 'Lote armazenado em quarentena de sessão (classification: unverified)' },
          '400': { description: 'Estrutura GeoJSON inválida' },
          '422': { description: 'Todas as geometrias rejeitadas na validação espacial WGS 84' },
        },
      },
    },
    '/ingestions': {
      get: {
        summary: 'Histórico de execuções de ingestão, quarentena, checksums SHA-256 e status do adaptador PostGIS (Modo A/B)',
        responses: { '200': { description: 'Lista de execuções de ingestão' } },
      },
    },
    '/admin/ingestions/{id}/publish': {
      post: {
        summary: 'Promoção administrativa de lote em quarentena para o catálogo público (exige cabeçalho X-TerraCAR-Admin-Token configurado no servidor; fail-closed HTTP 403)',
        responses: {
          '200': { description: 'Lote promovido com registro de auditoria' },
          '403': { description: 'Acesso administrativo negado ou token não configurado' },
          '404': { description: 'Execução em quarentena não encontrada' },
        },
      },
    },
    '/impact-metrics': {
      get: {
        summary: 'Métricas de impacto mensuradas ao vivo, metas de engenharia para o Desafio 3 do InovaCAR e prévia SQL parametrizada PostGIS',
        responses: { '200': { description: 'Indicadores de impacto e eficiência' } },
      },
    },
    '/narratives': { get: { summary: 'Catálogo de narrativas editoriais estruturadas', responses: { '200': { description: 'Lista de narrativas' } } } },
    '/narratives/{slug}': { get: { summary: 'Conteúdo completo de uma narrativa editorial', responses: { '200': { description: 'Narrativa' }, '404': { description: 'Não encontrada' } } } },
    '/knowledge': { get: { summary: 'Busca determinística na base de conhecimento jurídico e metodológico (Saber)', responses: { '200': { description: 'Registros regulatórios verificados' } } } },
    '/metadata': { get: { summary: 'Metadados gerais da plataforma, modo de execução e matriz de transparência', responses: { '200': { description: 'Metadados da aplicação' } } } },
    '/metrics': { get: { summary: 'Métricas operacionais reais da instância Terra CAR', responses: { '200': { description: 'Métricas em tempo real' } } } },
    '/benchmark': { post: { summary: 'Executa experimento reproduzível do Laboratório de Performance (Cenário A integral vs Cenário B consulta granular, cache frio vs quente)', responses: { '200': { description: 'Resultados medidos em tempo real' } } } },
    '/openapi.json': { get: { summary: 'Especificação OpenAPI 3.1.0 completa', responses: { '200': { description: 'Documento OpenAPI JSON' } } } },
  },
};
