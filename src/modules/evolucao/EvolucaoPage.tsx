import {useQuery} from '@tanstack/react-query';
import * as echarts from 'echarts';
import {Download, Pause, Play} from 'lucide-react';
import {useEffect, useMemo, useRef, useState} from 'react';
import {useSearchParams} from 'react-router-dom';
import {ProvenancePanel} from '../../design-system/components/ProvenancePanel';
import {usePreferences} from '../../hooks/usePreferences';
import {formatHa, formatNumberPtBr, formatPercent} from '../../lib/format';
import {api} from '../../services/apiClient';

export function EvolucaoPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const {prefs} = usePreferences();
  const [territoryId, setTerritoryId] = useState(searchParams.get('territory') || 'uf-33');
  const [yearFrom, setYearFrom] = useState(2015);
  const [yearTo, setYearTo] = useState(2023);
  const [activeYear, setActiveYear] = useState(2023);
  const [playing, setPlaying] = useState(false);

  const chartRef = useRef<HTMLDivElement | null>(null);

  const territoriesQuery = useQuery({
    queryKey: ['territories-evolucao'],
    queryFn: () => api.getTerritories({pageSize: 100}),
  });

  const seriesQuery = useQuery({
    queryKey: ['timeseries', territoryId],
    queryFn: () => api.getTimeSeries(territoryId),
  });

  // Temporal playback loop
  useEffect(() => {
    if (!playing || prefs.reduceMotion) return;
    const timer = setInterval(() => {
      setActiveYear((y) => (y >= yearTo ? yearFrom : y + 1));
    }, 900);
    return () => clearInterval(timer);
  }, [playing, yearFrom, yearTo, prefs.reduceMotion]);

  const primarySeries = seriesQuery.data?.series.find((s) => s.category === 'evolucao_uso_solo_agro');
  const derivedSeries = seriesQuery.data?.series.find((s) => s.category === 'evolucao_indicadores_derivados');
  const cadastralSeries = seriesQuery.data?.series.find((s) => s.category === 'evolucao_cadastral');
  const refBasesSeries = seriesQuery.data?.series.find((s) => s.category === 'evolucao_bases_referencia');

  const filteredPoints = useMemo(() => {
    return (primarySeries?.points || []).filter((p) => p.year >= yearFrom && p.year <= yearTo);
  }, [primarySeries, yearFrom, yearTo]);

  const pointFrom = filteredPoints.find((p) => p.year === yearFrom);
  const pointTo = filteredPoints.find((p) => p.year === activeYear) || filteredPoints[filteredPoints.length - 1];
  const deltaAbs =
    pointFrom?.value !== null && pointFrom?.value !== undefined && pointTo?.value !== null && pointTo?.value !== undefined
      ? pointTo.value - pointFrom.value
      : null;
  const deltaPct =
    deltaAbs !== null && pointFrom?.value && pointFrom.value > 0
      ? (deltaAbs / pointFrom.value) * 100
      : null;

  useEffect(() => {
    if (!chartRef.current || filteredPoints.length === 0) return;
    const chart = echarts.init(chartRef.current, undefined, {renderer: 'svg'});
    const muted = prefs.theme === 'dark' ? '#95A295' : '#667067';
    const grid = prefs.theme === 'dark' ? '#2A332A' : '#E2E6DE';

    chart.setOption({
      animation: !prefs.reduceMotion,
      tooltip: {
        trigger: 'axis',
        formatter: (params: unknown) => {
          const p = (params as Array<{name: string; value: number | null}>)[0];
          return `<strong>${p.name}</strong><br/>Área colhida: ${formatHa(p.value, 0)}`;
        },
      },
      grid: {left: 72, right: 24, top: 20, bottom: 36},
      xAxis: {
        type: 'category',
        data: filteredPoints.map((p) => String(p.year)),
        axisLabel: {color: muted, fontFamily: 'IBM Plex Mono', fontSize: 11},
      },
      yAxis: {
        type: 'value',
        axisLabel: {color: muted, fontFamily: 'IBM Plex Mono', fontSize: 10},
        splitLine: {lineStyle: {color: grid}},
      },
      series: [
        {
          name: 'Área colhida (ha)',
          type: 'line',
          smooth: false,
          symbol: 'circle',
          symbolSize: (val: unknown, params: {name: string}) =>
            Number(params.name) === activeYear ? 11 : 6,
          lineStyle: {color: '#004D32', width: 2.5},
          areaStyle: {color: 'rgba(0, 168, 59, 0.14)'},
          itemStyle: {
            color: (params: {name: string}) =>
              Number(params.name) === activeYear ? '#C5F64A' : '#004D32',
            borderColor: '#004D32',
            borderWidth: 2,
          },
          data: filteredPoints.map((p) => p.value),
        },
      ],
    });

    const onResize = () => chart.resize();
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      chart.dispose();
    };
  }, [filteredPoints, activeYear, prefs.theme, prefs.reduceMotion]);

  const handleExportCsv = () => {
    if (!primarySeries) return;
    const lines = [
      'ano,valor_hectares,variacao_absoluta_ha,variacao_percentual',
      ...filteredPoints.map(
        (p) => `${p.year},${p.value ?? ''},${p.absoluteChange ?? ''},${p.percentChange ?? ''}`
      ),
    ];
    const blob = new Blob([lines.join('\n')], {type: 'text/csv;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `terra-car-evolucao-${territoryId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <header className="pb-6 border-b border-[var(--border)] flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs text-[var(--text-muted)]">Módulo Evolução · Análise Temporal Documentada</p>
          <h1 className="display-section mt-1">Séries históricas e transformações</h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)] max-w-2xl">
            Separação metodológica rigorosa entre evolução agrícola/uso do solo (IBGE PAM 2015–2023),
            indicadores derivados, versionamento de bases de referência e evolução cadastral do SICAR.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Selecionar território para série histórica"
            value={territoryId}
            onChange={(e) => {
              setTerritoryId(e.target.value);
              setSearchParams({territory: e.target.value}, {replace: true});
            }}
            className="border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold min-h-[42px]"
          >
            <option value="BR">Brasil (Total 27 UFs)</option>
            <option value="uf-33">Estado do Rio de Janeiro (UF 33 — Piloto)</option>
            <optgroup label="Municípios do Piloto RJ">
              {territoriesQuery.data?.items
                .filter((t) => t.nivel === 'municipio')
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nome} (IBGE {m.codigoIbge})
                  </option>
                ))}
            </optgroup>
            <optgroup label="Unidades da Federação">
              {territoriesQuery.data?.items
                .filter((t) => t.nivel === 'uf' && t.codigoIbge !== '33')
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.nome} ({u.sigla})
                  </option>
                ))}
            </optgroup>
          </select>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 py-2 text-xs font-semibold min-h-[42px]"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Exportar CSV</span>
          </button>
        </div>
      </header>

      {/* Temporal Controls & Before/After Comparison */}
      <section className="border border-[var(--border)] bg-[var(--surface)] p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[var(--border)]">
          <div>
            <span className="font-mono text-[11px] text-[#004D32] dark:text-[#C5F64A]">
              01 · Evolução da área colhida agrícola (IBGE PAM)
            </span>
            <h2 className="font-display text-lg font-bold mt-0.5">
              {primarySeries?.territoryName || 'Carregando...'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label className="flex items-center gap-1.5">
              <span className="text-[var(--text-muted)]">De:</span>
              <select
                value={yearFrom}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setYearFrom(v);
                  if (v > yearTo) setYearTo(v);
                  if (activeYear < v) setActiveYear(v);
                }}
                className="border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 font-mono"
              >
                {[2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022].map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-1.5">
              <span className="text-[var(--text-muted)]">Até:</span>
              <select
                value={yearTo}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setYearTo(v);
                  if (v < yearFrom) setYearFrom(v);
                  if (activeYear > v) setActiveYear(v);
                }}
                className="border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 font-mono"
              >
                {[2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023].map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              disabled={prefs.reduceMotion}
              className="inline-flex items-center gap-1.5 bg-[#004D32] text-[#C5F64A] px-3.5 py-2 font-semibold disabled:opacity-40"
            >
              {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{playing ? 'Pausar' : 'Reproduzir'}</span>
            </button>
          </div>
        </div>

        {/* Timeline Scrubber */}
        <div>
          <div className="flex justify-between font-mono text-xs mb-1.5 tabular-nums">
            <span className="text-[var(--text-muted)]">Linha do tempo interativa</span>
            <span className="font-semibold text-[#004D32] dark:text-[#C5F64A]">Ano focado: {activeYear}</span>
          </div>
          <input
            type="range"
            aria-label="Selecionar ano na linha do tempo"
            min={yearFrom}
            max={yearTo}
            step={1}
            value={activeYear}
            onChange={(e) => {
              setPlaying(false);
              setActiveYear(Number(e.target.value));
            }}
            className="w-full accent-[#004D32]"
          />
        </div>

        {/* Before & After Comparison Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-px bg-[var(--border)] border border-[var(--border)] tabular-nums">
          <div className="bg-[var(--bg)] p-4">
            <p className="font-mono text-[11px] text-[var(--text-muted)]">Antes ({yearFrom})</p>
            <p className="mt-1 font-display text-2xl font-bold">{formatHa(pointFrom?.value, 0)}</p>
          </div>
          <div className="bg-[var(--bg)] p-4">
            <p className="font-mono text-[11px] text-[var(--text-muted)]">Ano focado ({activeYear})</p>
            <p className="mt-1 font-display text-2xl font-bold">{formatHa(pointTo?.value, 0)}</p>
          </div>
          <div className="bg-[var(--bg)] p-4">
            <p className="font-mono text-[11px] text-[var(--text-muted)]">Variação no período</p>
            <p className="mt-1 font-display text-2xl font-bold">
              {deltaAbs !== null ? `${deltaAbs >= 0 ? '+' : ''}${formatHa(deltaAbs, 0)}` : '—'}
              {deltaPct !== null && (
                <span className="ml-2 text-sm font-mono text-[var(--text-secondary)]">
                  ({deltaPct >= 0 ? '+' : ''}
                  {formatPercent(deltaPct, 1)})
                </span>
              )}
            </p>
          </div>
        </div>

        <div ref={chartRef} className="w-full h-[320px]" role="img" aria-label="Gráfico de evolução da área colhida de 2015 a 2023" />

        {/* Accessible Yearly Table */}
        <div className="overflow-x-auto border-t border-[var(--border)] pt-4">
          <table className="w-full text-xs text-left border-collapse tabular-nums">
            <thead className="font-mono text-[11px] text-[var(--text-muted)] border-b border-[var(--border)]">
              <tr>
                <th className="py-2 pr-4">Ano</th>
                <th className="py-2 px-4 text-right">Área colhida (ha)</th>
                <th className="py-2 px-4 text-right">Variação anual (ha)</th>
                <th className="py-2 px-4 text-right">Variação anual (%)</th>
                <th className="py-2 pl-4 text-right">Índice Base 100</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {filteredPoints.map((pt) => {
                const idxPt = derivedSeries?.points.find((d) => d.year === pt.year);
                return (
                  <tr
                    key={pt.year}
                    className={pt.year === activeYear ? 'bg-[var(--surface-subtle)] font-semibold' : ''}
                  >
                    <td className="py-2 pr-4 font-mono">{pt.year}</td>
                    <td className="py-2 px-4 text-right">{formatHa(pt.value, 0)}</td>
                    <td className="py-2 px-4 text-right">
                      {pt.absoluteChange !== null
                        ? `${pt.absoluteChange >= 0 ? '+' : ''}${formatNumberPtBr(pt.absoluteChange, 0)}`
                        : '—'}
                    </td>
                    <td className="py-2 px-4 text-right">
                      {pt.percentChange !== null
                        ? `${pt.percentChange >= 0 ? '+' : ''}${formatPercent(pt.percentChange, 1)}`
                        : '—'}
                    </td>
                    <td className="py-2 pl-4 text-right font-mono">
                      {idxPt?.value !== null && idxPt?.value !== undefined
                        ? formatNumberPtBr(idxPt.value, 1)
                        : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {primarySeries && <ProvenancePanel provenance={primarySeries.provenance} />}
      </section>

      {/* Explicit Separation: Cadastral Evolution (Unavailable) vs Reference Bases */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {cadastralSeries && (
          <section className="border border-[var(--border)] bg-[var(--surface)] p-5">
            <span className="font-mono text-[11px] text-[var(--text-muted)]">
              02 · Evolução Cadastral (SICAR / CAR)
            </span>
            <h2 className="font-display text-lg font-bold mt-1">{cadastralSeries.title}</h2>
            <p className="mt-3 text-sm text-[var(--text-secondary)] leading-relaxed">
              {cadastralSeries.unavailabilityReason}
            </p>
            <ProvenancePanel provenance={cadastralSeries.provenance} />
          </section>
        )}

        {refBasesSeries && (
          <section className="border border-[var(--border)] bg-[var(--surface)] p-5">
            <span className="font-mono text-[11px] text-[#004D32] dark:text-[#C5F64A]">
              03 · Evolução das Bases de Referência
            </span>
            <h2 className="font-display text-lg font-bold mt-1">{refBasesSeries.title}</h2>
            <ul className="mt-3 space-y-2 text-xs text-[var(--text-secondary)]">
              <li className="flex justify-between border-b border-[var(--border)] pb-2">
                <span className="font-mono">2017</span>
                <span>Censo Agropecuário IBGE (Agregado 6878 — Definitivo)</span>
              </li>
              <li className="flex justify-between border-b border-[var(--border)] pb-2">
                <span className="font-mono">2022</span>
                <span>Censo Demográfico IBGE (Agregado 4714 — População)</span>
              </li>
              <li className="flex justify-between pb-1">
                <span className="font-mono">2023</span>
                <span>Produção Agrícola Municipal IBGE (Agregado 5457) + Malha v3</span>
              </li>
            </ul>
            <ProvenancePanel provenance={refBasesSeries.provenance} />
          </section>
        )}
      </div>
    </div>
  );
}
