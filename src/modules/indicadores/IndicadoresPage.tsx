import {useQuery} from '@tanstack/react-query';
import * as echarts from 'echarts';
import {Table2, BarChart2} from 'lucide-react';
import {useEffect, useMemo, useRef, useState} from 'react';
import {ProvenancePanel} from '../../design-system/components/ProvenancePanel';
import {usePreferences} from '../../hooks/usePreferences';
import {formatHa, formatNumberPtBr, formatPercent} from '../../lib/format';
import {api} from '../../services/apiClient';
import type {TerritoryRecord} from '../../types/api';

function EChartCanvas({
  option,
  height = 340,
  ariaLabel,
  onPointClick,
}: {
  option: echarts.EChartsOption;
  height?: number;
  ariaLabel: string;
  onPointClick?: (name: string) => void;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const {prefs} = usePreferences();

  useEffect(() => {
    if (!ref.current) return;
    const chart = echarts.init(ref.current, undefined, {renderer: 'svg'});
    chart.setOption({
      animation: !prefs.reduceMotion,
      animationDuration: prefs.reduceMotion ? 0 : 450,
      textStyle: {fontFamily: 'Manrope, sans-serif'},
      ...option,
    });
    if (onPointClick) {
      chart.on('click', (params: {name?: string}) => {
        if (params.name) onPointClick(params.name);
      });
    }
    const onResize = () => chart.resize();
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      chart.dispose();
    };
  }, [option, prefs.reduceMotion, onPointClick]);

  return <div ref={ref} style={{height}} className="w-full" role="img" aria-label={ariaLabel} />;
}

