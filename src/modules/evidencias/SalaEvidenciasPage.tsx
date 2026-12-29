import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Database,
  Download,
  ExternalLink,
  Layers,
  Play,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { terraCarApi } from '../../services/terraCarApi';
import type { DataSourceRecord, IngestionExecutionRecord, QueryResultPayload } from '../../types/terracar';

interface SpatialProofRow {
  predicate: 'intersects' | 'contains' | 'centroid';
  label: string;
  totalMatching: number;
  responseBytes: number;
  executionMs: number;
  sampleNames: string[];
}

interface BenchmarkSummary {
  executedAt: string;
  environment: string;
  repetitions: number;
  results: {
    fullGeoJsonBytes: number;
    fullTabularBytes: number;
    selectiveQueryBytes: number;
    matchingRecords: number;
    reductionVsTabularPct: number;
    reductionVsGeoJsonPct: number;
    coldQueryAvgMs: number;
    warmCacheAvgMs: number;
    heapUsedMb: number;
  };
  limitations: string[];
}

interface ImpactPayload {
  editalReference: string;
  measuredInCurrentInstance: {
    latencyP50Ms: number;
    latencyP95Ms: number;
    cacheHitRatePct: number;
    totalRequests: number;
    quarantinedIngestions: number;
    verifiedSourcesCount: number;
    totalRegisteredSources: number;
  };
  engineeringTargets: Array<{
    id: string;
    metric: string;
    target: string;
    status: string;
  }>;
  postgisAdapterPreview: {
    status: {
      mode: string;
      databaseConfigured: boolean;
      spatialIndexesExpected: string[];
      supportedPredicates: string[];
    };
    sampleParameterizedQuery: string;
    parameterCount: number;
  };
}

const EDITAL_CRITERIA = [
  {
    criterion: 'Aderência ao Desafio 3',
    weight: 'Peso 2',
    tieBreaker: '1º critério de desempate',
    evidence:
      'Consulta granular com projeção de colunas, semântica espacial explícita, exportação seletiva (CSV/JSON/GeoJSON/OOXML .xlsx), cache HTTP com ETag e API OpenAPI 3.1.0.',
  },
  {
    criterion: 'Capacidade de desenvolvimento',
    weight: 'Peso 2',
    tieBreaker: '2º critério de desempate',
    evidence:
      'Protótipo funcional executável (Modo A), migração SQL PostGIS + adaptador parametrizado (Modo B), suíte automatizada de aceitação e documentação técnica completa em /docs.',
  },
  {
    criterion: 'Criatividade e inovação',
    weight: 'Peso 1',
    tieBreaker: '3º critério de desempate',
    evidence:
      'Combinação de jornada territorial 3D determinística e acessível com 8 módulos analíticos, sistema de 5 Perspectivas e trilha verificável de quarentena/governança.',
  },
  {
    criterion: 'Potencial de escala',
    weight: 'Peso 1',
    tieBreaker: '—',
    evidence:
      'Arquitetura desacoplada pronta para 5.570 municípios via PostGIS GiST, Valkey, Martin/PMTiles e conectores federados Conecta gov.br sem vendor lock-in.',
  },
  {
    criterion: 'Viabilidade financeira',
    weight: 'Peso 1',
    tieBreaker: '—',
    evidence:
      'Stack 100% open-source (Apache-2.0) com estimativa transparente de TCO em 3 cenários (piloto estadual, regional e nacional) e baixo custo computacional por consulta.',
  },
];

