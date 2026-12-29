import React, { useCallback, useEffect, useState } from 'react';
import { Activity, CheckCircle2, Play, RefreshCw, ShieldAlert, ShieldCheck, Zap } from 'lucide-react';
import { terraCarApi } from '../../services/terraCarApi';
import type { DataSourceRecord, IngestionExecutionRecord, OperationalMetrics } from '../../types/terracar';

interface BenchmarkResult {
  executedAt: string;
  environment: string;
  repetitions: number;
  dataset: string;
  queryTested: string;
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

interface ProbeOutcome {
  reachable: boolean;
  statusCode: number | null;
  latencyMs: number;
  checkedAt: string;
  note: string;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const MonitorPage: React.FC = () => {
  const [metrics, setMetrics] = useState<OperationalMetrics | null>(null);
  const [sources, setSources] = useState<DataSourceRecord[]>([]);
  const [ingestions, setIngestions] = useState<IngestionExecutionRecord[]>([]);
  const [postgisMode, setPostgisMode] = useState<string>('MODE_A_IN_MEMORY_SNAPSHOT');
  const [probeResults, setProbeResults] = useState<Record<string, ProbeOutcome>>({});
  const [probingId, setProbingId] = useState<string | null>(null);
  const [benchmark, setBenchmark] = useState<BenchmarkResult | null>(null);
  const [runningBenchmark, setRunningBenchmark] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [m, s, ing] = await Promise.all([
        terraCarApi.getMetrics(),
        terraCarApi.getSources(),
        terraCarApi.getIngestions(),
      ]);
      setMetrics(m);
      setSources(s.sources);
      setIngestions(ing.executions);
      setPostgisMode(ing.postgis.mode);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao carregar telemetria operacional.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleProbe = async (sourceId: string) => {
    setProbingId(sourceId);
    try {
      const res = await terraCarApi.probeSource(sourceId);
      setProbeResults((prev) => ({
        ...prev,
        [sourceId]: {
          reachable: res.reachable,
          statusCode: res.statusCode,
          latencyMs: res.latencyMs,
          checkedAt: res.checkedAt,
          note: res.note,
        },
      }));
    } catch (err) {
      setProbeResults((prev) => ({
        ...prev,
        [sourceId]: {
          reachable: false,
          statusCode: null,
          latencyMs: 0,
          checkedAt: new Date().toISOString(),
          note: err instanceof Error ? err.message : 'Erro ao sondar fonte.',
        },
      }));
    } finally {
      setProbingId(null);
    }
  };

  const handleRunBenchmark = async () => {
    setRunningBenchmark(true);
    try {
      const res = await terraCarApi.runBenchmark();
      setBenchmark(res);
      // Refresh operational metrics after benchmark execution
      const updated = await terraCarApi.getMetrics();
      setMetrics(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao executar benchmark.');
    } finally {
      setRunningBenchmark(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
      <header className="pb-8 border-b border-[#171A17]/12 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#004D32]">
            Monitor operacional e desempenho
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#171A17] mt-2 leading-[1.08]">
            Transparência de fontes e eficiência medida
          </h1>
          <p className="mt-3 text-base text-[#434E46] leading-relaxed">
            Acompanhamento real da disponibilidade dos conectores públicos, das métricas desta instância do Núcleo
            Terra CAR e do Laboratório de Performance reproduzível.
          </p>
        </div>
        <button
          type="button"
          onClick={loadData}
          disabled={loading}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#171A17] border border-[#171A17]/20 hover:border-[#004D32] hover:text-[#004D32] px-4 py-2 rounded-lg transition-colors self-start lg:self-auto cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Atualizar leituras
        </button>
      </header>

      {error && (
        <div className="mt-6 p-4 bg-[#991B1B]/6 border border-[#991B1B]/25 rounded-lg text-sm text-[#991B1B]">
          {error}
        </div>
      )}

      {/* Distinction Notice */}
      <section className="mt-6 bg-white border border-[#171A17]/12 rounded-xl p-5 grid grid-cols-1 md:grid-cols-3 gap-6 text-xs text-[#434E46]">
        <div>
          <p className="font-semibold text-[#004D32]">1. Métricas internas desta instância</p>
          <p className="mt-1">
            Requisições, taxa de cache, latência p50/p95 e economia de transferência são medidos em tempo real pelo
            servidor Express desta aplicação.
          </p>
        </div>
        <div>
          <p className="font-semibold text-[#171A17]">2. Disponibilidade de fontes públicas</p>
          <p className="mt-1">
            Sondagem sob demanda restrita a domínios oficiais autorizados (allowlist anti-SSRF), registrando código HTTP
            e tempo de resposta reais.
          </p>
        </div>
        <div>
          <p className="font-semibold text-[#9A5B00]">3. Filas internas do SICAR (indisponíveis)</p>
          <p className="mt-1">
            Filas de análise dinamizada e métricas operacionais internas do governo federal exigem acesso restrito
            (Conecta gov.br) e não são simuladas aqui.
          </p>
        </div>
      </section>

      {/* Live Metrics Strip */}
      {metrics && (
        <section aria-label="Métricas operacionais da instância" className="mt-8">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-xl font-bold text-[#171A17]">
              Telemetria real do Núcleo ({metrics.mode === 'prototype' ? 'Modo A — Protótipo Local' : 'Modo B — Produção'})
            </h2>
            <span className="text-xs font-mono text-[#5C6860] tabular-nums">
              Tempo ativo: {metrics.uptimeSeconds}s
            </span>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#171A17]/12 rounded-xl p-5">
              <p className="text-xs text-[#5C6860]">Requisições processadas</p>
              <p className="font-display text-3xl font-bold text-[#171A17] tabular-nums mt-1">
                {metrics.totalRequests.toLocaleString('pt-BR')}
              </p>
              <p className="text-xs text-[#5C6860] mt-1 tabular-nums">
                Erros registrados: {metrics.errorCount}
              </p>
            </div>

            <div className="bg-white border border-[#171A17]/12 rounded-xl p-5">
              <p className="text-xs text-[#5C6860]">Latência (p50 / p95)</p>
              <p className="font-display text-3xl font-bold text-[#171A17] tabular-nums mt-1">
                {metrics.latencyP50Ms.toFixed(1)}
                <span className="text-sm font-normal text-[#5C6860] ml-1">ms</span>
              </p>
              <p className="text-xs text-[#5C6860] mt-1 tabular-nums">
                p95: {metrics.latencyP95Ms.toFixed(1)} ms
              </p>
            </div>

            <div className="bg-white border border-[#171A17]/12 rounded-xl p-5">
              <p className="text-xs text-[#5C6860]">Eficiência de cache</p>
              <p className="font-display text-3xl font-bold text-[#004D32] tabular-nums mt-1">
                {metrics.cacheHitRatePct.toFixed(1)}%
              </p>
              <p className="text-xs text-[#5C6860] mt-1 tabular-nums">
                {metrics.cacheHits} acertos · {metrics.cacheMisses} perdas
              </p>
            </div>

            <div className="bg-white border border-[#171A17]/12 rounded-xl p-5">
              <p className="text-xs text-[#5C6860]">Economia em consultas seletivas</p>
              <p className="font-display text-3xl font-bold text-[#004D32] tabular-nums mt-1">
                {metrics.transferReductionPct.toFixed(1)}%
              </p>
              <p className="text-xs text-[#5C6860] mt-1 tabular-nums">
                {formatBytes(metrics.bytesTransferred)} vs {formatBytes(metrics.baselineFullBytes)}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Reproducible Performance Laboratory */}
      <section className="mt-10 bg-white border border-[#171A17]/12 rounded-xl p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#171A17]/10">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#004D32]">
              Laboratório de Performance
            </p>
            <h2 className="font-display text-2xl font-bold text-[#171A17] mt-1">
              Benchmark reproduzível: consulta seletiva vs carga integral
            </h2>
            <p className="text-sm text-[#434E46] mt-1">
              Executa 10 repetições reais no servidor comparando o volume da malha completa do RJ (92 municípios) contra
              uma consulta filtrada com projeção de colunas e cache aquecido.
            </p>
          </div>
          <button
            type="button"
            onClick={handleRunBenchmark}
            disabled={runningBenchmark}
            className="inline-flex items-center gap-2 text-sm font-medium text-white bg-[#004D32] hover:bg-[#003b26] disabled:opacity-60 px-5 py-2.5 rounded-lg transition-colors shrink-0 cursor-pointer"
          >
            <Play className="w-4 h-4" />
            {runningBenchmark ? 'Executando medição...' : 'Executar benchmark agora'}
          </button>
        </div>

        {benchmark ? (
          <div className="mt-6 space-y-5">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-[#F7F8F3] rounded-lg p-4">
                <p className="text-xs text-[#5C6860]">Redução vs GeoJSON completo</p>
                <p className="font-display text-2xl font-bold text-[#004D32] tabular-nums mt-1">
                  {benchmark.results.reductionVsGeoJsonPct}%
                </p>
                <p className="text-xs text-[#5C6860] tabular-nums mt-0.5">
                  {formatBytes(benchmark.results.selectiveQueryBytes)} vs {formatBytes(benchmark.results.fullGeoJsonBytes)}
                </p>
              </div>
              <div className="bg-[#F7F8F3] rounded-lg p-4">
                <p className="text-xs text-[#5C6860]">Redução vs tabela integral</p>
                <p className="font-display text-2xl font-bold text-[#004D32] tabular-nums mt-1">
                  {benchmark.results.reductionVsTabularPct}%
                </p>
                <p className="text-xs text-[#5C6860] tabular-nums mt-0.5">
                  Baseline tabular: {formatBytes(benchmark.results.fullTabularBytes)}
                </p>
              </div>
              <div className="bg-[#F7F8F3] rounded-lg p-4">
                <p className="text-xs text-[#5C6860]">Tempo médio (frio / cache)</p>
                <p className="font-display text-2xl font-bold text-[#171A17] tabular-nums mt-1">
                  {benchmark.results.coldQueryAvgMs} ms / {benchmark.results.warmCacheAvgMs} ms
                </p>
                <p className="text-xs text-[#5C6860] tabular-nums mt-0.5">
                  {benchmark.repetitions} execuções · {benchmark.results.matchingRecords} registros
                </p>
              </div>
              <div className="bg-[#F7F8F3] rounded-lg p-4">
                <p className="text-xs text-[#5C6860]">Memória heap (Node.js)</p>
                <p className="font-display text-2xl font-bold text-[#171A17] tabular-nums mt-1">
                  {benchmark.results.heapUsedMb} MB
                </p>
                <p className="text-xs text-[#5C6860] mt-0.5">{benchmark.environment}</p>
              </div>
            </div>

            <div className="text-xs text-[#5C6860] space-y-1">
              <p>
                <strong className="text-[#171A17]">Consulta avaliada:</strong> {benchmark.queryTested} · Executada em{' '}
                {new Date(benchmark.executedAt).toLocaleString('pt-BR')}
              </p>
              <p>
                <strong className="text-[#171A17]">Escopo e limitações:</strong> {benchmark.limitations.join(' ')}
              </p>
            </div>
          </div>
        ) : (
          <div className="mt-5 flex items-center gap-3 text-sm text-[#5C6860]">
            <Zap className="w-4 h-4 text-[#004D32] shrink-0" />
            <span>
              Nenhuma medição executada nesta sessão. Acione o botão acima para rodar o benchmark ao vivo no servidor.
            </span>
          </div>
        )}
      </section>

      {/* Honest Data Source Connector Registry */}
      <section className="mt-10">
        <div className="mb-4">
          <h2 className="font-display text-2xl font-bold text-[#171A17]">
            Registro oficial de conectores e fontes ({sources.length})
          </h2>
          <p className="text-sm text-[#434E46] mt-1">
            Cada fonte exibe sua situação real de integração. Conectores que exigem credenciais institucionais ou
            importação manual permanecem desabilitados de forma transparente.
          </p>
        </div>

        <div className="bg-white border border-[#171A17]/12 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#171A17]/12 bg-[#F7F8F3] text-xs uppercase tracking-wider text-[#5C6860]">
                  <th className="py-3 px-4 font-semibold">Fonte e instituição</th>
                  <th className="py-3 px-4 font-semibold">Situação real</th>
                  <th className="py-3 px-4 font-semibold">Serviço / Formato</th>
                  <th className="py-3 px-4 font-semibold">Autenticação</th>
                  <th className="py-3 px-4 font-semibold text-right">Sondagem ao vivo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#171A17]/10">
                {sources.map((src) => {
                  const probe = probeResults[src.id];
                  const isVerified = src.status === 'Verificada e funcional';
                  const isBlocked =
                    src.status === 'Dependente de credenciais' || src.status === 'Dependente de importação manual';

                  return (
                    <tr key={src.id} className="align-top hover:bg-[#F7F8F3]/60">
                      <td className="py-4 px-4 max-w-md">
                        <p className="font-semibold text-[#171A17]">{src.name}</p>
                        <p className="text-xs text-[#5C6860] mt-0.5">
                          {src.institution} · {src.coverage}
                        </p>
                        <p className="text-xs text-[#434E46] mt-1.5">{src.limitations[0]}</p>
                        {probe && (
                          <p
                            className={`text-xs font-mono mt-1.5 ${
                              probe.reachable ? 'text-[#004D32]' : 'text-[#991B1B]'
                            }`}
                          >
                            Sonda: {probe.reachable ? `HTTP ${probe.statusCode}` : 'Inacessível'} · {probe.latencyMs}ms —{' '}
                            {probe.note}
                          </p>
                        )}
                      </td>
                      <td className="py-4 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                            isVerified ? 'text-[#004D32]' : isBlocked ? 'text-[#9A5B00]' : 'text-[#434E46]'
                          }`}
                        >
                          {isVerified ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : isBlocked ? (
                            <ShieldAlert className="w-3.5 h-3.5" />
                          ) : (
                            <Activity className="w-3.5 h-3.5" />
                          )}
                          {src.status}
                        </span>
                      </td>
                      <td className="py-4 px-4 text-xs text-[#434E46]">
                        <p className="font-medium text-[#171A17]">{src.serviceType}</p>
                        <p className="text-[#5C6860] mt-0.5">{src.dataFormat}</p>
                      </td>
                      <td className="py-4 px-4 text-xs text-[#434E46] max-w-xs">{src.authRequirement}</td>
                      <td className="py-4 px-4 text-right whitespace-nowrap">
                        {src.verifiedTechnicalUrl ? (
                          <button
                            type="button"
                            disabled={probingId === src.id}
                            onClick={() => handleProbe(src.id)}
                            className="text-xs font-medium text-[#004D32] hover:underline disabled:opacity-50 cursor-pointer"
                          >
                            {probingId === src.id ? 'Testando...' : 'Testar fonte'}
                          </button>
                        ) : (
                          <span className="text-xs text-[#5C6860]">Sem endpoint público</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Controlled Ingestion & Quarantine Audit Table */}
      <section className="mt-10 bg-white border border-[#171A17]/12 rounded-xl p-6 sm:p-8">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[#171A17]/10">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#004D32]">
              Governança de Ingestão e Quarentena
            </p>
            <h2 className="font-display text-2xl font-bold text-[#171A17] mt-1">
              Trilha de validação, quarentena e publicação administrativa
            </h2>
            <p className="text-sm text-[#434E46] mt-1">
              Uploads de sessão passam por checksum SHA-256, validação WGS 84 e allowlist pública (LGPD), permanecendo isolados em quarentena até aprovação administrativa autenticada.
            </p>
          </div>
          <div className="text-xs font-mono-data text-[#5C6860] flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#004D32]" aria-hidden="true" />
            <span>Motor espacial: {postgisMode}</span>
          </div>
        </div>

        {ingestions.length === 0 ? (
          <p className="mt-5 text-sm text-[#5C6860]">
            Nenhuma importação manual registrada nesta sessão. Utilize o Atlas (importar GeoJSON) ou POST /api/v1/import/geojson para testar o pipeline de quarentena.
          </p>
        ) : (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#171A17]/12 bg-[#F7F8F3] text-[#5C6860] uppercase tracking-wider">
                  <th className="py-2.5 px-3 font-semibold">Execução / SHA-256</th>
                  <th className="py-2.5 px-3 font-semibold">Status</th>
                  <th className="py-2.5 px-3 font-semibold">Classificação</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Aceitas / Rejeitadas</th>
                  <th className="py-2.5 px-3 font-semibold text-right">PII bloqueados</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Área geodésica</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#171A17]/10">
                {ingestions.map((ing) => (
                  <tr key={ing.executionId}>
                    <td className="py-3 px-3">
                      <div className="font-mono-data font-semibold text-[#171A17]">{ing.executionId}</div>
                      <div className="font-mono-data text-[#5C6860]">{ing.sha256.slice(0, 16)}… · {ing.sourceLabel}</div>
                    </td>
                    <td className="py-3 px-3 font-medium text-[#171A17]">{ing.status}</td>
                    <td className="py-3 px-3 text-[#434E46]">{ing.classification}</td>
                    <td className="py-3 px-3 text-right font-mono-data tabular-nums">
                      {ing.acceptedCount} / {ing.rejectedCount}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-data tabular-nums text-[#004D32]">
                      {ing.piiFieldsBlocked}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-data tabular-nums">
                      {ing.geodesicAreaTotalHa.toLocaleString('pt-BR')} ha
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};

export default MonitorPage;
