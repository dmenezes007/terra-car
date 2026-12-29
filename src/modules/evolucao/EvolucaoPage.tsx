import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as echarts from 'echarts';
import { Download, Pause, Play, RotateCcw } from 'lucide-react';
import { ProvenanceDisclosure } from '../../components/ProvenanceDisclosure';
import { terraCarApi } from '../../services/terraCarApi';
import type { TimeSeriesDataset } from '../../types/terracar';

export const EvolucaoPage: React.FC = () => {
  const [seriesList, setSeriesList] = useState<TimeSeriesDataset[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [yearStart, setYearStart] = useState<number>(2014);
  const [yearEnd, setYearEnd] = useState<number>(2023);
  const [playbackYear, setPlaybackYear] = useState<number>(2023);
  const [isPlaying, setIsPlaying] = useState(false);
  const [loading, setLoading] = useState(true);

  const chartRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    terraCarApi
      .getTimeSeries()
      .then((res) => {
        setSeriesList(res.series);
        if (res.series.length > 0) {
          setSelectedId(res.series[0].id);
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const activeSeries = useMemo(
    () => seriesList.find((s) => s.id === selectedId) || seriesList[0],
    [seriesList, selectedId],
  );

  // Controllable temporal playback
  useEffect(() => {
    if (!isPlaying || !activeSeries) return;
    const timer = window.setInterval(() => {
      setPlaybackYear((prev) => {
        if (prev >= 2023) {
          setIsPlaying(false);
          return 2023;
        }
        return prev + 1;
      });
    }, 650);
    return () => window.clearInterval(timer);
  }, [isPlaying, activeSeries]);

  // Render ECharts time series up to playbackYear
  useEffect(() => {
    if (!chartRef.current || !activeSeries) return;
    const chart = echarts.init(chartRef.current);

    const visiblePoints = activeSeries.points.filter((p) => p.year <= playbackYear);

    chart.setOption({
      animationDuration: 300,
      tooltip: {
        trigger: 'axis',
        formatter: (params: unknown) => {
          const item = (params as Array<{ name: string; value: number }>)[0];
          return `<strong>Ano ${item.name}</strong><br/>Área colhida: ${item.value.toLocaleString('pt-BR')} ha`;
        },
      },
      grid: { left: 74, right: 28, top: 24, bottom: 36 },
      xAxis: {
        type: 'category',
        data: activeSeries.points.map((p) => String(p.year)),
        axisLabel: { color: '#434E46' },
      },
      yAxis: {
        type: 'value',
        axisLabel: {
          color: '#434E46',
          formatter: (v: number) =>
            v >= 1_000_000 ? `${(v / 1_000_000).toFixed(1)}M` : `${(v / 1000).toFixed(0)}k`,
        },
        splitLine: { lineStyle: { color: 'rgba(23,26,23,0.08)' } },
      },
      series: [
        {
          name: activeSeries.territoryName,
          type: 'line',
          smooth: 0.2,
          symbolSize: 8,
          data: visiblePoints.map((p) => p.value),
          lineStyle: { color: '#004D32', width: 3 },
          itemStyle: { color: '#00A83B', borderColor: '#142D28', borderWidth: 1.5 },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: 'rgba(0, 168, 59, 0.24)' },
              { offset: 1, color: 'rgba(0, 168, 59, 0.02)' },
            ]),
          },
        },
      ],
    });

    const onResize = () => chart.resize();
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      chart.dispose();
    };
  }, [activeSeries, playbackYear]);

  const comparison = useMemo(() => {
    if (!activeSeries) return null;
    const pStart = activeSeries.points.find((p) => p.year === yearStart);
    const pEnd = activeSeries.points.find((p) => p.year === yearEnd);
    if (!pStart || !pEnd) return null;
    const diff = pEnd.value - pStart.value;
    const pct = pStart.value > 0 ? (diff / pStart.value) * 100 : 0;
    return { pStart, pEnd, diff, pct };
  }, [activeSeries, yearStart, yearEnd]);

  const handleExportCsv = () => {
    if (!activeSeries) return;
    const lines = [
      'ano,territorio,area_colhida_ha,variacao_absoluta_ha,variacao_percentual',
      ...activeSeries.points.map(
        (p) => `${p.year},"${activeSeries.territoryName}",${p.value},${p.absoluteChange ?? ''},${p.percentChange ?? ''}`,
      ),
    ];
    const blob = new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `terracar-evolucao-${activeSeries.territoryId}-2014-2023.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading || !activeSeries) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-12 text-sm text-[#5C6860]">
        Carregando séries históricas verificadas (IBGE PAM 2014–2023)...
      </div>
    );
  }

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[#171A17]/12">
        <div>
          <div className="text-xs font-mono-data text-[#004D32]">
            Módulo 03 · Inteligência Temporal · Série Oficial Verificada (2014–2023)
          </div>
          <h1 className="headline-chapter text-[#142D28] mt-1">Evolução Territorial</h1>
          <p className="mt-2 text-sm text-[#434E46] max-w-2xl leading-relaxed">
            Análise histórica baseada em observações oficiais anuais do IBGE (Pesquisa Agrícola Municipal — Agregado 5457). Distinção explícita entre dinâmica de uso agrícola e evolução cadastral do CAR.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#142D28] text-[#E8EAE2] hover:bg-[#004D32] transition-colors cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Exportar série CSV</span>
        </button>
      </div>

      {/* Territory Switcher + Playback Bar */}
      <div className="bg-[#FFFFFF] border border-[#171A17]/12 p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            {seriesList.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSelectedId(s.id)}
                className={`px-3.5 py-2 text-xs font-semibold cursor-pointer transition-colors ${
                  activeSeries.id === s.id
                    ? 'bg-[#142D28] text-[#C5F64A]'
                    : 'bg-[#F6F6F0] text-[#171A17] hover:bg-[#DFE9D4]'
                }`}
              >
                {s.territoryName} ({s.category === 'uso_agricola' ? 'Uso agrícola IBGE' : s.category})
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                if (playbackYear >= 2023) setPlaybackYear(2014);
                setIsPlaying((p) => !p);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#DFE9D4] text-[#004D32] hover:bg-[#C5F64A]/60 cursor-pointer"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isPlaying ? 'Pausar linha do tempo' : 'Reproduzir década'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setPlaybackYear(2023);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs border border-[#171A17]/20 hover:bg-[#F6F6F0] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>2023</span>
            </button>
          </div>
        </div>

        {/* Interactive Scrubber */}
        <div className="flex items-center gap-4">
          <span className="text-xs font-mono-data text-[#5C6860]">2014</span>
          <input
            type="range"
            min={2014}
            max={2023}
            value={playbackYear}
            aria-label="Selecionar ano da linha do tempo"
            onChange={(e) => {
              setIsPlaying(false);
              setPlaybackYear(Number(e.target.value));
            }}
            className="flex-1 accent-[#004D32]"
          />
          <span className="text-xs font-mono-data font-semibold text-[#142D28] tabular-nums w-12 text-right">
            {playbackYear}
          </span>
        </div>

        <div ref={chartRef} className="w-full h-[340px]" aria-label="Série histórica interativa ECharts 2014 a 2023" />

        {/* Before & After Comparison Panel */}
        <div className="pt-5 border-t border-[#171A17]/12 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-5 flex flex-wrap items-center gap-3 text-xs">
            <label className="space-y-1">
              <span className="block font-semibold text-[#434E46]">Ano inicial (Antes)</span>
              <select
                value={yearStart}
                onChange={(e) => setYearStart(Number(e.target.value))}
                className="px-3 py-2 bg-[#F6F6F0] border border-[#171A17]/20 font-mono-data"
              >
                {activeSeries.points.map((p) => (
                  <option key={p.year} value={p.year}>{p.year}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="block font-semibold text-[#434E46]">Ano final (Depois)</span>
              <select
                value={yearEnd}
                onChange={(e) => setYearEnd(Number(e.target.value))}
                className="px-3 py-2 bg-[#F6F6F0] border border-[#171A17]/20 font-mono-data"
              >
                {activeSeries.points.map((p) => (
                  <option key={p.year} value={p.year}>{p.year}</option>
                ))}
              </select>
            </label>
          </div>

          {comparison && (
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <div className="text-xs text-[#5C6860]">Em {yearStart}</div>
                <div className="font-mono-data tabular-nums text-lg font-semibold text-[#171A17]">
                  {comparison.pStart.value.toLocaleString('pt-BR')} ha
                </div>
              </div>
              <div>
                <div className="text-xs text-[#5C6860]">Em {yearEnd}</div>
                <div className="font-mono-data tabular-nums text-lg font-semibold text-[#171A17]">
                  {comparison.pEnd.value.toLocaleString('pt-BR')} ha
                </div>
              </div>
              <div>
                <div className="text-xs text-[#5C6860]">Variação no período</div>
                <div
                  className={`font-mono-data tabular-nums text-lg font-semibold ${
                    comparison.diff >= 0 ? 'text-[#004D32]' : 'text-[#9A5B00]'
                  }`}
                >
                  {comparison.diff >= 0 ? '+' : ''}
                  {comparison.diff.toLocaleString('pt-BR')} ha ({comparison.pct >= 0 ? '+' : ''}
                  {comparison.pct.toFixed(1)}%)
                </div>
              </div>
            </div>
          )}
        </div>

        <ProvenanceDisclosure provenance={activeSeries.provenance} />
      </div>

      {/* Honest Transparency Block on Historical CAR & Land Cover Datasets */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-px bg-[#171A17]/12 border border-[#171A17]/12">
        <div className="bg-[#FFFFFF] p-5">
          <div className="text-xs font-semibold text-[#004D32]">Uso agrícola (Integrado — Oficial IBGE)</div>
          <p className="mt-2 text-xs text-[#434E46] leading-relaxed">
            Série anual completa 2014–2023 da Pesquisa Agrícola Municipal (Agregado 5457) verificada diretamente na API oficial do IBGE.
          </p>
        </div>
        <div className="bg-[#FFFFFF] p-5">
          <div className="text-xs font-semibold text-[#9A5B00]">Cobertura do solo (MapBiomas — Modo B / Importação)</div>
          <p className="mt-2 text-xs text-[#434E46] leading-relaxed">
            Séries raster de 30 m (1985–presente) não foram inventadas nem sintetizadas neste protótipo; requerem ingestão batch de coleção oficial MapBiomas.
          </p>
        </div>
        <div className="bg-[#FFFFFF] p-5">
          <div className="text-xs font-semibold text-[#5C6860]">Evolução cadastral SICAR (Credenciais / Importação)</div>
          <p className="mt-2 text-xs text-[#434E46] leading-relaxed">
            Variações de contagem cadastral no SICAR nunca devem ser confundidas com mudança ambiental física. Disponível mediante importação oficial ou Conecta gov.br.
          </p>
        </div>
      </div>
    </div>
  );
};
