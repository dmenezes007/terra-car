import React, { useEffect, useState } from 'react';
import { Code2, Database, Download, FileJson, Play } from 'lucide-react';
import { terraCarApi } from '../../services/terraCarApi';
import { ClassificationText, ProvenanceDisclosure } from '../../components/ProvenanceDisclosure';
import type { DatasetCatalogItem } from '../../types/terracar';

interface PlaygroundEndpoint {
  label: string;
  method: 'GET' | 'POST';
  path: string;
  sampleBody?: string;
}

const PLAYGROUND_ENDPOINTS: PlaygroundEndpoint[] = [
  { label: 'Saúde do Núcleo', method: 'GET', path: '/api/v1/health' },
  { label: 'Catálogo de fontes', method: 'GET', path: '/api/v1/sources' },
  { label: 'Municípios do Piloto RJ', method: 'GET', path: '/api/v1/territories?level=municipio&search=Campos' },
  { label: 'Indicadores verificados', method: 'GET', path: '/api/v1/indicators' },
  { label: 'Séries históricas IBGE PAM', method: 'GET', path: '/api/v1/timeseries?territoryId=33' },
  {
    label: 'Consulta seletiva (POST)',
    method: 'POST',
    path: '/api/v1/query',
    sampleBody: JSON.stringify(
      {
        dataset: 'municipios_rj',
        operator: 'AND',
        minAreaHa: 40000,
        columns: ['ibgeCode', 'name', 'mesoregion', 'areaHa', 'harvestedAreaHa2023'],
        pageSize: 8,
      },
      null,
      2,
    ),
  },
];

