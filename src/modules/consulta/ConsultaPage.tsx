import {Bookmark, Copy, Download, RotateCcw, Search, Sliders, XCircle} from 'lucide-react';
import {useEffect, useMemo, useRef, useState} from 'react';
import {useSearchParams} from 'react-router-dom';
import {ProvenanceInline} from '../../design-system/components/ProvenancePanel';
import {usePreferences} from '../../hooks/usePreferences';
import {formatBytes, formatNumberPtBr} from '../../lib/format';
import {api} from '../../services/apiClient';
import type {DataStatus, GranularQueryPayload} from '../../types/api';

const DATASET_COLUMNS: Record<
  GranularQueryPayload['dataset'],
  Array<{key: string; label: string; numeric?: boolean}>
> = {
  'rj-municipios': [
    {key: 'codigoIbge', label: 'Cód. IBGE'},
    {key: 'nome', label: 'Município'},
    {key: 'biomaPredominante', label: 'Bioma'},
    {key: 'areaTerritorialHa', label: 'Área Territorial (ha)', numeric: true},
    {key: 'areaGeodesicaHa', label: 'Área Geodésica (ha)', numeric: true},
    {key: 'estabelecimentosAgro2017', label: 'Estab. Agro (2017)', numeric: true},
    {key: 'areaEstabelecimentosHa2017', label: 'Área Agro (ha)', numeric: true},
    {key: 'taxaOcupacaoAgroPct', label: 'Ocupação (%)', numeric: true},
    {key: 'areaColhidaHa2023', label: 'Área Colhida 2023 (ha)', numeric: true},
    {key: 'populacao2022', label: 'População 2022', numeric: true},
  ],
  'br-ufs': [
    {key: 'codigoIbge', label: 'Cód. IBGE'},
    {key: 'sigla', label: 'UF'},
    {key: 'nome', label: 'Estado'},
    {key: 'regiao', label: 'Região'},
    {key: 'biomaPredominante', label: 'Bioma Pred.'},
    {key: 'areaTerritorialHa', label: 'Área Territorial (ha)', numeric: true},
    {key: 'estabelecimentosAgro2017', label: 'Estab. Agro (2017)', numeric: true},
    {key: 'areaEstabelecimentosHa2017', label: 'Área Agro (ha)', numeric: true},
    {key: 'taxaOcupacaoAgroPct', label: 'Ocupação (%)', numeric: true},
  ],
  'demo-imoveis-rj': [
    {key: 'codigoDemo', label: 'Código Demo'},
    {key: 'municipio', label: 'Município'},
    {key: 'tipoImovel', label: 'Tipo'},
    {key: 'situacaoCadastral', label: 'Situação'},
    {key: 'faixaModulosFiscais', label: 'Faixa MF'},
    {key: 'areaDeclaradaHa', label: 'Área Declarada (ha)', numeric: true},
    {key: 'reservaLegalDeclaradaHa', label: 'Reserva Legal (ha)', numeric: true},
    {key: 'appDeclaradaHa', label: 'APP (ha)', numeric: true},
    {key: 'anoInscricao', label: 'Ano', numeric: true},
  ],
  'sicar-importados': [
    {key: 'codigoImovel', label: 'Código Imóvel'},
    {key: 'municipio', label: 'Município'},
    {key: 'uf', label: 'UF'},
    {key: 'tipo', label: 'Tipo'},
    {key: 'situacao', label: 'Situação'},
    {key: 'areaDeclaradaHa', label: 'Área Declarada (ha)', numeric: true},
    {key: 'areaGeodesicaHa', label: 'Área Geodésica (ha)', numeric: true},
    {key: 'sourceFileName', label: 'Arquivo'},
  ],
};

