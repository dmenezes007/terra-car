import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bookmark, Code2, Download, Play, Share2, Trash2, XCircle } from 'lucide-react';
import { ClassificationText, ProvenanceDisclosure } from '../../components/ProvenanceDisclosure';
import { terraCarApi } from '../../services/terraCarApi';
import { useAppState } from '../../state/AppStateContext';
import type { QueryFilterInput, QueryResultPayload, SpatialPredicate } from '../../types/terracar';

const DATASET_COLUMNS: Record<QueryFilterInput['dataset'], Array<{ key: string; label: string }>> = {
  municipios_rj: [
    { key: 'ibgeCode', label: 'Código IBGE' },
    { key: 'name', label: 'Município' },
    { key: 'mesoregion', label: 'Mesorregião' },
    { key: 'microregion', label: 'Microrregião' },
    { key: 'areaKm2', label: 'Área (km²)' },
    { key: 'areaHa', label: 'Área (ha)' },
    { key: 'harvestedAreaHa2023', label: 'Colhida 2023 (ha)' },
    { key: 'harvestedSharePct', label: 'Uso agríc. (%)' },
  ],
  estados_br: [
    { key: 'ibgeCode', label: 'Código UF' },
    { key: 'uf', label: 'UF' },
    { key: 'name', label: 'Estado' },
    { key: 'region', label: 'Região' },
    { key: 'biomePrimary', label: 'Bioma(s)' },
    { key: 'areaKm2', label: 'Área (km²)' },
    { key: 'areaHa', label: 'Área (ha)' },
    { key: 'harvestedAreaHa2023', label: 'Colhida 2023 (ha)' },
  ],
  demonstracao_parcelas_car: [
    { key: 'carDemoCode', label: 'Código Demo' },
    { key: 'municipalityName', label: 'Município (RJ)' },
    { key: 'mesoregion', label: 'Mesorregião' },
    { key: 'propertyType', label: 'Tipo' },
    { key: 'declaredAreaHa', label: 'Área (ha)' },
    { key: 'appDeclaredHa', label: 'APP (ha)' },
    { key: 'reservaLegalDeclaredHa', label: 'Reserva Legal (ha)' },
    { key: 'fiscalModuleRange', label: 'Faixa MF' },
    { key: 'cadastralStatus', label: 'Status (Demo)' },
    { key: 'cadastralCondition', label: 'Condição (Demo)' },
  ],
};

const RJ_MESOREGIONS = [
  'Baixadas',
  'Centro Fluminense',
  'Metropolitana do Rio de Janeiro',
  'Noroeste Fluminense',
  'Norte Fluminense',
  'Sul Fluminense',
];

const SPATIAL_BBOX_PRESETS: Array<{ id: string; label: string; bbox: [number, number, number, number] | null }> = [
  { id: 'none', label: 'Sem recorte espacial (BBOX)', bbox: null },
  { id: 'norte_rj', label: 'Recorte Norte Fluminense (-42.20, -22.50, -40.95, -21.15)', bbox: [-42.2, -22.5, -40.95, -21.15] },
  { id: 'serrana_rj', label: 'Recorte Região Serrana (-43.25, -22.60, -42.25, -22.00)', bbox: [-43.25, -22.6, -42.25, -22.0] },
  { id: 'metro_rj', label: 'Recorte Metropolitana RJ (-43.80, -23.08, -42.65, -22.55)', bbox: [-43.8, -23.08, -42.65, -22.55] },
  { id: 'sul_rj', label: 'Recorte Sul Fluminense (-44.85, -23.35, -43.55, -22.25)', bbox: [-44.85, -23.35, -43.55, -22.25] },
];

