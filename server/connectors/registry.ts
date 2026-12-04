import type {ConnectorRecord} from '../domain/types.ts';
import {assertSafeExternalUrl} from '../security/middleware.ts';

const VERIFIED_DATE = '2026-12-04T14:20:00Z';

const initialConnectors: ConnectorRecord[] = [
  {
    id: 'ibge-localidades',
    name: 'IBGE Localidades (Regiões, UFs e Municípios)',
    institution: 'IBGE — Instituto Brasileiro de Geografia e Estatística',
    institutionalUrl: 'https://www.ibge.gov.br/',
    technicalUrl: 'https://servicodados.ibge.gov.br/api/v1/localidades/estados',
    serviceType: 'REST JSON API',
    format: 'JSON',
    authentication: 'Pública (sem autenticação)',
    license: 'Dados Abertos Gov.br / IBGE',
    coverage: 'Nacional (5 regiões, 27 UFs, 5.570 municípios; piloto RJ com 92 municípios)',
    periodicity: 'Anual / atualização da Divisão Territorial Brasileira',
    schemaSummary: ['id (Código IBGE)', 'sigla', 'nome', 'regiao'],
    lastVerifiedAt: VERIFIED_DATE,
    lastUpdatedAt: '2026-12-04',
    status: 'Verificada e funcional',
    limitations: 'Códigos territoriais administrativos; não contém perímetros de imóveis rurais.',
    cachePolicy: 'Snapshot local versionado + revalidação sob demanda (TTL 24h)',
    allowlistedHost: 'servicodados.ibge.gov.br',
  },
  {
    id: 'ibge-malhas-v3',
    name: 'IBGE Malhas Geográficas v3 (Limites Oficiais)',
    institution: 'IBGE — Diretoria de Geociências',
    institutionalUrl: 'https://servicodados.ibge.gov.br/api/docs/malhas?versao=3',
    technicalUrl:
      'https://servicodados.ibge.gov.br/api/v3/malhas/estados/33?formato=application/vnd.geo+json&intrarregiao=municipio&qualidade=minima',
    serviceType: 'REST GeoJSON API',
    format: 'GeoJSON (EPSG:4326)',
    authentication: 'Pública (sem autenticação)',
    license: 'Dados Abertos Gov.br / IBGE',
    coverage: 'Brasil por UF (27 feições) e Estado do Rio de Janeiro por Município (92 feições)',
    periodicity: 'Anual (Malha Municipal Digital)',
    schemaSummary: ['properties.codarea (Código IBGE)', 'geometry (Polygon / MultiPolygon)'],
    lastVerifiedAt: VERIFIED_DATE,
    lastUpdatedAt: '2026-12-04',
    status: 'Verificada e funcional',
    limitations: 'Qualidade mínima utilizada para renderização interativa ágil; áreas geodésicas calculadas com Turf.js.',
    cachePolicy: 'Snapshot GeoJSON local (97 KB BR + 46 KB RJ) + ETag',
    allowlistedHost: 'servicodados.ibge.gov.br',
  },
  {
    id: 'ibge-sidra-agregados',
    name: 'IBGE Agregados / SIDRA (Censo Agro 2017, Censo 2022, PAM 2015–2023)',
    institution: 'IBGE — SIDRA',
    institutionalUrl: 'https://apisidra.ibge.gov.br/',
    technicalUrl:
      'https://servicodados.ibge.gov.br/api/v3/agregados/6878/periodos/2017/variaveis/183|184?localidades=N6[N3[33]]',
    serviceType: 'REST JSON API (Agregados v3)',
    format: 'JSON',
    authentication: 'Pública (sem autenticação)',
    license: 'Dados Abertos Gov.br / IBGE',
    coverage: '27 UFs e 92 municípios do Rio de Janeiro',
    periodicity: 'Decenal (Censo Agro/Demo) e Anual (PAM 2015–2023)',
    schemaSummary: [
      'Agregado 1301 / Var 615 (Área territorial km²)',
      'Agregado 6878 / Vars 183 e 184 (Estabelecimentos e área agropecuária ha)',
      'Agregado 4714 / Var 93 (População residente 2022)',
      'Agregado 5457 / Var 216 (Área colhida anual ha 2015–2023)',
    ],
    lastVerifiedAt: VERIFIED_DATE,
    lastUpdatedAt: '2026-12-04',
    status: 'Verificada e funcional',
    limitations:
      'Estabelecimentos agropecuários do Censo Agro 2017 possuem conceito estatístico distinto de imóveis cadastrados no SICAR/CAR.',
    cachePolicy: 'Snapshot oficial auditável + cache em memória (TTL 6h)',
    allowlistedHost: 'servicodados.ibge.gov.br',
  },
  {
    id: 'inpe-terrabrasilis-wms',
    name: 'INPE TerraBrasilis (PRODES / DETER Geosserviço OGC WMS)',
    institution: 'INPE — Instituto Nacional de Pesquisas Espaciais',
    institutionalUrl: 'https://terrabrasilis.dpi.inpe.br/',
    technicalUrl:
      'https://terrabrasilis.dpi.inpe.br/geoserver/ows?service=WMS&version=1.3.0&request=GetCapabilities',
    serviceType: 'OGC WMS 1.3.0',
    format: 'XML Capabilities / PNG Tiles',
    authentication: 'Pública (sem autenticação)',
    license: 'CC BY-SA 4.0 / Dados Abertos INPE',
    coverage: 'Biomas brasileiros monitorados (Amazônia, Cerrado, Mata Atlântica, etc.)',
    periodicity: 'Anual (PRODES) e diária/semanal (DETER alertas)',
    schemaSummary: ['GetCapabilities verificado (HTTP 200)', 'Alertas DETER distintos de desmatamento consolidado PRODES'],
    lastVerifiedAt: VERIFIED_DATE,
    lastUpdatedAt: '2026-12-04',
    status: 'Funcional com limitações',
    limitations:
      'Latência elevada no GetCapabilities completo (>8s em sandbox). Alertas DETER são indicativos e não comprovam infração ambiental.',
    cachePolicy: 'Metadados em cache; camadas sob demanda',
    allowlistedHost: 'terrabrasilis.dpi.inpe.br',
  },
  {
    id: 'openfreemap-basemap',
    name: 'OpenFreeMap Vector Tiles (Cartografia de Base Aberta)',
    institution: 'OpenFreeMap / OpenStreetMap Contributors',
    institutionalUrl: 'https://openfreemap.org/',
    technicalUrl: 'https://tiles.openfreemap.org/styles/positron',
    serviceType: 'Vector Tile Style JSON (MapLibre)',
    format: 'Style JSON / MVT',
    authentication: 'Pública (sem chave de API obrigatória)',
    license: 'ODbL (OpenStreetMap) / MIT (OpenFreeMap)',
    coverage: 'Global com detalhamento viário, hidrográfico e urbano no Brasil',
    periodicity: 'Semanal',
    schemaSummary: ['Positron Light Style', 'Dark Style', 'Substituível via VITE_MAP_STYLE_URL'],
    lastVerifiedAt: VERIFIED_DATE,
    lastUpdatedAt: '2026-12-04',
    status: 'Verificada e funcional',
    limitations: 'Requer atribuição explícita OpenStreetMap & OpenFreeMap; não utilizado para download massivo offline.',
    cachePolicy: 'Cache do navegador conforme cabeçalhos do provedor',
    allowlistedHost: 'tiles.openfreemap.org',
  },
  {
    id: 'sicar-consulta-publica',
    name: 'SICAR / CAR — Consulta Pública e Downloads por Município',
    institution: 'Ministério da Gestão e da Inovação em Serviços Públicos (MGI) / Serviço Florestal Brasileiro',
    institutionalUrl: 'https://www.car.gov.br/',
    technicalUrl: 'https://www.car.gov.br/',
    serviceType: 'Portal Web Público (Shapefile/GeoJSON com CAPTCHA)',
    format: 'SHP / GeoJSON / CSV',
    authentication: 'Interação humana obrigatória (CAPTCHA) no portal oficial',
    license: 'Dados Públicos (Lei nº 12.651/2012 e Decreto nº 7.830/2012)',
    coverage: 'Nacional (bases estaduais e municipais)',
    periodicity: 'Contínua (conforme declarações e retificações)',
    schemaSummary: [
      'AREA_IMOVEL',
      'RESERVA_LEGAL',
      'APP',
      'VEGETACAO_NATIVA',
      'AREA_CONSOLIDADA',
    ],
    lastVerifiedAt: VERIFIED_DATE,
    lastUpdatedAt: '2026-12-04',
    status: 'Dependente de importação manual',
    limitations:
      'O portal oficial exige verificação humana (CAPTCHA) para download de recortes; consultapublica.car.gov.br indisponível via DNS do ambiente atual. A Terra CAR disponibiliza importador oficial de GeoJSON/CSV sem contornar controles de acesso.',
    cachePolicy: 'Ingestão manual validada com remoção automática de eventuais campos pessoais',
    allowlistedHost: 'www.car.gov.br',
  },
  {
    id: 'conecta-sicar-apis',
    name: 'Conecta gov.br — APIs SICAR Imóvel, Tema e Demonstrativo',
    institution: 'Governo Federal — Catálogo Conecta gov.br / MGI',
    institutionalUrl: 'https://www.gov.br/conecta/catalogo/apis/sicar-imovel',
    technicalUrl: null,
    serviceType: 'REST API Institucional (OAuth2 Client Credentials)',
    format: 'JSON / GeoJSON',
    authentication: 'Credenciais institucionais autorizadas (CONECTA_SICAR_CLIENT_ID/SECRET)',
    license: 'Uso institucional conforme termo de adesão Conecta gov.br',
    coverage: 'Nacional',
    periodicity: 'Tempo real / sincronização institucional',
    schemaSummary: ['sicar-imovel', 'sicar-tema', 'api-sicar-demonstrativo (sem consultas por CPF/CNPJ)'],
    lastVerifiedAt: VERIFIED_DATE,
    lastUpdatedAt: '2026-12-04',
    status: 'Dependente de credenciais',
    limitations:
      'Conector desativado por padrão até autorização formal e provisão de credenciais no ambiente de produção.',
    cachePolicy: 'Não aplicável até ativação autorizada',
    allowlistedHost: null,
  },
  {
    id: 'mapbiomas-colecoes',
    name: 'MapBiomas Brasil — Uso e Cobertura da Terra',
    institution: 'Projeto MapBiomas',
    institutionalUrl: 'https://mapbiomas.org/',
    technicalUrl: null,
    serviceType: 'Catálogo de Coleções / Estatísticas Abertas (CSV/XLSX/COG)',
    format: 'CSV / GeoTIFF / COG',
    authentication: 'Pública para estatísticas abertas; Earth Engine opcional fora do escopo mínimo',
    license: 'CC BY-SA 4.0',
    coverage: 'Nacional (1985–2023, resolução 30m)',
    periodicity: 'Anual (Coleção 9)',
    schemaSummary: ['Classe de cobertura', 'Transições anuais', 'Município / Bioma'],
    lastVerifiedAt: VERIFIED_DATE,
    lastUpdatedAt: '2026-12-04',
    status: 'Dependente de importação manual',
    limitations:
      'Catálogo estruturado preparado para ingestão de tabelas municipais da Coleção 9 sem exigir Google Earth Engine.',
    cachePolicy: 'Ingestão em lote versionada',
    allowlistedHost: null,
  },
  {
    id: 'ana-hidrografia',
    name: 'ANA — Hidrografia e Bacias Hidrográficas (Dados Abertos)',
    institution: 'ANA — Agência Nacional de Águas e Saneamento Básico',
    institutionalUrl: 'https://dadosabertos.ana.gov.br/',
    technicalUrl: null,
    serviceType: 'Portal Dados Abertos / ArcGIS Hub / OGC',
    format: 'GeoJSON / Shapefile / WMS',
    authentication: 'Pública',
    license: 'Dados Abertos Gov.br',
    coverage: 'Bacias e sub-bacias hidrográficas brasileiras',
    periodicity: 'Periódica',
    schemaSummary: ['Base Hidrográfica Ottocodificada (BHO)', 'Regiões Hidrográficas'],
    lastVerifiedAt: VERIFIED_DATE,
    lastUpdatedAt: '2026-12-04',
    status: 'Não verificada',
    limitations: 'Endpoint CKAN legado retornou HTTP 404 na verificação automatizada; requer mapeamento do novo portal ArcGIS Hub da ANA.',
    cachePolicy: 'Snapshot sob ingestão',
    allowlistedHost: null,
  },
  {
    id: 'incra-sigef',
    name: 'INCRA / SIGEF — Referência Fundiária Pública',
    institution: 'INCRA — Instituto Nacional de Colonização e Reforma Agrária',
    institutionalUrl: 'https://sigef.incra.gov.br/',
    technicalUrl: null,
    serviceType: 'Downloads públicos / WFS',
    format: 'Shapefile / GeoJSON',
    authentication: 'Pública para parcelas certificadas (sem dados pessoais)',
    license: 'Dados Públicos Gov.br',
    coverage: 'Nacional (parcelas certificadas)',
    periodicity: 'Contínua',
    schemaSummary: ['Parcelas certificadas SIGEF (distinto do CAR — não comprova titularidade)'],
    lastVerifiedAt: VERIFIED_DATE,
    lastUpdatedAt: '2026-12-04',
    status: 'Dependente de importação manual',
    limitations: 'Cadastro Ambiental Rural não se confunde com certificação fundiária ou título de propriedade.',
    cachePolicy: 'Ingestão periódica',
    allowlistedHost: null,
  },
  {
    id: 'mma-icmbio-ucs',
    name: 'MMA / ICMBio — Biomas e Unidades de Conservação',
    institution: 'Ministério do Meio Ambiente e Mudança do Clima / ICMBio',
    institutionalUrl: 'https://www.gov.br/icmbio/',
    technicalUrl: null,
    serviceType: 'Catálogo CNUC / Bases vetoriais públicas',
    format: 'Shapefile / GeoJSON',
    authentication: 'Pública',
    license: 'Dados Abertos Gov.br',
    coverage: 'Biomas oficiais e Unidades de Conservação federais/estaduais',
    periodicity: 'Trimestral / Semestral',
    schemaSummary: ['Limites de Biomas', 'UCs de Proteção Integral', 'UCs de Uso Sustentável'],
    lastVerifiedAt: VERIFIED_DATE,
    lastUpdatedAt: '2026-12-04',
    status: 'Dependente de importação manual',
    limitations: 'Integração direta de shapefiles do CNUC prevista para pipeline PostGIS de produção.',
    cachePolicy: 'Snapshot versionado',
    allowlistedHost: null,
  },
];