export function ConsultaPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const {addRecentQuery} = usePreferences();

  const [dataset, setDataset] = useState<GranularQueryPayload['dataset']>(
    (searchParams.get('dataset') as GranularQueryPayload['dataset']) || 'rj-municipios'
  );
  const [combinator, setCombinator] = useState<'AND' | 'OR'>('AND');
  const [municipio, setMunicipio] = useState(searchParams.get('municipio') || '');
  const [codigoIbge, setCodigoIbge] = useState(searchParams.get('ibge') || '');
  const [regiao, setRegiao] = useState(searchParams.get('regiao') || '');
  const [bioma, setBioma] = useState(searchParams.get('bioma') || '');
  const [tipoImovel, setTipoImovel] = useState<'' | 'IRU' | 'AST' | 'PCT'>('');
  const [situacao, setSituacao] = useState<'' | 'Ativo' | 'Pendente' | 'Em análise'>('');
  const [faixaMF, setFaixaMF] = useState<'' | 'Até 4 MF' | '4 a 15 MF' | 'Acima de 15 MF'>('');
  const [areaMinHa, setAreaMinHa] = useState('');
  const [areaMaxHa, setAreaMaxHa] = useState('');
  const [selectedCols, setSelectedCols] = useState<string[]>(() =>
    DATASET_COLUMNS[dataset].slice(0, 7).map((c) => c.key)
  );
  const [sortBy, setSortBy] = useState<string>('areaEstabelecimentosHa2017');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Awaited<ReturnType<typeof api.runQuery>> | null>(null);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);

  const abortRef = useRef<AbortController | null>(null);

  const availableColumns = DATASET_COLUMNS[dataset];

  useEffect(() => {
    setSelectedCols(DATASET_COLUMNS[dataset].slice(0, 7).map((c) => c.key));
    setSortBy(
      dataset === 'demo-imoveis-rj'
        ? 'areaDeclaradaHa'
        : dataset === 'sicar-importados'
          ? 'areaGeodesicaHa'
          : 'areaEstabelecimentosHa2017'
    );
    setPage(1);
  }, [dataset]);

  const queryPayload: GranularQueryPayload = useMemo(
    () => ({
      dataset,
      combinator,
      filters: {
        regiao: regiao || undefined,
        municipio: municipio.trim() || undefined,
        codigoIbge: codigoIbge.trim() || undefined,
        bioma: bioma || undefined,
        tipoImovel: tipoImovel || undefined,
        situacaoCadastral: situacao || undefined,
        faixaModulosFiscais: faixaMF || undefined,
        areaMinHa: areaMinHa !== '' ? Number(areaMinHa) : undefined,
        areaMaxHa: areaMaxHa !== '' ? Number(areaMaxHa) : undefined,
      },
      columns: selectedCols.length > 0 ? selectedCols : undefined,
      sortBy,
      sortDir,
      page,
      pageSize: 15,
    }),
    [
      dataset,
      combinator,
      regiao,
      municipio,
      codigoIbge,
      bioma,
      tipoImovel,
      situacao,
      faixaMF,
      areaMinHa,
      areaMaxHa,
      selectedCols,
      sortBy,
      sortDir,
      page,
    ]
  );

  const executeQuery = async () => {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setError(null);

    try {
      const data = await api.runQuery(queryPayload, ctrl.signal);
      setResult(data);
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setError(err instanceof Error ? err.message : 'Erro ao executar consulta granular.');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void executeQuery();
    return () => abortRef.current?.abort();
  }, [dataset, combinator, page, sortBy, sortDir, selectedCols]);

  const handleReset = () => {
    setMunicipio('');
    setCodigoIbge('');
    setRegiao('');
    setBioma('');
    setTipoImovel('');
    setSituacao('');
    setFaixaMF('');
    setAreaMinHa('');
    setAreaMaxHa('');
    setPage(1);
    setSearchParams({});
  };

  const handleExport = async (format: 'csv' | 'json' | 'geojson' | 'geoparquet') => {
    setExportStatus(`Gerando exportação ${format.toUpperCase()}...`);
    try {
      const job = await api.createExport(format, queryPayload);
      setExportStatus(
        `Exportação pronta (${formatNumberPtBr(job.recordCount)} registros · ${formatBytes(job.bytes)}). Baixando...`
      );
      const a = document.createElement('a');
      a.href = job.downloadUrl;
      a.download = job.filename;
      a.click();
    } catch (err) {
      setExportStatus(err instanceof Error ? err.message : 'Erro na exportação.');
    }
  };

  const handleSaveLocal = () => {
    const sp = new URLSearchParams({dataset});
    if (municipio) sp.set('municipio', municipio);
    if (codigoIbge) sp.set('ibge', codigoIbge);
    if (regiao) sp.set('regiao', regiao);
    if (bioma) sp.set('bioma', bioma);
    const urlPath = `/consulta?${sp.toString()}`;
    addRecentQuery({
      label: municipio ? `Consulta: ${municipio} (${dataset})` : `Consulta ${dataset}`,
      dataset,
      paramsSummary: `${result?.pagination.total ?? 0} registros · ${selectedCols.length} colunas · operador ${combinator}`,
      urlPath,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleCopyLink = () => {
    const sp = new URLSearchParams({dataset});
    if (municipio) sp.set('municipio', municipio);
    if (codigoIbge) sp.set('ibge', codigoIbge);
    if (regiao) sp.set('regiao', regiao);
    if (bioma) sp.set('bioma', bioma);
    setSearchParams(sp, {replace: true});
    const full = `${window.location.origin}/consulta?${sp.toString()}`;
    void navigator.clipboard?.writeText(full);
    setLinkCopied(true);
    setTimeout(() => setLinkCopied(false), 2000);
  };

  const toggleColumn = (key: string) => {
    setSelectedCols((prev) => {
      if (prev.includes(key)) {
        return prev.length > 1 ? prev.filter((k) => k !== key) : prev;
      }
      return [...prev, key];
    });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <header className="pb-6 border-b border-[var(--border)] flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs text-[var(--text-muted)]">Módulo Consulta · Construtor Granular Validado</p>
          <h1 className="display-section mt-1">Consulta Inteligente</h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)] max-w-2xl">
            Filtre registros territoriais por atributos validados contra o dicionário de dados, selecione
            apenas as colunas necessárias e exporte em CSV, JSON ou GeoJSON — sem SQL arbitrário e com
            medição real de economia de tráfego.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleSaveLocal}
            className="inline-flex items-center gap-1.5 border border-[var(--border)] hover:border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-xs font-medium min-h-[40px]"
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>{savedNotice ? 'Salva localmente' : 'Salvar consulta'}</span>
          </button>
          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1.5 border border-[var(--border)] hover:border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-xs font-medium min-h-[40px]"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>{linkCopied ? 'Link copiado' : 'Link reproduzível'}</span>
          </button>
        </div>
      </header>

      {/* Dataset Selector */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
        {(
          [
            {id: 'rj-municipios', title: 'Piloto RJ — 92 Municípios', tag: 'Dado oficial · IBGE'},
            {id: 'br-ufs', title: 'Brasil — 27 UFs', tag: 'Dado oficial · IBGE'},
            {id: 'sicar-importados', title: 'SICAR Importados', tag: 'Seus arquivos GeoJSON'},
            {id: 'demo-imoveis-rj', title: 'Imóveis Piloto RJ (Demo)', tag: 'Dado de demonstração · Sintético'},
          ] as const
        ).map((ds) => (
          <button
            key={ds.id}
            type="button"
            onClick={() => setDataset(ds.id)}
            className={`p-3.5 text-left border transition-colors ${
              dataset === ds.id
                ? 'bg-[#004D32] text-[#F6F6F0] border-[#004D32]'
                : 'bg-[var(--surface)] border-[var(--border)] hover:border-[var(--border-strong)]'
            }`}
          >
            <div className="text-xs font-semibold">{ds.title}</div>
            <div
              className={`mt-1 font-mono text-[10px] ${
                dataset === ds.id ? 'text-[#C5F64A]' : 'text-[var(--text-muted)]'
              }`}
            >
              {ds.tag}
            </div>
          </button>
        ))}
      </div>

      {/* Synthetic Data Banner when Demo is explicitly selected */}
      {dataset === 'demo-imoveis-rj' && (
        <div
          role="note"
          className="border border-[#8A4B08] bg-[#FFF8EB] dark:bg-[#2A1E0A] px-4 py-3 text-xs text-[#8A4B08] dark:text-[#FFB43B]"
        >
          <strong>Modo Demonstrativo (Dado de demonstração):</strong> Os 64 registros exibidos abaixo
          são polígonos sintéticos gerados exclusivamente para testar filtros de tipo de imóvel (IRU/AST/PCT),
          faixa de módulos fiscais, APP e Reserva Legal. Não representam imóveis reais do SICAR.
        </div>
      )}

      {/* Filter Builder Panel */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          void executeQuery();
        }}
        className="border border-[var(--border)] bg-[var(--surface)] p-5 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border)]">
          <div className="flex items-center gap-2 text-sm font-display font-semibold">
            <Sliders className="w-4 h-4 text-[#004D32] dark:text-[#C5F64A]" />
            <span>Filtros combináveis</span>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="text-[var(--text-muted)]">Operador lógico:</span>
            <div className="inline-flex border border-[var(--border)] p-0.5">
              {(['AND', 'OR'] as const).map((op) => (
                <button
                  key={op}
                  type="button"
                  onClick={() => setCombinator(op)}
                  className={`px-2.5 py-1 font-mono text-xs font-semibold ${
                    combinator === op ? 'bg-[#004D32] text-[#C5F64A]' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {op}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div>
            <label htmlFor="q-mun" className="block font-mono text-[11px] text-[var(--text-muted)]">
              Município / Nome
            </label>
            <input
              id="q-mun"
              type="text"
              value={municipio}
              onChange={(e) => setMunicipio(e.target.value)}
              placeholder="Ex.: Petrópolis, Campos..."
              className="mt-1 w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 min-h-[38px]"
            />
          </div>

          <div>
            <label htmlFor="q-ibge" className="block font-mono text-[11px] text-[var(--text-muted)]">
              Código IBGE
            </label>
            <input
              id="q-ibge"
              type="text"
              value={codigoIbge}
              onChange={(e) => setCodigoIbge(e.target.value)}
              placeholder="Ex.: 3303906"
              className="mt-1 w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-mono min-h-[38px]"
            />
          </div>

          {dataset === 'br-ufs' && (
            <div>
              <label htmlFor="q-reg" className="block font-mono text-[11px] text-[var(--text-muted)]">
                Grande Região
              </label>
              <select
                id="q-reg"
                value={regiao}
                onChange={(e) => setRegiao(e.target.value)}
                className="mt-1 w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 min-h-[38px]"
              >
                <option value="">Todas</option>
                {['Norte', 'Nordeste', 'Sudeste', 'Sul', 'Centro-Oeste'].map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label htmlFor="q-bioma" className="block font-mono text-[11px] text-[var(--text-muted)]">
              Bioma
            </label>
            <select
              id="q-bioma"
              value={bioma}
              onChange={(e) => setBioma(e.target.value)}
              className="mt-1 w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 min-h-[38px]"
            >
              <option value="">Todos</option>
              {['Mata Atlântica', 'Amazônia', 'Cerrado', 'Caatinga', 'Pampa', 'Pantanal'].map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="q-amin" className="block font-mono text-[11px] text-[var(--text-muted)]">
              Área mínima (ha)
            </label>
            <input
              id="q-amin"
              type="number"
              min={0}
              value={areaMinHa}
              onChange={(e) => setAreaMinHa(e.target.value)}
              placeholder="0"
              className="mt-1 w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-mono min-h-[38px]"
            />
          </div>

          <div>
            <label htmlFor="q-amax" className="block font-mono text-[11px] text-[var(--text-muted)]">
              Área máxima (ha)
            </label>
            <input
              id="q-amax"
              type="number"
              min={0}
              value={areaMaxHa}
              onChange={(e) => setAreaMaxHa(e.target.value)}
              placeholder="Sem limite"
              className="mt-1 w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-mono min-h-[38px]"
            />
          </div>

          {dataset === 'demo-imoveis-rj' && (
            <>
              <div>
                <label htmlFor="q-tipo" className="block font-mono text-[11px] text-[var(--text-muted)]">
                  Tipo de imóvel (Demo)
                </label>
                <select
                  id="q-tipo"
                  value={tipoImovel}
                  onChange={(e) => setTipoImovel(e.target.value as '' | 'IRU' | 'AST' | 'PCT')}
                  className="mt-1 w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 min-h-[38px]"
                >
                  <option value="">Todos</option>
                  <option value="IRU">IRU — Imóvel Rural</option>
                  <option value="AST">AST — Assentamento</option>
                  <option value="PCT">PCT — Povos e Comunidades</option>
                </select>
              </div>
              <div>
                <label htmlFor="q-sit" className="block font-mono text-[11px] text-[var(--text-muted)]">
                  Situação cadastral (Demo)
                </label>
                <select
                  id="q-sit"
                  value={situacao}
                  onChange={(e) => setSituacao(e.target.value as '' | 'Ativo' | 'Pendente' | 'Em análise')}
                  className="mt-1 w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 min-h-[38px]"
                >
                  <option value="">Todas</option>
                  <option value="Ativo">Ativo</option>
                  <option value="Em análise">Em análise</option>
                  <option value="Pendente">Pendente</option>
                </select>
              </div>
              <div>
                <label htmlFor="q-mf" className="block font-mono text-[11px] text-[var(--text-muted)]">
                  Faixa de Módulos Fiscais
                </label>
                <select
                  id="q-mf"
                  value={faixaMF}
                  onChange={(e) => setFaixaMF(e.target.value as '' | 'Até 4 MF' | '4 a 15 MF' | 'Acima de 15 MF')}
                  className="mt-1 w-full border border-[var(--border)] bg-[var(--bg)] px-3 py-2 min-h-[38px]"
                >
                  <option value="">Todas</option>
                  <option value="Até 4 MF">Até 4 MF</option>
                  <option value="4 a 15 MF">4 a 15 MF</option>
                  <option value="Acima de 15 MF">Acima de 15 MF</option>
                </select>
              </div>
            </>
          )}
        </div>

        {/* Column Projection Picker */}
        <div className="pt-3 border-t border-[var(--border)]">
          <p className="font-mono text-[11px] text-[var(--text-muted)] mb-2">
            Projeção seletiva de atributos ({selectedCols.length} de {availableColumns.length} colunas)
          </p>
          <div className="flex flex-wrap gap-2">
            {availableColumns.map((col) => {
              const active = selectedCols.includes(col.key);
              return (
                <button
                  key={col.key}
                  type="button"
                  onClick={() => toggleColumn(col.key)}
                  className={`px-2.5 py-1.5 text-xs border transition-colors ${
                    active
                      ? 'bg-[var(--surface-subtle)] border-[var(--border-strong)] font-semibold'
                      : 'border-[var(--border)] text-[var(--text-muted)]'
                  }`}
                >
                  {col.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="inline-flex items-center gap-2 bg-[#004D32] text-[#C5F64A] hover:bg-[#003b26] px-5 py-2.5 text-xs font-semibold min-h-[42px]"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Executar consulta</span>
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 border border-[var(--border)] px-3.5 py-2.5 text-xs font-medium min-h-[42px]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Limpar</span>
            </button>
            {loading && (
              <button
                type="button"
                onClick={() => abortRef.current?.abort()}
                className="inline-flex items-center gap-1 text-xs text-[#B42318] px-2 py-2"
              >
                <XCircle className="w-4 h-4" />
                <span>Cancelar</span>
              </button>
            )}
          </div>

          {/* Selective Export Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] text-[var(--text-muted)]">Exportar recorte:</span>
            {(['csv', 'json', 'geojson', 'geoparquet'] as const).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => void handleExport(fmt)}
                className="inline-flex items-center gap-1 border border-[var(--border-strong)] bg-[var(--surface)] hover:bg-[var(--surface-subtle)] px-3 py-2 text-xs font-mono font-semibold uppercase min-h-[38px]"
              >
                <Download className="w-3 h-3" />
                <span>{fmt}</span>
              </button>
            ))}
          </div>
        </div>

        {exportStatus && (
          <p className="text-xs font-mono text-[#004D32] dark:text-[#C5F64A]">{exportStatus}</p>
        )}
      </form>

      {/* Real Payload Efficiency Summary */}
      {result && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[var(--border)] border border-[var(--border)] text-xs tabular-nums">
          <div className="bg-[var(--surface)] p-4">
            <span className="font-mono text-[11px] text-[var(--text-muted)]">Registros encontrados</span>
            <p className="mt-1 font-display text-xl font-bold">{formatNumberPtBr(result.pagination.total)}</p>
          </div>
          <div className="bg-[var(--surface)] p-4">
            <span className="font-mono text-[11px] text-[var(--text-muted)]">Volume retornado</span>
            <p className="mt-1 font-display text-xl font-bold">{formatBytes(result.telemetry.payloadBytes)}</p>
          </div>
          <div className="bg-[var(--surface)] p-4">
            <span className="font-mono text-[11px] text-[var(--text-muted)]">Redução vs base integral</span>
            <p className="mt-1 font-display text-xl font-bold text-[#004D32] dark:text-[#C5F64A]">
              {result.telemetry.estimatedReductionPct.toFixed(1).replace('.', ',')}%
            </p>
          </div>
          <div className="bg-[var(--surface)] p-4">
            <span className="font-mono text-[11px] text-[var(--text-muted)]">Tempo no servidor</span>
            <p className="mt-1 font-display text-xl font-bold">{result.telemetry.executionMs} ms</p>
          </div>
        </div>
      )}

      {/* Results Table */}
      <section className="border border-[var(--border)] bg-[var(--surface)]">
        <div className="px-4 py-3 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
          {result && (
            <ProvenanceInline
              status={result.provenance.status as DataStatus}
              source={result.provenance.source}
              referenceDate={result.provenance.referenceDate}
            />
          )}
          <div className="flex items-center gap-2 text-xs">
            <label htmlFor="sort-col" className="text-[var(--text-muted)]">
              Ordenar por:
            </label>
            <select
              id="sort-col"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="border border-[var(--border)] bg-[var(--bg)] px-2 py-1 text-xs"
            >
              {availableColumns.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))}
              className="border border-[var(--border)] px-2 py-1 font-mono text-xs"
            >
              {sortDir === 'desc' ? 'DESC' : 'ASC'}
            </button>
          </div>
        </div>

        {error && <div className="p-6 text-sm text-[#B42318]">{error}</div>}

        {!error && result && result.items.length === 0 && (
          <div className="p-10 text-center space-y-2">
            <p className="font-display text-base font-semibold">Nenhum registro encontrado com os filtros atuais.</p>
            <p className="text-xs text-[var(--text-muted)]">
              {dataset === 'sicar-importados'
                ? 'Importe um arquivo GeoJSON oficial baixado em car.gov.br no módulo Dados para consultá-lo aqui.'
                : 'Amplie a faixa de área ou altere o operador para OR.'}
            </p>
          </div>
        )}

        {!error && result && result.items.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse tabular-nums">
              <thead className="bg-[var(--surface-subtle)] border-b border-[var(--border)] font-mono text-[11px] text-[var(--text-muted)]">
                <tr>
                  {selectedCols.map((colKey) => {
                    const meta = availableColumns.find((c) => c.key === colKey);
                    return (
                      <th
                        key={colKey}
                        className={`px-4 py-3 whitespace-nowrap ${meta?.numeric ? 'text-right' : 'text-left'}`}
                      >
                        {meta?.label || colKey}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {result.items.map((row, idx) => (
                  <tr key={idx} className="hover:bg-[var(--surface-subtle)]">
                    {selectedCols.map((colKey) => {
                      const meta = availableColumns.find((c) => c.key === colKey);
                      const val = row[colKey];
                      const formatted =
                        typeof val === 'number'
                          ? formatNumberPtBr(val, colKey.includes('Pct') || colKey.includes('Declarada') ? 1 : 0)
                          : val === null || val === undefined
                            ? '—'
                            : String(val);
                      return (
                        <td
                          key={colKey}
                          className={`px-4 py-3 whitespace-nowrap ${
                            meta?.numeric ? 'text-right font-mono' : 'text-left'
                          }`}
                        >
                          {formatted}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {result && result.pagination.totalPages > 1 && (
          <div className="px-4 py-3 border-t border-[var(--border)] flex items-center justify-between text-xs">
            <span className="font-mono text-[var(--text-muted)] tabular-nums">
              Página {result.pagination.page} de {result.pagination.totalPages} ({result.pagination.total} registros)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="border border-[var(--border)] px-3 py-1.5 disabled:opacity-40"
              >
                Anterior
              </button>
              <button
                type="button"
                disabled={page >= result.pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="border border-[var(--border)] px-3 py-1.5 disabled:opacity-40"
              >
                Próxima
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
