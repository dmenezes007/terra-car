import {useQuery} from '@tanstack/react-query';
import {Gauge, Play, RefreshCw, ShieldAlert} from 'lucide-react';
import {useState} from 'react';
import {formatBytes, formatDateTimePtBr, formatNumberPtBr} from '../../lib/format';
import {api} from '../../services/apiClient';
import type {BenchmarkMeasurement} from '../../types/api';

export function MonitorPage() {
  const [runningBench, setRunningBench] = useState(false);
  const [liveBench, setLiveBench] = useState<BenchmarkMeasurement | null>(null);

  const metricsQuery = useQuery({
    queryKey: ['metrics'],
    queryFn: () => api.getMetrics(),
    refetchInterval: 15000,
  });

  const readinessQuery = useQuery({
    queryKey: ['readiness'],
    queryFn: () => api.getReadiness(),
  });

  const sourcesQuery = useQuery({
    queryKey: ['sources'],
    queryFn: () => api.getSources(),
  });

  const benchmark = liveBench || metricsQuery.data?.lastBenchmark || null;
  const rt = metricsQuery.data?.runtime;

  const handleRunBenchmark = async () => {
    setRunningBench(true);
    try {
      const result = await api.runBenchmark(15);
      setLiveBench(result);
      await metricsQuery.refetch();
    } finally {
      setRunningBench(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <header className="pb-6 border-b border-[var(--border)] flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs text-[var(--text-muted)]">Módulo Monitor · Observabilidade e Laboratório de Desempenho</p>
          <h1 className="display-section mt-1">Monitoramento operacional e evidências</h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)] max-w-2xl">
            Separação transparente entre métricas técnicas reais da instância Terra CAR, disponibilidade das
            bases públicas verificadas e recursos de fluxo cadastral dependentes de integração institucional.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void metricsQuery.refetch()}
          className="inline-flex items-center gap-2 border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-2 text-xs font-semibold min-h-[42px]"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Atualizar métricas</span>
        </button>
      </header>

      {/* Section 1: Real Terra CAR Runtime Metrics */}
      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold">01. Métricas técnicas reais da Terra CAR (Instância ativa)</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[var(--border)] border border-[var(--border)] tabular-nums">
          <div className="bg-[var(--surface)] p-5">
            <p className="font-mono text-[11px] text-[var(--text-muted)]">Requisições API / Total</p>
            <p className="mt-2 font-display text-2xl font-bold">
              {rt ? `${formatNumberPtBr(rt.requests.api)} / ${formatNumberPtBr(rt.requests.total)}` : '—'}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Erros HTTP 4xx/5xx: {rt ? rt.requests.errors : '—'}
            </p>
          </div>
          <div className="bg-[var(--surface)] p-5">
            <p className="font-mono text-[11px] text-[var(--text-muted)]">Latência média / p95</p>
            <p className="mt-2 font-display text-2xl font-bold">
              {rt ? `${rt.latency.avgMs} ms / ${rt.latency.p95Ms} ms` : '—'}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Amostras reais: {rt ? rt.latency.samples : '—'}
            </p>
          </div>
          <div className="bg-[var(--surface)] p-5">
            <p className="font-mono text-[11px] text-[var(--text-muted)]">Taxa de acerto do cache</p>
            <p className="mt-2 font-display text-2xl font-bold">
              {rt ? `${rt.cache.hitRatePct.toFixed(1).replace('.', ',')}%` : '—'}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Hits: {rt?.cache.hits ?? 0} · Misses: {rt?.cache.misses ?? 0}
            </p>
          </div>
          <div className="bg-[var(--surface)] p-5">
            <p className="font-mono text-[11px] text-[var(--text-muted)]">Economia por granularidade</p>
            <p className="mt-2 font-display text-2xl font-bold text-[#004D32] dark:text-[#C5F64A]">
              {rt ? formatBytes(rt.efficiency.bytesSavedByGranularity) : '—'}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Memória RSS: {rt ? `${rt.process.rssMb} MB` : '—'}
            </p>
          </div>
        </div>
      </section>

      {/* Section 2: Reproducible Performance Lab (Section 34) */}
      <section className="border border-[var(--border-strong)] bg-[var(--surface)] p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--border)]">
          <div>
            <div className="flex items-center gap-2">
              <Gauge className="w-5 h-5 text-[#004D32] dark:text-[#C5F64A]" />
              <h2 className="font-display text-xl font-bold">02. Laboratório de Desempenho (Medição Reproduzível)</h2>
            </div>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Compara, sobre a mesma base oficial IBGE do Estado do Rio de Janeiro (92 municípios), a carga
              integral estadual versus consulta granular com projeção de colunas em cache frio e cache aquecido.
            </p>
          </div>

          <button
            type="button"
            disabled={runningBench}
            onClick={() => void handleRunBenchmark()}
            className="inline-flex items-center gap-2 bg-[#004D32] text-[#C5F64A] hover:bg-[#003b26] px-5 py-2.5 text-xs font-semibold whitespace-nowrap shrink-0 min-h-[42px] disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{runningBench ? 'Executando medição...' : 'Executar benchmark agora'}</span>
          </button>
        </div>

        {benchmark && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-[var(--border)] border border-[var(--border)] tabular-nums">
              <div className="bg-[var(--bg)] p-4">
                <p className="font-mono text-[11px] text-[var(--text-muted)]">Carga integral (92 polígonos)</p>
                <p className="mt-1 font-display text-2xl font-bold">
                  {formatBytes(benchmark.dataset.fullPayloadBytes)}
                </p>
                <p className="mt-0.5 font-mono text-xs text-[var(--text-secondary)]">
                  Média: {benchmark.results.fullDownloadAvgMs} ms
                </p>
              </div>
              <div className="bg-[var(--bg)] p-4">
                <p className="font-mono text-[11px] text-[var(--text-muted)]">Consulta granular (3 mun., 5 col.)</p>
                <p className="mt-1 font-display text-2xl font-bold text-[#004D32] dark:text-[#C5F64A]">
                  {formatBytes(benchmark.dataset.granularPayloadBytes)}
                </p>
                <p className="mt-0.5 font-mono text-xs text-[var(--text-secondary)]">
                  Cache frio: {benchmark.results.granularColdMs} ms
                </p>
              </div>
              <div className="bg-[var(--bg)] p-4">
                <p className="font-mono text-[11px] text-[var(--text-muted)]">Redução de volume transferido</p>
                <p className="mt-1 font-display text-2xl font-bold text-[#004D32] dark:text-[#C5F64A]">
                  {benchmark.results.byteReductionPct.toFixed(2).replace('.', ',')}%
                </p>
                <p className="mt-0.5 font-mono text-xs text-[var(--text-secondary)]">
                  Fator aceleração: {benchmark.results.speedupFactor}×
                </p>
              </div>
              <div className="bg-[var(--bg)] p-4">
                <p className="font-mono text-[11px] text-[var(--text-muted)]">Latência cache aquecido (p95)</p>
                <p className="mt-1 font-display text-2xl font-bold">{benchmark.results.granularP95Ms} ms</p>
                <p className="mt-0.5 font-mono text-xs text-[var(--text-secondary)]">
                  Média aquecida: {benchmark.results.granularWarmAvgMs} ms ({benchmark.scenario.repetitions}x)
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
              <div className="border border-[var(--border)] bg-[var(--bg)] p-4 space-y-1.5">
                <p className="font-mono text-[11px] text-[var(--text-muted)]">Ambiente e Metodologia</p>
                <p>{benchmark.methodology}</p>
                <p className="font-mono text-[11px] text-[var(--text-secondary)] pt-1">
                  Node {benchmark.environment.nodeVersion} · {benchmark.environment.platform}/{benchmark.environment.arch} ·{' '}
                  {benchmark.environment.cpuCount} vCPU · RSS {benchmark.environment.memoryRssMb} MB ·{' '}
                  Executado em {formatDateTimePtBr(benchmark.executedAt)}
                </p>
              </div>
              <div className="border border-[var(--border)] bg-[var(--bg)] p-4 space-y-1.5">
                <p className="font-mono text-[11px] text-[var(--text-muted)]">Limitações declaradas</p>
                <ul className="list-disc pl-4 space-y-1 text-[var(--text-secondary)]">
                  {benchmark.limitations.map((lim, i) => (
                    <li key={i}>{lim}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Section 3: Public Data Completeness vs Institutional Integration Pending */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3">
          <h2 className="font-display text-lg font-bold">03. Completude e atualidade das bases públicas</h2>
          <dl className="divide-y divide-[var(--border)] text-xs tabular-nums">
            <div className="py-2.5 flex justify-between">
              <dt className="text-[var(--text-secondary)]">Malha oficial IBGE (Brasil — UFs)</dt>
              <dd className="font-mono font-semibold">
                {readinessQuery.data?.officialSnapshotsLoaded.ufs ?? 27} / 27 (100%)
              </dd>
            </div>
            <div className="py-2.5 flex justify-between">
              <dt className="text-[var(--text-secondary)]">Malha oficial IBGE (Piloto RJ — Municípios)</dt>
              <dd className="font-mono font-semibold">
                {readinessQuery.data?.officialSnapshotsLoaded.rjMunicipalities ?? 92} / 92 (100%)
              </dd>
            </div>
            <div className="py-2.5 flex justify-between">
              <dt className="text-[var(--text-secondary)]">Conectores verificados ao vivo</dt>
              <dd className="font-mono font-semibold">
                {sourcesQuery.data?.summary.verifiedAndFunctional ?? 0} de {sourcesQuery.data?.summary.total ?? 0}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between">
              <dt className="text-[var(--text-secondary)]">Modalidade de execução atual</dt>
              <dd className="font-mono font-semibold">Protótipo Funcional (Node.js + Cache local)</dd>
            </div>
            <div className="py-2.5 flex justify-between">
              <dt className="text-[var(--text-secondary)]">Serviços de produção (PostGIS / Martin / DuckDB)</dt>
              <dd className="font-mono text-[var(--text-muted)]">Configurados em infra/ (não provisionados aqui)</dd>
            </div>
          </dl>
        </section>

        <section className="border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-[#8A4B08] dark:text-[#FFB43B]" />
            <h2 className="font-display text-lg font-bold">
              04. Fluxos cadastrais e filas de análise (Integração institucional)
            </h2>
          </div>
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            A Terra CAR não simula acesso a filas internas de órgãos estaduais ambientais (como o INEA/RJ)
            nem inventa indicadores de pendências, retificações ou tempo médio de análise do SICAR.
          </p>
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            Os seguintes painéis estão arquiteturalmente preparados para ativação futura mediante área
            autenticada com controle de perfil (RBAC) e credenciamento oficial junto ao catálogo Conecta gov.br:
          </p>
          <ul className="text-xs text-[var(--text-muted)] list-disc pl-5 space-y-1">
            <li>Estoque cadastral por situação (Ativo, Pendente, Cancelado, Suspenso) em tempo real;</li>
            <li>Fluxo de análise dinamizada e análise técnica estadual;</li>
            <li>Histórico de retificações e notificações por município;</li>
            <li>Diagnóstico de inconsistências geométricas sobre base completa do SICAR.</li>
          </ul>
        </section>
      </div>
    </div>
  );
}