export function IndicadoresPage() {
  const {prefs} = usePreferences();
  const [scope, setScope] = useState<'RJ' | 'BR'>('RJ');
  const [selectedRegion, setSelectedRegion] = useState<string>('Todas');
  const [showTableBar, setShowTableBar] = useState(false);
  const [showTableScatter, setShowTableScatter] = useState(false);
  const [compareA, setCompareA] = useState<string>('');
  const [compareB, setCompareB] = useState<string>('');
  const [highlightedName, setHighlightedName] = useState<string | null>(null);

  const indicatorsQuery = useQuery({
    queryKey: ['indicators', scope],
    queryFn: () => api.getIndicators(scope),
  });

  const territoriesQuery = useQuery({
    queryKey: ['territories-indicators', scope],
    queryFn: () =>
      api.getTerritories({
        nivel: scope === 'RJ' ? 'municipio' : 'uf',
        pageSize: 100,
        sortBy: 'areaEstabelecimentosHa2017',
        sortDir: 'desc',
      }),
  });

  const filteredItems = useMemo(() => {
    const items = territoriesQuery.data?.items || [];
    if (scope === 'BR' && selectedRegion !== 'Todas') {
      return items.filter((t) => t.regiao === selectedRegion);
    }
    return items;
  }, [territoriesQuery.data, scope, selectedRegion]);

  useEffect(() => {
    if (filteredItems.length >= 2) {
      setCompareA(filteredItems[0].id);
      setCompareB(filteredItems[1].id);
    }
  }, [scope, filteredItems.length]);

  const top15 = useMemo(() => filteredItems.slice(0, 15), [filteredItems]);
  const textColor = prefs.theme === 'dark' ? '#E2E8E2' : '#171A17';
  const mutedColor = prefs.theme === 'dark' ? '#95A295' : '#667067';
  const gridLine = prefs.theme === 'dark' ? '#2A332A' : '#E2E6DE';

  const barOption: echarts.EChartsOption = useMemo(
    () => ({
      tooltip: {
        trigger: 'axis',
        axisPointer: {type: 'shadow'},
        formatter: (params: unknown) => {
          const p = (params as Array<{name: string; value: number}>)[0];
          return `<strong>${p.name}</strong><br/>Área agropecuária: ${formatHa(p.value, 0)}`;
        },
      },
      grid: {left: 140, right: 24, top: 12, bottom: 32},
      xAxis: {
        type: 'value',
        axisLabel: {color: mutedColor, fontFamily: 'IBM Plex Mono', fontSize: 10},
        splitLine: {lineStyle: {color: gridLine}},
      },
      yAxis: {
        type: 'category',
        inverse: true,
        data: top15.map((t) => t.nome),
        axisLabel: {color: textColor, fontSize: 11},
        axisLine: {lineStyle: {color: gridLine}},
      },
      series: [
        {
          type: 'bar',
          data: top15.map((t) => ({
            value: t.areaEstabelecimentosHa2017 || 0,
            itemStyle: {
              color: highlightedName === t.nome ? '#C5F64A' : '#004D32',
              borderColor: highlightedName === t.nome ? '#171A17' : 'transparent',
              borderWidth: highlightedName === t.nome ? 1.5 : 0,
            },
          })),
          barMaxWidth: 18,
        },
      ],
    }),
    [top15, textColor, mutedColor, gridLine, highlightedName]
  );

  const scatterOption: echarts.EChartsOption = useMemo(
    () => ({
      tooltip: {
        trigger: 'item',
        formatter: (params: unknown) => {
          const d = (params as {data: {name: string; value: [number, number, number]}}).data;
          return `<strong>${d.name}</strong><br/>Estabelecimentos: ${formatNumberPtBr(d.value[0])}<br/>Área agro: ${formatHa(d.value[1], 0)}<br/>Ocupação: ${formatPercent(d.value[2], 1)}`;
        },
      },
      grid: {left: 72, right: 24, top: 18, bottom: 44},
      xAxis: {
        name: 'Estabelecimentos (2017)',
        nameLocation: 'middle',
        nameGap: 26,
        nameTextStyle: {color: mutedColor, fontSize: 11},
        axisLabel: {color: mutedColor, fontFamily: 'IBM Plex Mono', fontSize: 10},
        splitLine: {lineStyle: {color: gridLine}},
      },
      yAxis: {
        name: 'Área agropecuária (ha)',
        nameTextStyle: {color: mutedColor, fontSize: 11},
        axisLabel: {color: mutedColor, fontFamily: 'IBM Plex Mono', fontSize: 10},
        splitLine: {lineStyle: {color: gridLine}},
      },
      series: [
        {
          type: 'scatter',
          symbolSize: (val: number[]) => Math.max(8, Math.min(28, Math.sqrt(val[2] || 10) * 2.6)),
          data: filteredItems.map((t) => ({
            name: t.nome,
            value: [
              t.estabelecimentosAgro2017 || 0,
              t.areaEstabelecimentosHa2017 || 0,
              t.taxaOcupacaoAgroPct || 0,
            ],
            itemStyle: {
              color: highlightedName === t.nome ? '#C5F64A' : '#00A83B',
              borderColor: '#004D32',
              borderWidth: 1,
              opacity: highlightedName && highlightedName !== t.nome ? 0.35 : 0.85,
            },
          })),
        },
      ],
    }),
    [filteredItems, mutedColor, gridLine, highlightedName]
  );

  const treemapOption: echarts.EChartsOption = useMemo(
    () => ({
      tooltip: {
        formatter: (info: unknown) => {
          const i = info as {name: string; value: number};
          return `<strong>${i.name}</strong><br/>Área territorial: ${formatHa(i.value, 0)}`;
        },
      },
      series: [
        {
          type: 'treemap',
          roam: false,
          nodeClick: false,
          breadcrumb: {show: false},
          label: {show: true, color: '#FFFFFF', fontSize: 11},
          itemStyle: {borderColor: prefs.theme === 'dark' ? '#0F120F' : '#F6F6F0', borderWidth: 1.5},
          levels: [
            {
              color: ['#004D32', '#006B43', '#00A83B', '#299FC8', '#5E7C64'],
            },
          ],
          data: filteredItems.slice(0, 24).map((t) => ({
            name: t.nome,
            value: t.areaTerritorialHa || 0,
          })),
        },
      ],
    }),
    [filteredItems, prefs.theme]
  );

  const itemA: TerritoryRecord | undefined = filteredItems.find((t) => t.id === compareA);
  const itemB: TerritoryRecord | undefined = filteredItems.find((t) => t.id === compareB);
  const mainProvenance = indicatorsQuery.data?.items[0]?.provenance;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[var(--border)]">
        <div>
          <p className="font-mono text-xs text-[var(--text-muted)]">Módulo Indicadores · Infografia analítica interativa</p>
          <h1 className="display-section mt-1">Inteligência territorial em números</h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)] max-w-2xl">
            Compare escalas territoriais com cross-filtering interativo e alternativas tabulares acessíveis.
            Área territorial oficial e área agropecuária censitária são apresentadas separadamente de
            perímetros declarados no CAR (sem somar sobreposições como área geográfica única).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex border border-[var(--border)] bg-[var(--surface)] p-1">
            <button
              type="button"
              onClick={() => {
                setScope('RJ');
                setSelectedRegion('Todas');
                setHighlightedName(null);
              }}
              className={`px-3.5 py-2 text-xs font-semibold min-h-[38px] ${
                scope === 'RJ' ? 'bg-[#004D32] text-[#C5F64A]' : 'text-[var(--text-secondary)]'
              }`}
            >
              Piloto RJ (92 mun.)
            </button>
            <button
              type="button"
              onClick={() => {
                setScope('BR');
                setHighlightedName(null);
              }}
              className={`px-3.5 py-2 text-xs font-semibold min-h-[38px] ${
                scope === 'BR' ? 'bg-[#004D32] text-[#C5F64A]' : 'text-[var(--text-secondary)]'
              }`}
            >
              Brasil (27 UFs)
            </button>
          </div>

          {scope === 'BR' && (
            <select
              aria-label="Filtrar por grande região"
              value={selectedRegion}
              onChange={(e) => setSelectedRegion(e.target.value)}
              className="border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-medium min-h-[42px]"
            >
              {['Todas', 'Norte', 'Nordeste', 'Sudeste', 'Sul', 'Centro-Oeste'].map((r) => (
                <option key={r} value={r}>
                  Região: {r}
                </option>
              ))}
            </select>
          )}
        </div>
      </header>

      {/* Active cross-filter banner */}
      {highlightedName && (
        <div className="border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-4 py-2.5 flex items-center justify-between text-xs">
          <span>
            Destaque sincronizado ativo: <strong>{highlightedName}</strong> (clique novamente na barra ou limpe)
          </span>
          <button
            type="button"
            onClick={() => setHighlightedName(null)}
            className="font-semibold underline"
          >
            Limpar destaque
          </button>
        </div>
      )}

      {/* Key Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[var(--border)] border border-[var(--border)]">
        {indicatorsQuery.data?.items.slice(0, 4).map((ind) => (
          <div key={ind.id} className="bg-[var(--surface)] p-5">
            <p className="text-xs text-[var(--text-muted)]">{ind.shortTitle}</p>
            <p className="mt-2 font-display text-2xl sm:text-3xl font-bold tabular-nums">
              {ind.formattedValue}
            </p>
            <p className="mt-1 font-mono text-[11px] text-[var(--text-secondary)]">
              {ind.provenance.status} · Ref. {ind.provenance.referenceDate}
            </p>
          </div>
        ))}
      </div>

      {/* Primary Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Ranking Horizontal Bar Chart */}
        <section className="border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold">
                Maiores áreas de estabelecimentos agropecuários (Top 15)
              </h2>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Unidade: hectares · Clique em uma barra para destacar nos demais gráficos
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowTableBar((v) => !v)}
              className="inline-flex items-center gap-1.5 border border-[var(--border)] px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0"
            >
              {showTableBar ? <BarChart2 className="w-3.5 h-3.5" /> : <Table2 className="w-3.5 h-3.5" />}
              <span>{showTableBar ? 'Gráfico' : 'Tabela'}</span>
            </button>
          </div>

          <div className="mt-4">
            {showTableBar ? (
              <div className="overflow-x-auto max-h-[340px]">
                <table className="w-full text-xs text-left border-collapse tabular-nums">
                  <thead className="border-b border-[var(--border)] text-[var(--text-muted)] font-mono">
                    <tr>
                      <th className="py-2 pr-3">Território</th>
                      <th className="py-2 px-3 text-right">Área Agro (ha)</th>
                      <th className="py-2 pl-3 text-right">Ocupação (%)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {top15.map((t) => (
                      <tr key={t.id}>
                        <td className="py-2 pr-3 font-medium">{t.nome}</td>
                        <td className="py-2 px-3 text-right">{formatHa(t.areaEstabelecimentosHa2017, 0)}</td>
                        <td className="py-2 pl-3 text-right">{formatPercent(t.taxaOcupacaoAgroPct, 1)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EChartCanvas
                option={barOption}
                height={360}
                ariaLabel="Gráfico de barras horizontais das maiores áreas agropecuárias"
                onPointClick={(name) => setHighlightedName((prev) => (prev === name ? null : name))}
              />
            )}
          </div>
          {mainProvenance && <ProvenancePanel provenance={mainProvenance} compact />}
        </section>

        {/* Scatter Plot: Establishments vs Area */}
        <section className="border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold">
                Relação entre quantidade de estabelecimentos e área total
              </h2>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Tamanho do ponto proporcional à taxa de ocupação agropecuária (%)
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowTableScatter((v) => !v)}
              className="inline-flex items-center gap-1.5 border border-[var(--border)] px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0"
            >
              {showTableScatter ? <BarChart2 className="w-3.5 h-3.5" /> : <Table2 className="w-3.5 h-3.5" />}
              <span>{showTableScatter ? 'Gráfico' : 'Tabela'}</span>
            </button>
          </div>

          <div className="mt-4">
            {showTableScatter ? (
              <div className="overflow-x-auto max-h-[360px]">
                <table className="w-full text-xs text-left border-collapse tabular-nums">
                  <thead className="border-b border-[var(--border)] text-[var(--text-muted)] font-mono">
                    <tr>
                      <th className="py-2 pr-3">Território</th>
                      <th className="py-2 px-3 text-right">Estabelecimentos</th>
                      <th className="py-2 pl-3 text-right">Área média (ha)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {filteredItems.slice(0, 20).map((t) => (
                      <tr key={t.id}>
                        <td className="py-2 pr-3 font-medium">{t.nome}</td>
                        <td className="py-2 px-3 text-right">{formatNumberPtBr(t.estabelecimentosAgro2017)}</td>
                        <td className="py-2 pl-3 text-right">{formatHa(t.areaMediaEstabelecimentoHa, 1)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EChartCanvas
                option={scatterOption}
                height={360}
                ariaLabel="Gráfico de dispersão de estabelecimentos agropecuários por área"
                onPointClick={(name) => setHighlightedName((prev) => (prev === name ? null : name))}
              />
            )}
          </div>
          {mainProvenance && <ProvenancePanel provenance={mainProvenance} compact />}
        </section>
      </div>

      {/* Treemap + Side-by-Side Territorial Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 border border-[var(--border)] bg-[var(--surface)] p-5">
          <h2 className="font-display text-lg font-bold">
            Participação proporcional da área territorial oficial
          </h2>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Treemap proporcional em hectares · Fonte: IBGE Agregado 1301 (Var 615)
          </p>
          <div className="mt-4">
            <EChartCanvas
              option={treemapOption}
              height={320}
              ariaLabel="Treemap proporcional de área territorial oficial"
            />
          </div>
        </section>

        <section className="lg:col-span-5 border border-[var(--border)] bg-[var(--surface)] p-5 flex flex-col justify-between">
          <div>
            <h2 className="font-display text-lg font-bold">Comparação territorial lado a lado</h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Selecione duas unidades para comparar indicadores oficiais e derivados
            </p>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <select
                aria-label="Primeiro território para comparação"
                value={compareA}
                onChange={(e) => setCompareA(e.target.value)}
                className="border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-xs font-medium"
              >
                {filteredItems.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.nome}
                  </option>
                ))}
              </select>
              <select
                aria-label="Segundo território para comparação"
                value={compareB}
                onChange={(e) => setCompareB(e.target.value)}
                className="border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-xs font-medium"
              >
                {filteredItems.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.nome}
                  </option>
                ))}
              </select>
            </div>

            {itemA && itemB && (
              <table className="mt-4 w-full text-xs border-collapse tabular-nums">
                <thead>
                  <tr className="border-b border-[var(--border)] font-mono text-[var(--text-muted)]">
                    <th className="py-2 text-left">Indicador</th>
                    <th className="py-2 text-right">{itemA.nome}</th>
                    <th className="py-2 text-right">{itemB.nome}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  <tr>
                    <td className="py-2.5 text-[var(--text-secondary)]">Área territorial</td>
                    <td className="py-2.5 text-right font-semibold">{formatHa(itemA.areaTerritorialHa, 0)}</td>
                    <td className="py-2.5 text-right font-semibold">{formatHa(itemB.areaTerritorialHa, 0)}</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 text-[var(--text-secondary)]">Estabelecimentos (2017)</td>
                    <td className="py-2.5 text-right font-semibold">
                      {formatNumberPtBr(itemA.estabelecimentosAgro2017)}
                    </td>
                    <td className="py-2.5 text-right font-semibold">
                      {formatNumberPtBr(itemB.estabelecimentosAgro2017)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 text-[var(--text-secondary)]">Área agropecuária</td>
                    <td className="py-2.5 text-right font-semibold">
                      {formatHa(itemA.areaEstabelecimentosHa2017, 0)}
                    </td>
                    <td className="py-2.5 text-right font-semibold">
                      {formatHa(itemB.areaEstabelecimentosHa2017, 0)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 text-[var(--text-secondary)]">Ocupação agro (derivado)</td>
                    <td className="py-2.5 text-right font-semibold">{formatPercent(itemA.taxaOcupacaoAgroPct, 1)}</td>
                    <td className="py-2.5 text-right font-semibold">{formatPercent(itemB.taxaOcupacaoAgroPct, 1)}</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 text-[var(--text-secondary)]">Área média / estab.</td>
                    <td className="py-2.5 text-right font-semibold">
                      {formatHa(itemA.areaMediaEstabelecimentoHa, 1)}
                    </td>
                    <td className="py-2.5 text-right font-semibold">
                      {formatHa(itemB.areaMediaEstabelecimentoHa, 1)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 text-[var(--text-secondary)]">Área colhida (PAM 2023)</td>
                    <td className="py-2.5 text-right font-semibold">{formatHa(itemA.areaColhidaHa2023, 0)}</td>
                    <td className="py-2.5 text-right font-semibold">{formatHa(itemB.areaColhidaHa2023, 0)}</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 text-[var(--text-secondary)]">População (2022)</td>
                    <td className="py-2.5 text-right font-semibold">{formatNumberPtBr(itemA.populacao2022)}</td>
                    <td className="py-2.5 text-right font-semibold">{formatNumberPtBr(itemB.populacao2022)}</td>
                  </tr>
                </tbody>
              </table>
            )}
          </div>

          <p className="mt-4 pt-3 border-t border-[var(--border)] text-[11px] text-[var(--text-muted)]">
            Nota metodológica: A área territorial oficial IBGE não sofre duplicidade. Ao analisar dados
            declaratórios do CAR, sobreposições de polígonos exigem deduplicação espacial.
          </p>
        </section>
      </div>
    </div>
  );
}