const COMPONENT_MATRIX = [
  {
    component: 'Consulta Granular (/api/v1/query) + Semântica Espacial (intersects/contains/centroid)',
    status: 'Implementado e testado',
    note: 'Validação estrita (.strict), paginação, projeção de colunas e métricas reais de bytes.',
  },
  {
    component: 'Exportação Seletiva (CSV UTF-8 BOM, JSON, GeoJSON, OOXML .xlsx binário real)',
    status: 'Implementado e testado',
    note: 'ZIP PK\\x03\\x04 real com abas Dados + Proveniência e proteção contra injeção de fórmulas.',
  },
  {
    component: 'Pipeline de Ingestão em Quarentena + Separação Pública/Administrativa',
    status: 'Implementado e testado',
    note: 'SHA-256, validação WGS 84, allowlist pública LGPD e promoção fail-closed via X-TerraCAR-Admin-Token.',
  },
  {
    component: 'Jornada Imersiva 3D + 8 Módulos Analíticos + 5 Perspectivas + PWA',
    status: 'Implementado e testado',
    note: 'Carregamento lazy por rota, fallback acessível e preferência de movimento reduzido.',
  },
  {
    component: 'Camada PostgreSQL/PostGIS (Modo B) — Schema, Índices GiST e Construtor SQL Parametrizado',
    status: 'Implementado parcialmente',
    note: 'Migração SQL e adaptador prontos; execução ao vivo requer provisionamento de DATABASE_URL.',
  },
  {
    component: 'Integração direta SICAR / Conecta gov.br (APIs autenticadas) e MVT binário em produção',
    status: 'Dependente de integração externa',
    note: 'Exige credenciamento institucional formal (MGI/SFB/Conecta gov.br) e infraestrutura Modo B.',
  },
  {
    component: 'OGC API Features / Tiles, GeoParquet, STAC e catálogo DCAT completos',
    status: 'Planejado',
    note: 'Previsto para o ciclo de aceleração (Mar–Jun 2027) sobre infraestrutura PostGIS + Object Storage.',
  },
];

const TCO_SCENARIOS = [
  {
    scenario: 'Cenário 1 — Piloto Estadual (RJ · 92 municípios)',
    infra: '1 instância app (2 vCPU / 4 GB) + PostgreSQL/PostGIS gerenciado + cache leve + object storage 50 GB',
    costEstimate: 'Faixa estimativa: US$ 60–140 / mês (sem licenças proprietárias)',
    capacity: 'Até ~100 mil requisições/dia com cache aquecido',
  },
  {
    scenario: 'Cenário 2 — Escala Regional (3 a 5 UFs)',
    infra: '2 instâncias app + PostGIS 4 vCPU / 16 GB + Valkey + servidor MVT/PMTiles + CDN',
    costEstimate: 'Faixa estimativa: US$ 320–650 / mês',
    capacity: 'Milhões de imóveis rurais com entrega vetorial paginada e tiles pré-gerados',
  },
  {
    scenario: 'Cenário 3 — Escala Nacional (27 UFs · 5.570 municípios)',
    infra: 'Cluster stateless (auto-scaling) + PostGIS réplica leitura + PMTiles em Object Storage/CDN + workers assíncronos de ingestão',
    costEstimate: 'Faixa estimativa: US$ 1.200–2.800 / mês (compatível com nuvem pública / Serpro / Dataprev)',
    capacity: 'Alta disponibilidade nacional com absorção majoritária via CDN e cache de borda',
  },
];

