import {useQuery} from '@tanstack/react-query';
import {CheckCircle2, Code2, ExternalLink, FileUp, Play, RefreshCw} from 'lucide-react';
import React, {useState} from 'react';
import {formatDateTimePtBr, formatNumberPtBr} from '../../lib/format';
import {api} from '../../services/apiClient';
import type {ConnectorStatus} from '../../types/api';

function connectorStatusClass(status: ConnectorStatus): string {
  switch (status) {
    case 'Verificada e funcional':
      return 'text-[#004D32] dark:text-[#7CE39E]';
    case 'Funcional com limitações':
      return 'text-[#1D6E8F] dark:text-[#6BC5E8]';
    case 'Dependente de importação manual':
    case 'Dependente de credenciais':
      return 'text-[#8A4B08] dark:text-[#FFB43B]';
    default:
      return 'text-[#B42318] dark:text-[#F97066]';
  }
}

export function DadosPage() {
  const [tab, setTab] = useState<'catalogo' | 'conectores' | 'importar' | 'openapi'>('catalogo');
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [verifyFeedback, setVerifyFeedback] = useState<Record<string, string>>({});

  // Official SICAR manual import state
  const [importFeedback, setImportFeedback] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  // API Playground state
  const [playgroundEndpoint, setPlaygroundEndpoint] = useState('/api/v1/territories?nivel=municipio&pageSize=5');
  const [playgroundOutput, setPlaygroundOutput] = useState<string>('');
  const [playgroundLoading, setPlaygroundLoading] = useState(false);

  const datasetsQuery = useQuery({
    queryKey: ['datasets'],
    queryFn: () => api.getDatasets(),
  });

  const sourcesQuery = useQuery({
    queryKey: ['sources'],
    queryFn: () => api.getSources(),
  });

  const openApiQuery = useQuery({
    queryKey: ['openapi'],
    queryFn: () => api.getOpenApi(),
    enabled: tab === 'openapi',
  });

  const handleVerifyConnector = async (id: string) => {
    setVerifyingId(id);
    try {
      const res = await api.verifySource(id);
      setVerifyFeedback((prev) => ({...prev, [id]: res.message}));
      await sourcesQuery.refetch();
    } catch (err) {
      setVerifyFeedback((prev) => ({
        ...prev,
        [id]: err instanceof Error ? err.message : 'Erro na verificação.',
      }));
    } finally {
      setVerifyingId(null);
    }
  };

  const handleSicarFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    setImportFeedback(null);

    if (file.size > 1.8 * 1024 * 1024) {
      setImportError('Limite de segurança do protótipo: envie arquivos GeoJSON de até 1,8 MB.');
      return;
    }

    setImporting(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const result = await api.importSicarGeoJson(file.name, parsed);
      setImportFeedback(
        `Importação concluída: ${formatNumberPtBr(result.importedCount)} feições validadas (${formatNumberPtBr(result.totalGeodesicHa, 2)} ha geodésicos). ${result.privacyNote}`
      );
      await datasetsQuery.refetch();
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Arquivo GeoJSON inválido.');
    } finally {
      setImporting(false);
    }
  };

  const handleRunPlayground = async () => {
    setPlaygroundLoading(true);
    try {
      const res = await fetch(playgroundEndpoint);
      const json = await res.json();
      setPlaygroundOutput(JSON.stringify(json, null, 2));
    } catch (err) {
      setPlaygroundOutput(`Erro: ${err instanceof Error ? err.message : 'falha de rede'}`);
    } finally {
      setPlaygroundLoading(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <header className="pb-6 border-b border-[var(--border)]">
        <p className="font-mono text-xs text-[var(--text-muted)]">Módulo Dados · Hub Aberto, Conectores e OpenAPI 3.1</p>
        <h1 className="display-section mt-1">Catálogo de dados e interoperabilidade</h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)] max-w-3xl">
          Consulte o dicionário completo de atributos, audite o estado real de cada conector oficial,
          importe arquivos oficiais baixados do SICAR com anonimização automática (LGPD) e teste a API
          versionada OpenAPI 3.1.
        </p>

        <div className="mt-5 flex flex-wrap gap-1.5 border border-[var(--border)] bg-[var(--surface)] p-1 w-fit">
          {(
            [
              {id: 'catalogo', label: 'Catálogo e Dicionário'},
              {id: 'conectores', label: 'Registro de Conectores'},
              {id: 'importar', label: 'Importação Oficial SICAR'},
              {id: 'openapi', label: 'OpenAPI 3.1 & Playground'},
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap min-h-[38px] ${
                tab === t.id
                  ? 'bg-[#004D32] text-[#C5F64A]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </header>

      {/* TAB 1: DATASETS CATALOG & ATTRIBUTE DICTIONARY */}
      {tab === 'catalogo' && (
        <div className="space-y-6">
          {datasetsQuery.data?.items.map((ds) => (
            <section key={ds.id} className="border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4">
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-xs text-[var(--text-muted)]">
                    {ds.status} · {ds.institution} · Ref. {ds.referenceDate}
                  </p>
                  <h2 className="mt-1 font-display text-xl font-bold">{ds.title}</h2>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    Cobertura: {ds.coverage} · Periodicidade: {ds.updateFrequency} · Licença: {ds.license}
                  </p>
                </div>
                <div className="font-mono text-xs tabular-nums text-right shrink-0">
                  <div className="font-bold">{formatNumberPtBr(ds.recordCount)} registros</div>
                  <div className="text-[var(--text-muted)]">{ds.format.join(' · ')}</div>
                </div>
              </div>

              <div className="overflow-x-auto border-t border-[var(--border)] pt-3">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="font-mono text-[11px] text-[var(--text-muted)] border-b border-[var(--border)]">
                    <tr>
                      <th className="py-2 pr-4">Atributo</th>
                      <th className="py-2 px-4">Tipo</th>
                      <th className="py-2 px-4">Unidade</th>
                      <th className="py-2 pl-4">Descrição</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {ds.attributes.map((attr) => (
                      <tr key={attr.field}>
                        <td className="py-2 pr-4 font-mono font-semibold">{attr.field}</td>
                        <td className="py-2 px-4 font-mono text-[var(--text-muted)]">{attr.type}</td>
                        <td className="py-2 px-4">{attr.unit}</td>
                        <td className="py-2 pl-4 text-[var(--text-secondary)]">{attr.description}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
        </div>
      )}

      {/* TAB 2: OFFICIAL CONNECTOR REGISTRY */}
      {tab === 'conectores' && (
        <div className="space-y-4">
          <p className="text-xs text-[var(--text-secondary)]">
            Nenhum conector recebe status verde sem verificação HTTP efetiva. As verificações ao vivo operam
            exclusivamente sobre domínios oficiais listados na allowlist de segurança do servidor.
          </p>

          <div className="grid grid-cols-1 gap-4">
            {sourcesQuery.data?.items.map((conn) => (
              <article key={conn.id} className="border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3">
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-xs">
                      <span className={`font-semibold ${connectorStatusClass(conn.status)}`}>
                        {conn.status}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[var(--text-muted)]">{conn.serviceType}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[var(--text-muted)]">{conn.format}</span>
                    </div>
                    <h2 className="mt-1 font-display text-lg font-bold">{conn.name}</h2>
                    <p className="text-xs text-[var(--text-secondary)]">{conn.institution}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {conn.allowlistedHost && (
                      <button
                        type="button"
                        disabled={verifyingId === conn.id}
                        onClick={() => void handleVerifyConnector(conn.id)}
                        className="inline-flex items-center gap-1.5 border border-[var(--border-strong)] px-3 py-2 text-xs font-semibold min-h-[38px] disabled:opacity-50"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${verifyingId === conn.id ? 'animate-spin' : ''}`} />
                        <span>{verifyingId === conn.id ? 'Verificando...' : 'Verificar ao vivo'}</span>
                      </button>
                    )}
                    <a
                      href={conn.institutionalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 border border-[var(--border)] px-3 py-2 text-xs font-medium min-h-[38px]"
                    >
                      <span>Portal</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>

                {verifyFeedback[conn.id] && (
                  <p className="font-mono text-xs text-[#004D32] dark:text-[#C5F64A] bg-[var(--surface-subtle)] px-3 py-2 border border-[var(--border)]">
                    {verifyFeedback[conn.id]}
                  </p>
                )}

                <dl className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs pt-2 border-t border-[var(--border)]">
                  <div>
                    <dt className="font-mono text-[11px] text-[var(--text-muted)]">Autenticação e Licença</dt>
                    <dd className="mt-0.5">{conn.authentication} · {conn.license}</dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[11px] text-[var(--text-muted)]">Cobertura e Cache</dt>
                    <dd className="mt-0.5">{conn.coverage}</dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[11px] text-[var(--text-muted)]">Última verificação</dt>
                    <dd className="mt-0.5 font-mono tabular-nums">{formatDateTimePtBr(conn.lastVerifiedAt)}</dd>
                  </div>
                  <div className="md:col-span-3">
                    <dt className="font-mono text-[11px] text-[var(--text-muted)]">Limitações registradas</dt>
                    <dd className="mt-0.5 text-[var(--text-secondary)]">{conn.limitations}</dd>
                  </div>
                </dl>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: LEGITIMATE MANUAL SICAR GEOJSON IMPORTER */}
      {tab === 'importar' && (
        <section className="border border-[var(--border-strong)] bg-[var(--surface)] p-6 space-y-5 max-w-3xl">
          <div className="flex items-start gap-3">
            <FileUp className="w-6 h-6 text-[#004D32] dark:text-[#C5F64A] shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display text-xl font-bold">
                Importação legítima de recortes oficiais do SICAR (GeoJSON)
              </h2>
              <p className="mt-1.5 text-sm text-[var(--text-secondary)] leading-relaxed">
                Como o portal público do CAR exige verificação humana (CAPTCHA) para download dos recortes
                municipais, a Terra CAR não contorna controles de acesso. Baixe o recorte oficial em{' '}
                <a
                  href="https://www.car.gov.br/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline font-semibold text-[#004D32] dark:text-[#C5F64A]"
                >
                  car.gov.br
                </a>
                , converta para GeoJSON (EPSG:4326) caso esteja em Shapefile e importe-o aqui para
                visualizar no Atlas e consultar na Consulta Inteligente.
              </p>
            </div>
          </div>

          <div className="border border-dashed border-[var(--border-strong)] bg-[var(--bg)] p-6 text-center space-y-3">
            <input
              id="sicar-upload"
              type="file"
              accept=".geojson,.json,application/geo+json,application/json"
              onChange={(e) => void handleSicarFileUpload(e)}
              disabled={importing}
              className="block mx-auto text-xs"
            />
            <p className="text-[11px] font-mono text-[var(--text-muted)]">
              Limite de segurança: 1,8 MB / 500 feições · Validação estrutural + remoção automática de campos CPF/CNPJ/titular (LGPD) + cálculo geodésico WGS84.
            </p>
          </div>

          {importFeedback && (
            <div className="flex items-start gap-2 border border-[#004D32] bg-[var(--surface-subtle)] p-4 text-xs text-[#004D32] dark:text-[#7CE39E]">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{importFeedback}</span>
            </div>
          )}

          {importError && (
            <div className="border border-[#B42318] p-4 text-xs text-[#B42318]">{importError}</div>
          )}
        </section>
      )}

      {/* TAB 4: OPENAPI 3.1 & LIVE PLAYGROUND */}
      {tab === 'openapi' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-6 border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Code2 className="w-4 h-4 text-[#004D32] dark:text-[#C5F64A]" />
                <h2 className="font-display text-lg font-bold">Especificação OpenAPI 3.1.0</h2>
              </div>
              <a
                href="/api/v1/openapi.json"
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-mono underline text-[#004D32] dark:text-[#C5F64A]"
              >
                Abrir JSON bruto
              </a>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              Todos os endpoints implementados possuem validação de parâmetros, paginação, ETag, compressão
              e respostas explícitas para recursos dependentes da modalidade de produção (ex.: 501 para MVT
              e GeoParquet).
            </p>
            <div className="max-h-96 overflow-y-auto divide-y divide-[var(--border)] border border-[var(--border)] font-mono text-xs">
              {Object.entries((openApiQuery.data?.paths as Record<string, Record<string, {summary?: string}>>) || {}).map(
                ([pathKey, methods]) =>
                  Object.entries(methods).map(([method, spec]) => (
                    <div key={`${method}-${pathKey}`} className="p-2.5 flex items-start gap-2.5">
                      <span className="uppercase font-bold text-[#004D32] dark:text-[#C5F64A] w-11 shrink-0">
                        {method}
                      </span>
                      <div className="min-w-0">
                        <div className="font-semibold break-all">/api/v1{pathKey}</div>
                        <div className="font-sans text-[11px] text-[var(--text-muted)]">{spec.summary}</div>
                      </div>
                    </div>
                  ))
              )}
            </div>
          </section>

          <section className="lg:col-span-6 border border-[var(--border-strong)] bg-[var(--surface)] p-5 space-y-4">
            <h2 className="font-display text-lg font-bold">Playground de consultas GET</h2>
            <div className="flex flex-col sm:flex-row gap-2">
              <select
                aria-label="Escolher endpoint de exemplo"
                value={playgroundEndpoint}
                onChange={(e) => setPlaygroundEndpoint(e.target.value)}
                className="flex-1 border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-mono text-xs min-h-[40px]"
              >
                <option value="/api/v1/health">/api/v1/health</option>
                <option value="/api/v1/readiness">/api/v1/readiness</option>
                <option value="/api/v1/territories?nivel=municipio&pageSize=5">/api/v1/territories?nivel=municipio&pageSize=5</option>
                <option value="/api/v1/indicators?scope=RJ">/api/v1/indicators?scope=RJ</option>
                <option value="/api/v1/timeseries?territoryId=mun-3303906">/api/v1/timeseries?territoryId=mun-3303906</option>
                <option value="/api/v1/sources">/api/v1/sources</option>
                <option value="/api/v1/metrics">/api/v1/metrics</option>
                <option value="/api/v1/tiles/rj-municipios/8/96/144">/api/v1/tiles/... (501 explícito)</option>
              </select>
              <button
                type="button"
                onClick={() => void handleRunPlayground()}
                disabled={playgroundLoading}
                className="inline-flex items-center justify-center gap-1.5 bg-[#004D32] text-[#C5F64A] px-4 py-2 text-xs font-semibold min-h-[40px]"
              >
                <Play className="w-3.5 h-3.5" />
                <span>{playgroundLoading ? 'Executando...' : 'Testar'}</span>
              </button>
            </div>

            <pre className="bg-[#171A17] text-[#DFE9D4] p-4 text-[11px] font-mono overflow-auto max-h-96 border border-[var(--border)]">
              {playgroundOutput || '// Selecione um endpoint acima e clique em "Testar" para inspecionar a resposta real da API v1.'}
            </pre>
          </section>
        </div>
      )}
    </div>
  );
}