const OPEN_STANDARDS = [
  {
    standard: 'OpenAPI 3.1.0 (/api/v1/openapi.json)',
    status: 'Implementado nesta instância (Modo A)',
    notes: 'Especificação ativa servida em tempo real pelo Express.',
  },
  {
    standard: 'GeoJSON RFC 7946 (EPSG:4326)',
    status: 'Implementado nesta instância (Modo A)',
    notes: 'Malhas oficiais IBGE, camada de demonstração e importação manual SICAR.',
  },
  {
    standard: 'CSV UTF-8 (com BOM), JSON e Excel XML (.xls)',
    status: 'Implementado nesta instância (Modo A)',
    notes: 'Exportações seletivas reais via /api/v1/exports com TTL de 15 min.',
  },
  {
    standard: 'OGC API — Features / GeoParquet / PostGIS / Martin MVT',
    status: 'Preparado para Modo B (produção)',
    notes: 'Esquema PostGIS e docker-compose documentados em /infra; não implantados no ambiente efêmero.',
  },
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const DadosPage: React.FC = () => {
  const [datasets, setDatasets] = useState<DatasetCatalogItem[]>([]);
  const [selectedDatasetId, setSelectedDatasetId] = useState<string | null>(null);
  const [selectedEndpointIdx, setSelectedEndpointIdx] = useState<number>(0);
  const [requestBody, setRequestBody] = useState<string>('');
  const [responseText, setResponseText] = useState<string>('');
  const [responseMeta, setResponseMeta] = useState<{ status: number; ms: number; bytes: number } | null>(null);
  const [running, setRunning] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    terraCarApi
      .getDatasets()
      .then((res) => {
        if (!active) return;
        setDatasets(res.datasets);
        if (res.datasets.length > 0) setSelectedDatasetId(res.datasets[0].id);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Falha ao carregar catálogo de dados.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const currentEndpoint = PLAYGROUND_ENDPOINTS[selectedEndpointIdx];

  const handleSelectEndpoint = (idx: number) => {
    setSelectedEndpointIdx(idx);
    setRequestBody(PLAYGROUND_ENDPOINTS[idx].sampleBody ?? '');
    setResponseText('');
    setResponseMeta(null);
  };

  const handleExecuteRequest = async () => {
    setRunning(true);
    setResponseText('');
    const t0 = performance.now();
    try {
      const init: RequestInit = {
        method: currentEndpoint.method,
        headers: { 'Content-Type': 'application/json' },
      };
      if (currentEndpoint.method === 'POST' && requestBody.trim()) {
        init.body = requestBody;
      }
      const res = await fetch(currentEndpoint.path, init);
      const rawText = await res.text();
      const ms = Math.round(performance.now() - t0);
      setResponseMeta({
        status: res.status,
        ms,
        bytes: new TextEncoder().encode(rawText).byteLength,
      });
      try {
        const parsed = JSON.parse(rawText);
        setResponseText(JSON.stringify(parsed, null, 2));
      } catch {
        setResponseText(rawText);
      }
    } catch (err) {
      setResponseText(err instanceof Error ? err.message : 'Erro ao executar chamada.');
    } finally {
      setRunning(false);
    }
  };

  const handleDownloadOpenApi = async () => {
    const spec = await terraCarApi.getOpenApiSpec();
    const blob = new Blob([JSON.stringify(spec, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'terracar-openapi-3.1.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeDataset = datasets.find((d) => d.id === selectedDatasetId) ?? datasets[0] ?? null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
      <header className="pb-8 border-b border-[#171A17]/12 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#004D32]">
            Dados abertos e APIs do Núcleo
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#171A17] mt-2 leading-[1.08]">
            Catálogo, dicionários e playground OpenAPI
          </h1>
          <p className="mt-3 text-base text-[#434E46] leading-relaxed">
            Acesso transparente aos conjuntos de dados estruturados, dicionários de atributos com mapeamento de campos
            originais e interface interativa para testar os endpoints reais do Núcleo Terra CAR.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadOpenApi}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#004D32] border border-[#004D32]/30 hover:bg-[#004D32]/6 px-4 py-2.5 rounded-lg transition-colors self-start lg:self-auto cursor-pointer"
        >
          <FileJson className="w-4 h-4" />
          Baixar OpenAPI 3.1.0 (JSON)
        </button>
      </header>

      {error && <p className="mt-6 text-sm text-[#991B1B]">{error}</p>}

      {/* Dataset Catalog + Dictionary Inspector */}
      <section className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 space-y-3">
          <h2 className="font-display text-xl font-bold text-[#171A17]">
            Conjuntos de dados ({datasets.length})
          </h2>
          {loading && <p className="text-sm text-[#5C6860]">Carregando catálogo...</p>}
          {datasets.map((ds) => {
            const active = activeDataset?.id === ds.id;
            return (
              <button
                key={ds.id}
                type="button"
                onClick={() => setSelectedDatasetId(ds.id)}
                className={`w-full text-left p-5 rounded-xl border transition-colors cursor-pointer ${
                  active
                    ? 'bg-white border-[#004D32] shadow-xs'
                    : 'bg-white/70 border-[#171A17]/12 hover:border-[#171A17]/30'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs text-[#5C6860]">
                  <ClassificationText classification={ds.classification} />
                  <span className="font-mono tabular-nums">{ds.recordCount.toLocaleString('pt-BR')} reg.</span>
                </div>
                <p className="font-display text-lg font-bold text-[#171A17] mt-1.5">{ds.title}</p>
                <p className="text-xs text-[#5C6860] mt-1">
                  {ds.institution} · {ds.crs} · {formatBytes(ds.estimatedSizeBytes)}
                </p>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-7">
          {activeDataset && (
            <div className="bg-white border border-[#171A17]/12 rounded-xl p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C6860]">
                <span className="inline-flex items-center gap-1.5 font-medium text-[#004D32]">
                  <Database className="w-3.5 h-3.5" />
                  ID: {activeDataset.id}
                </span>
                <span>Formatos: {activeDataset.format.join(', ')}</span>
              </div>

              <h3 className="font-display text-2xl font-bold text-[#171A17] mt-2">{activeDataset.title}</h3>
              <p className="text-sm text-[#434E46] mt-2 leading-relaxed">{activeDataset.description}</p>

              <dl className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 border-t border-b border-[#171A17]/10 text-xs">
                <div>
                  <dt className="text-[#5C6860]">Cobertura</dt>
                  <dd className="font-semibold text-[#171A17] mt-0.5">{activeDataset.coverage}</dd>
                </div>
                <div>
                  <dt className="text-[#5C6860]">Sistema de referência</dt>
                  <dd className="font-mono font-semibold text-[#171A17] mt-0.5">{activeDataset.crs}</dd>
                </div>
                <div>
                  <dt className="text-[#5C6860]">Frequência</dt>
                  <dd className="font-semibold text-[#171A17] mt-0.5">{activeDataset.updateFrequency}</dd>
                </div>
                <div>
                  <dt className="text-[#5C6860]">Licença</dt>
                  <dd className="font-semibold text-[#171A17] mt-0.5">{activeDataset.license}</dd>
                </div>
              </dl>

              <h4 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#5C6860] mt-5 mb-3">
                Dicionário de atributos
              </h4>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#171A17]/12 text-[#5C6860]">
                      <th className="py-2 pr-3 font-semibold">Campo API</th>
                      <th className="py-2 pr-3 font-semibold">Origem</th>
                      <th className="py-2 pr-3 font-semibold">Tipo</th>
                      <th className="py-2 font-semibold">Descrição</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#171A17]/8">
                    {activeDataset.dictionary.map((col) => (
                      <tr key={col.field}>
                        <td className="py-2.5 pr-3 font-mono text-[#004D32] font-medium">{col.field}</td>
                        <td className="py-2.5 pr-3 font-mono text-[#5C6860]">{col.originalField}</td>
                        <td className="py-2.5 pr-3 text-[#434E46]">
                          {col.type}
                          {col.unit ? ` (${col.unit})` : ''}
                        </td>
                        <td className="py-2.5 text-[#434E46]">{col.description}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <ProvenanceDisclosure provenance={activeDataset.provenance} />
            </div>
          )}
        </div>
      </section>

      {/* Interactive API Playground */}
      <section className="mt-12 bg-white border border-[#171A17]/12 rounded-xl p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-[#171A17]/10">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#004D32] inline-flex items-center gap-1.5">
              <Code2 className="w-3.5 h-3.5" />
              Playground da API REST
            </p>
            <h2 className="font-display text-2xl font-bold text-[#171A17] mt-1">
              Testar endpoints ao vivo no Núcleo
            </h2>
          </div>
          <a
            href="/api/v1/openapi.json"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-medium text-[#004D32] hover:underline inline-flex items-center gap-1"
          >
            <Download className="w-3.5 h-3.5" />
            Abrir /api/v1/openapi.json
          </a>
        </div>

        <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-1.5">
            {PLAYGROUND_ENDPOINTS.map((ep, idx) => {
              const active = idx === selectedEndpointIdx;
              return (
                <button
                  key={ep.path}
                  type="button"
                  onClick={() => handleSelectEndpoint(idx)}
                  className={`w-full text-left px-3.5 py-2.5 rounded-lg text-xs transition-colors cursor-pointer border ${
                    active
                      ? 'bg-[#004D32]/6 border-[#004D32]/30 text-[#004D32] font-semibold'
                      : 'bg-transparent border-transparent text-[#434E46] hover:bg-[#F7F8F3]'
                  }`}
                >
                  <span className="font-mono font-bold mr-2">{ep.method}</span>
                  <span>{ep.label}</span>
                  <span className="block font-mono text-[11px] text-[#5C6860] truncate mt-0.5">{ep.path}</span>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-8 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#F7F8F3] border border-[#171A17]/10 rounded-lg px-4 py-2.5">
              <code className="text-xs font-mono text-[#171A17] break-all">
                <strong className="text-[#004D32]">{currentEndpoint.method}</strong> {currentEndpoint.path}
              </code>
              <button
                type="button"
                onClick={handleExecuteRequest}
                disabled={running}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-white bg-[#004D32] hover:bg-[#003b26] px-4 py-2 rounded-md transition-colors cursor-pointer shrink-0"
              >
                <Play className="w-3.5 h-3.5" />
                {running ? 'Executando...' : 'Executar'}
              </button>
            </div>

            {currentEndpoint.method === 'POST' && (
              <div>
                <label htmlFor="playground-body" className="block text-xs font-medium text-[#5C6860] mb-1.5">
                  Corpo JSON da requisição
                </label>
                <textarea
                  id="playground-body"
                  rows={8}
                  value={requestBody}
                  onChange={(e) => setRequestBody(e.target.value)}
                  className="w-full font-mono text-xs p-3.5 bg-[#090F0D] text-[#E8EAE2] rounded-lg border border-[#171A17]/20 focus:outline-none focus:border-[#004D32]"
                />
              </div>
            )}

            <div>
              <div className="flex items-center justify-between text-xs text-[#5C6860] mb-1.5">
                <span>Resposta real do servidor</span>
                {responseMeta && (
                  <span className="font-mono tabular-nums">
                    HTTP {responseMeta.status} · {responseMeta.ms} ms · {formatBytes(responseMeta.bytes)}
                  </span>
                )}
              </div>
              <pre className="w-full max-h-80 overflow-auto font-mono text-xs p-4 bg-[#090F0D] text-[#C5F64A] rounded-lg border border-[#171A17]/20">
                {responseText || '// Clique em "Executar" para inspecionar o retorno JSON do Núcleo.'}
              </pre>
            </div>
          </div>
        </div>
      </section>

      {/* Open Standards Matrix */}
      <section className="mt-10">
        <h2 className="font-display text-xl font-bold text-[#171A17] mb-3">
          Padrões abertos de interoperabilidade
        </h2>
        <div className="bg-white border border-[#171A17]/12 rounded-xl overflow-hidden">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#171A17]/12 bg-[#F7F8F3] text-xs uppercase tracking-wider text-[#5C6860]">
                <th className="py-3 px-4 font-semibold">Padrão / Formato</th>
                <th className="py-3 px-4 font-semibold">Situação real</th>
                <th className="py-3 px-4 font-semibold">Observações técnicas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#171A17]/10 text-xs">
              {OPEN_STANDARDS.map((item) => (
                <tr key={item.standard}>
                  <td className="py-3.5 px-4 font-mono font-semibold text-[#171A17]">{item.standard}</td>
                  <td className="py-3.5 px-4 font-medium text-[#004D32]">{item.status}</td>
                  <td className="py-3.5 px-4 text-[#434E46]">{item.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

export default DadosPage;