const PROOF_BBOX: [number, number, number, number] = [-42.2, -22.5, -40.95, -21.15];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const SalaEvidenciasPage: React.FC = () => {
  const [impact, setImpact] = useState<ImpactPayload | null>(null);
  const [sources, setSources] = useState<DataSourceRecord[]>([]);
  const [ingestions, setIngestions] = useState<IngestionExecutionRecord[]>([]);
  const [spatialProof, setSpatialProof] = useState<SpatialProofRow[] | null>(null);
  const [runningSpatial, setRunningSpatial] = useState(false);
  const [benchmark, setBenchmark] = useState<BenchmarkSummary | null>(null);
  const [runningBenchmark, setRunningBenchmark] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    try {
      const [imp, src, ing] = await Promise.all([
        terraCarApi.getImpactMetrics(),
        terraCarApi.getSources(),
        terraCarApi.getIngestions(),
      ]);
      setImpact(imp);
      setSources(src.sources);
      setIngestions(ing.executions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível carregar os dados da Sala de Evidências.');
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const runSpatialProof = async () => {
    setRunningSpatial(true);
    setError(null);
    try {
      const predicates: Array<{ key: 'intersects' | 'contains' | 'centroid'; label: string }> = [
        { key: 'intersects', label: 'intersects (sobreposição de envoltória)' },
        { key: 'contains', label: 'contains (inteiramente contido no BBOX)' },
        { key: 'centroid', label: 'centroid (centroide municipal no BBOX)' },
      ];
      const responses: QueryResultPayload[] = await Promise.all(
        predicates.map((p) =>
          terraCarApi.runQuery({
            dataset: 'municipios_rj',
            operator: 'AND',
            bbox: PROOF_BBOX,
            spatialPredicate: p.key,
            columns: ['ibgeCode', 'name', 'areaHa'],
            page: 1,
            pageSize: 50,
          }),
        ),
      );

      setSpatialProof(
        predicates.map((p, idx) => ({
          predicate: p.key,
          label: p.label,
          totalMatching: responses[idx].totalMatching,
          responseBytes: responses[idx].transferMetrics.responseBytes,
          executionMs: responses[idx].transferMetrics.executionMs,
          sampleNames: responses[idx].rows.slice(0, 4).map((r) => String(r.name ?? '')),
        })),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao executar prova de semântica espacial.');
    } finally {
      setRunningSpatial(false);
    }
  };

  const runLiveBenchmark = async () => {
    setRunningBenchmark(true);
    setError(null);
    try {
      const res = await terraCarApi.runBenchmark();
      setBenchmark(res);
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao executar benchmark ao vivo.');
    } finally {
      setRunningBenchmark(false);
    }
  };

  const triggerProofXlsx = async () => {
    try {
      const exp = await terraCarApi.downloadExport('xlsx', {
        dataset: 'municipios_rj',
        operator: 'AND',
        bbox: PROOF_BBOX,
        spatialPredicate: 'intersects',
        columns: ['ibgeCode', 'name', 'mesoregion', 'areaHa', 'harvestedAreaHa2023'],
      });
      setExportNotice(
        `Planilha OOXML real gerada: ${exp.filename} (${exp.recordCount} registros · ${formatBytes(exp.byteLength)} · ZIP PK\\x03\\x04 com abas Dados e Proveniência).`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao gerar exportação XLSX.');
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12 space-y-10">
      {/* Header */}
      <header className="pb-6 border-b border-[#171A17]/12 space-y-3">
        <div className="text-xs font-mono-data text-[#004D32]">
          Sala de Evidências · InovaCAR Ciclo 1 (Edital nº 299/2026) · Desafio 3 — Ampliando o acesso aos dados do CAR
        </div>
        <h1 className="headline-chapter text-[#142D28]">
          Evidências Técnicas, Governança e Prontidão Institucional
        </h1>
        <p className="text-sm sm:text-base text-[#434E46] max-w-4xl leading-relaxed">
          Ambiente dedicado à verificação objetiva do Terra CAR por bancas técnicas, órgãos ambientais e sociedade civil.
          Todas as provas abaixo executam requisições reais contra o Núcleo Express desta instância, distinguindo de forma
          explícita o que está implementado em código, o que é demonstração controlada e o que depende de credenciamento
          institucional externo.
        </p>
        <div className="pt-1 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#5C6860]">
          <span>
            Solução tecnológica independente — não representa sistema oficial do Governo Federal, MGI, FBDS, Enap ou Impact Hub.
          </span>
          <a
            href="https://desafios.enap.gov.br/desafios/inova-car/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[#004D32] font-medium hover:underline"
          >
            <span>Portal oficial InovaCAR (Enap)</span>
            <ExternalLink className="w-3 h-3" aria-hidden="true" />
          </a>
        </div>
      </header>

      {error && (
        <div role="alert" className="p-4 bg-[#FEE2E2] border border-[#991B1B]/30 text-xs text-[#991B1B]">
          {error}
        </div>
      )}

      {exportNotice && (
        <div role="status" className="p-4 bg-[#DFE9D4]/80 border border-[#004D32]/25 text-xs text-[#142D28] flex justify-between gap-4">
          <span>{exportNotice}</span>
          <button type="button" onClick={() => setExportNotice(null)} className="underline font-semibold cursor-pointer">
            Fechar
          </button>
        </div>
      )}

      {/* 1. Edital Alignment Matrix */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#142D28]">
              1. Aderência ao Desafio 3 e Critérios do Edital nº 299/2026
            </h2>
            <p className="text-sm text-[#434E46] mt-1">
              Resposta técnica estruturada aos cinco critérios oficiais de avaliação da Fase 1 (inscrições até 22/01/2027 · meta interna 19/01/2027).
            </p>
          </div>
          <Link
            to="/consulta"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#004D32] hover:underline"
          >
            <span>Abrir módulo Consulta Granular</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="bg-white border border-[#171A17]/12 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-[#F6F6F0] border-b border-[#171A17]/12 text-xs text-[#5C6860] uppercase tracking-wider">
                <th className="py-3 px-4 font-semibold">Critério oficial</th>
                <th className="py-3 px-4 font-semibold whitespace-nowrap">Peso</th>
                <th className="py-3 px-4 font-semibold whitespace-nowrap">Desempate</th>
                <th className="py-3 px-4 font-semibold">Evidência verificável no Terra CAR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#171A17]/10">
              {EDITAL_CRITERIA.map((row) => (
                <tr key={row.criterion} className="align-top">
                  <td className="py-3.5 px-4 font-semibold text-[#171A17]">{row.criterion}</td>
                  <td className="py-3.5 px-4 font-mono-data text-[#004D32] whitespace-nowrap">{row.weight}</td>
                  <td className="py-3.5 px-4 text-xs text-[#5C6860] whitespace-nowrap">{row.tieBreaker}</td>
                  <td className="py-3.5 px-4 text-[#434E46]">{row.evidence}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 2. Live Interactive Proofs Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Proof A: Explicit Spatial Semantics + OOXML Export */}
        <div className="bg-white border border-[#171A17]/12 p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="text-xs font-mono-data text-[#004D32]">PROVA AO VIVO A · SEMÂNTICA ESPACIAL</div>
              <Layers className="w-4 h-4 text-[#004D32]" aria-hidden="true" />
            </div>
            <h2 className="font-display text-xl font-bold text-[#142D28]">
              Comparação determinística: intersects vs. contains vs. centroid
            </h2>
            <p className="text-xs text-[#434E46] leading-relaxed">
              Executa três consultas reais em <code className="font-mono-data">POST /api/v1/query</code> sobre os 92
              municípios oficiais do RJ com recorte WGS 84 <code className="font-mono-data">[-42.20, -22.50, -40.95, -21.15]</code> e projeção de 3 colunas.
            </p>

            {spatialProof ? (
              <div className="border-t border-[#171A17]/10 pt-4 space-y-3">
                {spatialProof.map((item) => (
                  <div key={item.predicate} className="pb-3 border-b border-[#171A17]/8 last:border-b-0">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono-data font-semibold text-[#171A17]">{item.label}</span>
                      <span className="font-mono-data tabular-nums text-[#004D32] font-semibold">
                        {item.totalMatching} municípios · {formatBytes(item.responseBytes)} · {item.executionMs} ms
                      </span>
                    </div>
                    <p className="text-[11px] text-[#5C6860] mt-1">
                      Amostra: {item.sampleNames.join(', ') || '—'}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#5C6860] italic">
                Acione a verificação abaixo para consultar o servidor e comprovar a diferença geométrica real entre os três predicados.
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2 pt-2">
            <button
              type="button"
              onClick={runSpatialProof}
              disabled={runningSpatial}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#142D28] text-[#C5F64A] hover:bg-[#004D32] disabled:opacity-50 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{runningSpatial ? 'Consultando API...' : 'Executar prova espacial ao vivo'}</span>
            </button>
            <button
              type="button"
              onClick={triggerProofXlsx}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold border border-[#171A17]/20 text-[#171A17] hover:bg-[#DFE9D4]/50 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Baixar prova OOXML (.xlsx)</span>
            </button>
          </div>
        </div>

        {/* Proof B: Live Efficiency Benchmark (Scenario A vs B) */}
        <div className="bg-white border border-[#171A17]/12 p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="text-xs font-mono-data text-[#004D32]">PROVA AO VIVO B · EFICIÊNCIA OPERACIONAL</div>
              <Zap className="w-4 h-4 text-[#004D32]" aria-hidden="true" />
            </div>
            <h2 className="font-display text-xl font-bold text-[#142D28]">
              Cenário A (carga integral) vs. Cenário B (acesso granular Terra CAR)
            </h2>
            <p className="text-xs text-[#434E46] leading-relaxed">
              Executa 10 repetições reais em <code className="font-mono-data">POST /api/v1/benchmark</code> medindo volume
              transferido, latência média em cache frio vs. quente e consumo de heap Node.js.
            </p>

            {benchmark ? (
              <div className="grid grid-cols-2 gap-3 pt-2 text-xs">
                <div className="p-3 bg-[#F6F6F0]">
                  <div className="text-[#5C6860]">Redução vs. GeoJSON integral</div>
                  <div className="font-display text-2xl font-bold text-[#004D32] tabular-nums mt-0.5">
                    -{benchmark.results.reductionVsGeoJsonPct}%
                  </div>
                  <div className="font-mono-data text-[11px] text-[#5C6860] tabular-nums">
                    {formatBytes(benchmark.results.selectiveQueryBytes)} vs {formatBytes(benchmark.results.fullGeoJsonBytes)}
                  </div>
                </div>
                <div className="p-3 bg-[#F6F6F0]">
                  <div className="text-[#5C6860]">Redução vs. tabela completa</div>
                  <div className="font-display text-2xl font-bold text-[#004D32] tabular-nums mt-0.5">
                    -{benchmark.results.reductionVsTabularPct}%
                  </div>
                  <div className="font-mono-data text-[11px] text-[#5C6860] tabular-nums">
                    {benchmark.results.matchingRecords} registros retornados
                  </div>
                </div>
                <div className="p-3 bg-[#F6F6F0]">
                  <div className="text-[#5C6860]">Latência média (frio / quente)</div>
                  <div className="font-mono-data text-sm font-semibold text-[#171A17] tabular-nums mt-1">
                    {benchmark.results.coldQueryAvgMs} ms / {benchmark.results.warmCacheAvgMs} ms
                  </div>
                </div>
                <div className="p-3 bg-[#F6F6F0]">
                  <div className="text-[#5C6860]">Memória heap</div>
                  <div className="font-mono-data text-sm font-semibold text-[#171A17] tabular-nums mt-1">
                    {benchmark.results.heapUsedMb} MB
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#5C6860] italic">
                Nenhum benchmark disparado nesta sessão. Clique abaixo para gerar uma medição real no servidor.
              </p>
            )}
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={runLiveBenchmark}
              disabled={runningBenchmark}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#004D32] text-white hover:bg-[#142D28] disabled:opacity-50 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{runningBenchmark ? 'Medindo servidor...' : 'Executar benchmark reproduzível'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* 3. PostGIS Mode B Preview & Impact Targets */}
      {impact && (
        <section className="bg-[#142D28] text-[#E8EAE2] p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E8EAE2]/12 pb-4">
            <div>
              <div className="text-xs font-mono-data text-[#C5F64A]">
                ARQUITETURA DE ESCALA · MODO A (PROTÓTIPO) → MODO B (POSTGRESQL/POSTGIS)
              </div>
              <h2 className="font-display text-2xl font-bold mt-1">
                Adaptador SQL Parametrizado e Metas de Engenharia
              </h2>
            </div>
            <div className="text-xs font-mono-data text-[#A6BBC4] flex items-center gap-1.5">
              <Database className="w-4 h-4 text-[#C5F64A]" aria-hidden="true" />
              <span>{impact.postgisAdapterPreview.status.mode}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-2">
              <div className="text-xs text-[#A6BBC4]">
                Prévia real gerada por <code className="text-[#C5F64A]">server/repositories/postgisAdapter.ts</code> ({impact.postgisAdapterPreview.parameterCount} parâmetros posicionais <code className="text-[#C5F64A]">$1..$N</code> — zero interpolação de entrada do usuário):
              </div>
              <pre className="p-4 bg-[#0C1D1A] text-[#C5F64A] text-xs font-mono-data overflow-x-auto whitespace-pre-wrap leading-relaxed">
                {impact.postgisAdapterPreview.sampleParameterizedQuery}
              </pre>
              <div className="text-[11px] text-[#A6BBC4]">
                Índices GiST e B-tree definidos em <code className="text-[#E8EAE2]">infra/migrations/001_initial_postgis.sql</code>:{' '}
                {impact.postgisAdapterPreview.status.spatialIndexesExpected.join(' · ')}
              </div>
            </div>

            <div className="lg:col-span-5 space-y-2.5">
              <div className="text-xs font-semibold text-[#E8EAE2]">Metas mensuráveis do Desafio 3</div>
              <ul className="divide-y divide-[#E8EAE2]/12 text-xs">
                {impact.engineeringTargets.map((t) => (
                  <li key={t.id} className="py-2.5">
                    <div className="font-semibold text-[#E8EAE2]">{t.metric}</div>
                    <div className="text-[#C5F64A] font-mono-data mt-0.5">{t.target}</div>
                    <div className="text-[#A6BBC4] text-[11px] mt-0.5">{t.status}</div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      {/* 4. Governance, LGPD & Honest Source Availability */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#171A17]/12 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold text-[#142D28]">
              2. Segurança, LGPD e Quarentena de Ingestão
            </h2>
            <ShieldCheck className="w-5 h-5 text-[#004D32]" aria-hidden="true" />
          </div>
          <ul className="space-y-2.5 text-xs text-[#434E46] leading-relaxed">
            <li>
              <strong className="text-[#171A17]">Separação pública vs. administrativa:</strong> uploads de usuários entram
              exclusivamente em quarentena isolada (<code className="font-mono-data">classification: unverified</code>) e
              jamais são auto-publicados como oficiais. A promoção administrativa (<code className="font-mono-data">POST /api/v1/admin/ingestions/:id/publish</code>) falha fechada com HTTP 403 quando <code className="font-mono-data">TERRACAR_ADMIN_TOKEN</code> não está configurado ou não confere.
            </li>
            <li>
              <strong className="text-[#171A17]">Minimização de dados pessoais (LGPD):</strong> allowlist positiva de
              atributos públicos cadastrais combinada com bloqueio explícito de CPF, CNPJ, nomes de proprietários, e-mail,
              telefone e endereços.
            </li>
            <li>
              <strong className="text-[#171A17]">Proteção de borda:</strong> CSP restritiva, rate limiting, validação
              estrita Zod (<code className="font-mono-data">.strict()</code>), sondagem externa restrita a domínios oficiais
              e sanitização contra injeção de fórmulas em CSV/XLSX.
            </li>
          </ul>
          <div className="pt-2 border-t border-[#171A17]/10 text-xs text-[#5C6860] flex items-center justify-between">
            <span>Execuções de quarentena registradas nesta sessão: <strong className="text-[#171A17] font-mono-data">{ingestions.length}</strong></span>
            <Link to="/monitor" className="text-[#004D32] font-medium hover:underline">
              Ver trilha no Monitor →
            </Link>
          </div>
        </div>

        <div className="bg-white border border-[#171A17]/12 p-6 space-y-4">
          <h2 className="font-display text-xl font-bold text-[#142D28]">
            3. Disponibilidade Real das Fontes Externas ({sources.length})
          </h2>
          <p className="text-xs text-[#434E46]">
            Nenhuma fonte indisponível ou dependente de credenciamento é mascarada como integração ativa.
          </p>
          <ul className="divide-y divide-[#171A17]/10 text-xs max-h-60 overflow-y-auto pr-1">
            {sources.map((src) => (
              <li key={src.id} className="py-2 flex items-start justify-between gap-3">
                <div>
                  <div className="font-semibold text-[#171A17]">{src.name}</div>
                  <div className="text-[#5C6860]">{src.institution}</div>
                </div>
                <span
                  className={`shrink-0 font-medium ${
                    src.status === 'Verificada e funcional'
                      ? 'text-[#004D32]'
                      : src.status === 'Dependente de credenciais' || src.status === 'Dependente de importação manual'
                        ? 'text-[#9A5B00]'
                        : 'text-[#434E46]'
                  }`}
                >
                  {src.status}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 5. Transparent 3-Scenario TCO */}
      <section className="space-y-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#142D28]">
            4. Viabilidade Financeira e Sustentabilidade Aberta (TCO em 3 Cenários)
          </h2>
          <p className="text-sm text-[#434E46] mt-1">
            Estimativas arquiteturais transparentes com stack 100% open-source (Apache-2.0, zero licenças proprietárias de SIG). Valores são referências de planejamento técnico, não cotações comerciais vinculantes.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {TCO_SCENARIOS.map((item) => (
            <div key={item.scenario} className="bg-white border border-[#171A17]/12 p-5 space-y-2.5">
              <h3 className="font-display font-bold text-base text-[#142D28]">{item.scenario}</h3>
              <p className="text-xs text-[#434E46] leading-relaxed">{item.infra}</p>
              <div className="pt-2 border-t border-[#171A17]/10 text-xs font-mono-data text-[#004D32] font-semibold">
                {item.costEstimate}
              </div>
              <p className="text-[11px] text-[#5C6860]">{item.capacity}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 6. Honest Component Status Matrix */}
      <section className="space-y-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#142D28]">
            5. Matriz Honesta de Maturidade dos Componentes
          </h2>
          <p className="text-sm text-[#434E46] mt-1">
            Separação objetiva entre funcionalidades verificadas no protótipo atual e evoluções planejadas para a fase de aceleração (Mar–Jun 2027).
          </p>
        </div>

        <div className="bg-white border border-[#171A17]/12 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F6F6F0] border-b border-[#171A17]/12 text-[#5C6860] uppercase tracking-wider">
                <th className="py-3 px-4 font-semibold">Componente</th>
                <th className="py-3 px-4 font-semibold whitespace-nowrap">Estado atual</th>
                <th className="py-3 px-4 font-semibold">Observação verificável</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#171A17]/10">
              {COMPONENT_MATRIX.map((row) => (
                <tr key={row.component}>
                  <td className="py-3 px-4 font-semibold text-[#171A17]">{row.component}</td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center gap-1 font-medium ${
                        row.status === 'Implementado e testado'
                          ? 'text-[#004D32]'
                          : row.status === 'Dependente de integração externa'
                            ? 'text-[#9A5B00]'
                            : 'text-[#434E46]'
                      }`}
                    >
                      {row.status === 'Implementado e testado' && (
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      {row.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-[#434E46]">{row.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

export default SalaEvidenciasPage;