const connectorState = new Map<string, ConnectorRecord>(
  initialConnectors.map((c) => [c.id, {...c}])
);

export function listConnectors(): ConnectorRecord[] {
  return Array.from(connectorState.values());
}

export function getConnectorById(id: string): ConnectorRecord | undefined {
  return connectorState.get(id);
}

export async function verifyConnectorLive(id: string): Promise<{
  connector: ConnectorRecord;
  httpStatus: number | null;
  latencyMs: number;
  verified: boolean;
  message: string;
}> {
  const connector = connectorState.get(id);
  if (!connector) {
    throw new Error('Conector não encontrado.');
  }

  if (!connector.technicalUrl || !connector.allowlistedHost) {
    return {
      connector,
      httpStatus: null,
      latencyMs: 0,
      verified: false,
      message: `Conector em estado "${connector.status}": verificação HTTP direta não aplicável sem credenciais ou endpoint automatizado.`,
    };
  }

  // SSRF guard: strictly verify against official allowlist
  const safeUrl = assertSafeExternalUrl(connector.technicalUrl);
  const start = performance.now();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);

  try {
    const response = await fetch(safeUrl.toString(), {
      method: 'GET',
      signal: controller.signal,
      headers: {
        'User-Agent': 'TerraCAR-InovaCAR/1.0 (Open Geospatial Public Interest Platform)',
        Accept: 'application/json, application/xml, text/html, */*',
      },
    });
    const latencyMs = Number((performance.now() - start).toFixed(1));
    const nowIso = new Date().toISOString();

    const updated: ConnectorRecord = {
      ...connector,
      lastVerifiedAt: nowIso,
      status:
        response.ok
          ? connector.id === 'sicar-consulta-publica'
            ? 'Dependente de importação manual'
            : connector.id === 'inpe-terrabrasilis-wms'
              ? 'Funcional com limitações'
              : 'Verificada e funcional'
          : 'Temporariamente indisponível',
    };
    connectorState.set(id, updated);

    return {
      connector: updated,
      httpStatus: response.status,
      latencyMs,
      verified: response.ok,
      message: response.ok
        ? `Endpoint oficial respondeu HTTP ${response.status} em ${latencyMs} ms.`
        : `Endpoint retornou HTTP ${response.status}.`,
    };
  } catch (err) {
    const latencyMs = Number((performance.now() - start).toFixed(1));
    const nowIso = new Date().toISOString();
    const updated: ConnectorRecord = {
      ...connector,
      lastVerifiedAt: nowIso,
      status:
        connector.id === 'inpe-terrabrasilis-wms'
          ? 'Funcional com limitações'
          : 'Temporariamente indisponível',
    };
    connectorState.set(id, updated);
    return {
      connector: updated,
      httpStatus: null,
      latencyMs,
      verified: false,
      message: `Falha ou timeout na verificação (${err instanceof Error ? err.message : 'erro de rede'}). Último snapshot válido permanece ativo.`,
    };
  } finally {
    clearTimeout(timeout);
  }
}