export const ConsultaPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { savedQueries, saveQueryBookmark, removeQueryBookmark } = useAppState();

  const [dataset, setDataset] = useState<QueryFilterInput['dataset']>(
    (searchParams.get('dataset') as QueryFilterInput['dataset']) || 'municipios_rj',
  );
  const [operator, setOperator] = useState<'AND' | 'OR'>(
    searchParams.get('operator') === 'OR' ? 'OR' : 'AND',
  );
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [ibgeCode, setIbgeCode] = useState(searchParams.get('ibgeCode') || '');
  const [region, setRegion] = useState(searchParams.get('region') || '');
  const [mesoregion, setMesoregion] = useState(searchParams.get('mesoregion') || '');
  const [biome, setBiome] = useState(searchParams.get('biome') || '');
  const [minAreaHa, setMinAreaHa] = useState(searchParams.get('minAreaHa') || '');
  const [maxAreaHa, setMaxAreaHa] = useState(searchParams.get('maxAreaHa') || '');
  const [propertyType, setPropertyType] = useState<'' | 'IRU' | 'AST'>('');
  const [fiscalModuleRange, setFiscalModuleRange] = useState('');
  const [cadastralCondition, setCadastralCondition] = useState('');
  const [bboxPresetId, setBboxPresetId] = useState<string>(searchParams.get('bboxPreset') || 'none');
  const [spatialPredicate, setSpatialPredicate] = useState<SpatialPredicate>(
    (searchParams.get('spatialPredicate') as SpatialPredicate) || 'intersects',
  );
  const [showApiSnippet, setShowApiSnippet] = useState(false);
  const [selectedCols, setSelectedCols] = useState<string[]>(
    DATASET_COLUMNS[
      ((searchParams.get('dataset') as QueryFilterInput['dataset']) || 'municipios_rj')
    ].map((c) => c.key),
  );
  const [sortBy, setSortBy] = useState('name');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);

  const [result, setResult] = useState<QueryResultPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Reset columns when dataset switches
  const handleDatasetChange = (next: QueryFilterInput['dataset']) => {
    setDataset(next);
    setSelectedCols(DATASET_COLUMNS[next].map((c) => c.key));
    setSortBy(DATASET_COLUMNS[next][0].key);
    setPage(1);
    setMesoregion('');
    setRegion('');
    setBiome('');
    setPropertyType('');
    setFiscalModuleRange('');
    setCadastralCondition('');
  };

  const buildPayload = useCallback(
    (overridePage?: number): QueryFilterInput => {
      const payload: QueryFilterInput = {
        dataset,
        operator,
        columns: selectedCols,
        sortBy,
        sortOrder,
        page: overridePage ?? page,
        pageSize: 15,
      };
      if (search.trim()) payload.search = search.trim();
      if (ibgeCode.trim()) payload.ibgeCode = ibgeCode.trim();
      if (region) payload.region = region;
      if (mesoregion) payload.mesoregion = mesoregion;
      if (biome) payload.biome = biome;
      if (minAreaHa !== '' && Number.isFinite(Number(minAreaHa))) payload.minAreaHa = Number(minAreaHa);
      if (maxAreaHa !== '' && Number.isFinite(Number(maxAreaHa))) payload.maxAreaHa = Number(maxAreaHa);
      if (propertyType) payload.propertyType = propertyType;
      if (fiscalModuleRange) payload.fiscalModuleRange = fiscalModuleRange;
      if (cadastralCondition) payload.cadastralCondition = cadastralCondition;
      const activePreset = SPATIAL_BBOX_PRESETS.find((p) => p.id === bboxPresetId);
      if (activePreset?.bbox) {
        payload.bbox = activePreset.bbox;
        payload.spatialPredicate = spatialPredicate;
      }
      return payload;
    },
    [
      dataset,
      operator,
      selectedCols,
      sortBy,
      sortOrder,
      page,
      search,
      ibgeCode,
      region,
      mesoregion,
      biome,
      minAreaHa,
      maxAreaHa,
      propertyType,
      fiscalModuleRange,
      cadastralCondition,
      bboxPresetId,
      spatialPredicate,
    ],
  );

  const execute = useCallback(
    async (overridePage?: number) => {
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      setLoading(true);
      setError(null);
      try {
        const payload = buildPayload(overridePage);
        const res = await terraCarApi.runQuery(payload, ctrl.signal);
        setResult(res);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setError(err instanceof Error ? err.message : 'Erro ao executar consulta.');
        }
      } finally {
        setLoading(false);
      }
    },
    [buildPayload],
  );

  useEffect(() => {
    execute();
  }, [execute]);

  const handleExport = async (format: 'csv' | 'json' | 'geojson' | 'xlsx') => {
    try {
      const exp = await terraCarApi.downloadExport(format, buildPayload(1));
      setNotice(
        `Exportação ${format.toUpperCase()} gerada (${exp.recordCount} registros · ${(exp.byteLength / 1024).toFixed(1)} KB).`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao gerar exportação.');
    }
  };

  const handleSaveBookmark = () => {
    const label = `${dataset} · ${search || mesoregion || region || 'Consulta personalizada'}`;
    saveQueryBookmark({
      label,
      dataset,
      params: buildPayload(1) as unknown as Record<string, unknown>,
    });
    setNotice('Consulta salva localmente nas suas preferências do navegador.');
  };

  const handleShareLink = async () => {
    const next = new URLSearchParams();
    next.set('dataset', dataset);
    next.set('operator', operator);
    if (search.trim()) next.set('search', search.trim());
    if (ibgeCode.trim()) next.set('ibgeCode', ibgeCode.trim());
    if (region) next.set('region', region);
    if (mesoregion) next.set('mesoregion', mesoregion);
    if (biome) next.set('biome', biome);
    if (minAreaHa) next.set('minAreaHa', minAreaHa);
    if (maxAreaHa) next.set('maxAreaHa', maxAreaHa);
    if (bboxPresetId !== 'none') {
      next.set('bboxPreset', bboxPresetId);
      next.set('spatialPredicate', spatialPredicate);
    }
    setSearchParams(next, { replace: true });
    try {
      await navigator.clipboard.writeText(window.location.href);
      setNotice('Link reproduzível da consulta (com filtros e semântica espacial) copiado.');
    } catch {
      setNotice('URL atualizada na barra de endereços para compartilhamento.');
    }
  };

  const availableCols = DATASET_COLUMNS[dataset];

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-[#171A17]/12">
        <div>
          <div className="text-xs font-mono-data text-[#004D32]">
            Módulo 04 · Acesso Granular, Projeção de Colunas e Exportação Seletiva
          </div>
          <h1 className="headline-chapter text-[#142D28] mt-1">Consulta Granular</h1>
          <a href="/atlas#car" className="underline">Consultar imóveis do SICAR no Atlas e exportar GeoJSON ou Excel</a>
          <p className="mt-1.5 text-sm text-[#434E46] max-w-2xl">
            Combine filtros estruturados com operadores AND/OR, selecione apenas os atributos desejados e acompanhe a redução real de volume transferido.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleSaveBookmark}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#171A17]/20 bg-[#FFFFFF] hover:bg-[#DFE9D4]/50 cursor-pointer"
          >
            <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Salvar consulta</span>
          </button>
          <button
            type="button"
            onClick={handleShareLink}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#171A17]/20 bg-[#FFFFFF] hover:bg-[#DFE9D4]/50 cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Copiar link</span>
          </button>
        </div>
      </div>

      {notice && (
        <div role="status" className="p-3 bg-[#DFE9D4]/70 border border-[#004D32]/25 text-xs text-[#142D28] flex justify-between">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} className="font-semibold underline cursor-pointer">
            Fechar
          </button>
        </div>
      )}

      {/* Query Builder Panel */}
      <section className="bg-[#FFFFFF] border border-[#171A17]/12 p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#171A17]/10">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['municipios_rj', 'Municípios RJ — Oficial IBGE (92)'],
                ['estados_br', 'Estados do Brasil — Oficial IBGE (27)'],
                ['demonstracao_parcelas_car', 'Parcelas CAR — Demonstração (24)'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => handleDatasetChange(key)}
                className={`px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                  dataset === key
                    ? 'bg-[#142D28] text-[#C5F64A]'
                    : 'bg-[#F6F6F0] text-[#171A17] hover:bg-[#DFE9D4]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="text-[#5C6860] font-medium">Operador lógico:</span>
            <button
              type="button"
              onClick={() => setOperator('AND')}
              className={`px-2.5 py-1 font-mono-data font-semibold cursor-pointer ${
                operator === 'AND' ? 'bg-[#004D32] text-[#FFFFFF]' : 'bg-[#F6F6F0] text-[#434E46]'
              }`}
            >
              AND (Todos)
            </button>
            <button
              type="button"
              onClick={() => setOperator('OR')}
              className={`px-2.5 py-1 font-mono-data font-semibold cursor-pointer ${
                operator === 'OR' ? 'bg-[#004D32] text-[#FFFFFF]' : 'bg-[#F6F6F0] text-[#434E46]'
              }`}
            >
              OR (Qualquer)
            </button>
          </div>
        </div>

        {/* Combinable Filter Inputs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <label className="space-y-1">
            <span className="block font-semibold text-[#171A17]">Busca textual</span>
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Nome ou código..."
              className="w-full px-3 py-2 bg-[#F6F6F0] border border-[#171A17]/20"
            />
          </label>

          <label className="space-y-1">
            <span className="block font-semibold text-[#171A17]">Código IBGE (prefixo)</span>
            <input
              type="text"
              value={ibgeCode}
              onChange={(e) => {
                setIbgeCode(e.target.value.replace(/\D/g, '').slice(0, 7));
                setPage(1);
              }}
              placeholder="Ex.: 3301"
              className="w-full px-3 py-2 bg-[#F6F6F0] border border-[#171A17]/20 font-mono-data"
            />
          </label>

          {dataset === 'estados_br' ? (
            <label className="space-y-1">
              <span className="block font-semibold text-[#171A17]">Grande Região</span>
              <select
                value={region}
                onChange={(e) => {
                  setRegion(e.target.value);
                  setPage(1);
                }}
                className="w-full px-3 py-2 bg-[#F6F6F0] border border-[#171A17]/20"
              >
                <option value="">Todas</option>
                {['Norte', 'Nordeste', 'Centro-Oeste', 'Sudeste', 'Sul'].map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </label>
          ) : (
            <label className="space-y-1">
              <span className="block font-semibold text-[#171A17]">Mesorregião (RJ)</span>
              <select
                value={mesoregion}
                onChange={(e) => {
                  setMesoregion(e.target.value);
                  setPage(1);
                }}
                className="w-full px-3 py-2 bg-[#F6F6F0] border border-[#171A17]/20"
              >
                <option value="">Todas</option>
                {RJ_MESOREGIONS.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </label>
          )}

          {dataset === 'demonstracao_parcelas_car' ? (
            <label className="space-y-1">
              <span className="block font-semibold text-[#171A17]">Tipo de imóvel (Demo)</span>
              <select
                value={propertyType}
                onChange={(e) => {
                  setPropertyType(e.target.value as '' | 'IRU' | 'AST');
                  setPage(1);
                }}
                className="w-full px-3 py-2 bg-[#F6F6F0] border border-[#171A17]/20"
              >
                <option value="">Todos</option>
                <option value="IRU">IRU — Imóvel Rural</option>
                <option value="AST">AST — Assentamento</option>
              </select>
            </label>
          ) : (
            <label className="space-y-1">
              <span className="block font-semibold text-[#171A17]">Bioma de referência</span>
              <select
                value={biome}
                onChange={(e) => {
                  setBiome(e.target.value);
                  setPage(1);
                }}
                className="w-full px-3 py-2 bg-[#F6F6F0] border border-[#171A17]/20"
              >
                <option value="">Todos</option>
                {['Amazônia', 'Cerrado', 'Mata Atlântica', 'Caatinga', 'Pantanal', 'Pampa'].map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </label>
          )}

          <label className="space-y-1">
            <span className="block font-semibold text-[#171A17]">Área mínima (ha)</span>
            <input
              type="number"
              min={0}
              value={minAreaHa}
              onChange={(e) => {
                setMinAreaHa(e.target.value);
                setPage(1);
              }}
              placeholder="0"
              className="w-full px-3 py-2 bg-[#F6F6F0] border border-[#171A17]/20 font-mono-data"
            />
          </label>

          <label className="space-y-1">
            <span className="block font-semibold text-[#171A17]">Área máxima (ha)</span>
            <input
              type="number"
              min={0}
              value={maxAreaHa}
              onChange={(e) => {
                setMaxAreaHa(e.target.value);
                setPage(1);
              }}
              placeholder="Sem limite"
              className="w-full px-3 py-2 bg-[#F6F6F0] border border-[#171A17]/20 font-mono-data"
            />
          </label>

          {dataset === 'demonstracao_parcelas_car' && (
            <>
              <label className="space-y-1">
                <span className="block font-semibold text-[#171A17]">Módulos Fiscais (Demo)</span>
                <select
                  value={fiscalModuleRange}
                  onChange={(e) => {
                    setFiscalModuleRange(e.target.value);
                    setPage(1);
                  }}
                  className="w-full px-3 py-2 bg-[#F6F6F0] border border-[#171A17]/20"
                >
                  <option value="">Todas as faixas</option>
                  <option value="Até 4 MF">Até 4 MF</option>
                  <option value="4 a 15 MF">4 a 15 MF</option>
                  <option value="Acima de 15 MF">Acima de 15 MF</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="block font-semibold text-[#171A17]">Condição cadastral (Demo)</span>
                <select
                  value={cadastralCondition}
                  onChange={(e) => {
                    setCadastralCondition(e.target.value);
                    setPage(1);
                  }}
                  className="w-full px-3 py-2 bg-[#F6F6F0] border border-[#171A17]/20"
                >
                  <option value="">Todas</option>
                  <option value="Aguardando análise">Aguardando análise (Demo)</option>
                  <option value="Em análise">Em análise (Demo)</option>
                </select>
              </label>
            </>
          )}

          <label className="space-y-1">
            <span className="block font-semibold text-[#171A17]">Recorte espacial (WGS 84 BBOX)</span>
            <select
              value={bboxPresetId}
              onChange={(e) => {
                setBboxPresetId(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 bg-[#F6F6F0] border border-[#171A17]/20"
            >
              {SPATIAL_BBOX_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="block font-semibold text-[#171A17]">Semântica espacial</span>
            <select
              value={spatialPredicate}
              disabled={bboxPresetId === 'none'}
              onChange={(e) => {
                setSpatialPredicate(e.target.value as SpatialPredicate);
                setPage(1);
              }}
              className="w-full px-3 py-2 bg-[#F6F6F0] border border-[#171A17]/20 disabled:opacity-50"
            >
              <option value="intersects">intersects — Interseção com o recorte</option>
              <option value="contains">contains — Totalmente contido no recorte</option>
              <option value="centroid">centroid — Centroide dentro do recorte</option>
            </select>
          </label>

          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={() => execute(1)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#142D28] text-[#C5F64A] hover:bg-[#004D32] cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Executar</span>
            </button>
            {loading && (
              <button
                type="button"
                onClick={() => abortRef.current?.abort()}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs border border-[#991B1B]/40 text-[#991B1B] cursor-pointer"
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>Cancelar</span>
              </button>
            )}
          </div>
        </div>

        {/* Column Projection Selector (Demonstrates real payload reduction) */}
        <div className="pt-4 border-t border-[#171A17]/10 flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-[#171A17] mb-2">
              Seleção de atributos (projeção de colunas — reduz bytes transferidos sem alterar a contagem ou geometrias)
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs">
              {availableCols.map((col) => {
                const checked = selectedCols.includes(col.key);
                return (
                  <label key={col.key} className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedCols((prev) => [...prev, col.key]);
                        } else if (selectedCols.length > 1) {
                          setSelectedCols((prev) => prev.filter((k) => k !== col.key));
                        }
                      }}
                      className="accent-[#004D32]"
                    />
                    <span>{col.label}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowApiSnippet((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#004D32] hover:underline shrink-0 cursor-pointer"
          >
            <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{showApiSnippet ? 'Ocultar equivalente API' : 'Ver equivalente API (/api/v1/query)'}</span>
          </button>
        </div>

        {showApiSnippet && (
          <div className="p-4 bg-[#142D28] text-[#E8EAE2] text-xs font-mono-data overflow-x-auto">
            <div className="text-[#A6BBC4] mb-2">POST /api/v1/query · Content-Type: application/json</div>
            <pre className="whitespace-pre-wrap">{JSON.stringify(buildPayload(page), null, 2)}</pre>
          </div>
        )}
      </section>

      {/* Transfer Efficiency & Selective Export Strip */}
      {result && (
        <section className="bg-[#142D28] text-[#E8EAE2] p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
            <div>
              <span className="text-[#A6BBC4] block">Registros encontrados</span>
              <span className="font-mono-data tabular-nums text-base font-semibold text-[#C5F64A]">
                {result.totalMatching} / {result.totalUniverse}
              </span>
            </div>
            <div>
              <span className="text-[#A6BBC4] block">Volume transferido (esta consulta)</span>
              <span className="font-mono-data tabular-nums text-base font-semibold">
                {(result.transferMetrics.responseBytes / 1024).toFixed(2)} KB
              </span>
            </div>
            <div>
              <span className="text-[#A6BBC4] block">Redução vs. conjunto integral</span>
              <span className="font-mono-data tabular-nums text-base font-semibold text-[#C5F64A]">
                -{result.transferMetrics.reductionPct}%
              </span>
            </div>
            <div>
              <span className="text-[#A6BBC4] block">Execução / Cache</span>
              <span className="font-mono-data tabular-nums text-base font-semibold">
                {result.transferMetrics.executionMs} ms · {result.transferMetrics.cacheHit ? 'HIT' : 'MISS'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-[#A6BBC4] mr-1">Exportar seleção:</span>
            {(['csv', 'json', 'geojson', 'xlsx'] as const).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => handleExport(fmt)}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-[#E8EAE2]/12 hover:bg-[#C5F64A] hover:text-[#142D28] transition-colors cursor-pointer uppercase"
              >
                <Download className="w-3 h-3" aria-hidden="true" />
                <span>{fmt}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Result Table */}
      {error && <div className="p-4 bg-[#FEE2E2] text-[#991B1B] text-xs">{error}</div>}

      {result && (
        <section className="bg-[#FFFFFF] border border-[#171A17]/12">
          <div className="px-5 py-3 border-b border-[#171A17]/10 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <ClassificationText classification={result.classification} />
              <span aria-hidden="true">·</span>
              <span className="text-[#5C6860]">Consulta {result.queryId}</span>
              {result.spatialPredicateApplied && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-data text-[#004D32]">
                    Semântica espacial: {result.spatialPredicateApplied}
                  </span>
                </>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-2.5 py-1 border border-[#171A17]/20 disabled:opacity-40 cursor-pointer"
              >
                Anterior
              </button>
              <span className="font-mono-data tabular-nums">
                Página {result.page} de {Math.max(1, Math.ceil(result.totalMatching / result.pageSize))}
              </span>
              <button
                type="button"
                disabled={page * result.pageSize >= result.totalMatching}
                onClick={() => setPage((p) => p + 1)}
                className="px-2.5 py-1 border border-[#171A17]/20 disabled:opacity-40 cursor-pointer"
              >
                Próxima
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#F6F6F0] border-b border-[#171A17]/12">
                  {result.columns.map((col) => {
                    const meta = availableCols.find((c) => c.key === col);
                    return (
                      <th key={col} className="py-3 px-3 font-semibold text-[#171A17] whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            if (sortBy === col) {
                              setSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'));
                            } else {
                              setSortBy(col);
                              setSortOrder('asc');
                            }
                          }}
                          className="hover:text-[#004D32] cursor-pointer"
                        >
                          {meta?.label || col} {sortBy === col ? (sortOrder === 'asc' ? '↑' : '↓') : ''}
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#171A17]/8">
                {result.rows.length === 0 ? (
                  <tr>
                    <td colSpan={result.columns.length} className="py-8 px-4 text-center text-[#5C6860]">
                      Nenhum registro encontrado para os filtros aplicados.
                    </td>
                  </tr>
                ) : (
                  result.rows.map((row, rIdx) => (
                    <tr key={rIdx} className="hover:bg-[#F6F6F0]">
                      {result.columns.map((col) => {
                        const val = row[col];
                        const isNum = typeof val === 'number';
                        return (
                          <td
                            key={col}
                            className={`py-2.5 px-3 whitespace-nowrap ${
                              isNum ? 'font-mono-data tabular-nums text-right' : 'text-[#171A17]'
                            }`}
                          >
                            {val === null || val === undefined
                              ? '—'
                              : isNum
                                ? val.toLocaleString('pt-BR')
                                : String(val)}
                          </td>
                        );
                      })}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="px-5 pb-4">
            <ProvenanceDisclosure provenance={result.provenance} compact />
          </div>
        </section>
      )}

      {/* Local Saved Queries */}
      {savedQueries.length > 0 && (
        <section className="bg-[#FFFFFF] border border-[#171A17]/12 p-5">
          <h2 className="text-xs font-semibold text-[#171A17] mb-3">Consultas salvas localmente</h2>
          <ul className="divide-y divide-[#171A17]/8 text-xs">
            {savedQueries.map((bm) => (
              <li key={bm.id} className="py-2 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    handleDatasetChange(bm.dataset);
                    if (typeof bm.params.search === 'string') setSearch(bm.params.search);
                    if (typeof bm.params.mesoregion === 'string') setMesoregion(bm.params.mesoregion);
                    if (typeof bm.params.region === 'string') setRegion(bm.params.region);
                  }}
                  className="text-left hover:text-[#004D32] font-medium cursor-pointer"
                >
                  {bm.label} · <span className="text-[#5C6860]">{new Date(bm.savedAt).toLocaleString('pt-BR')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => removeQueryBookmark(bm.id)}
                  aria-label="Remover consulta salva"
                  className="p-1 text-[#5C6860] hover:text-[#991B1B] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};
