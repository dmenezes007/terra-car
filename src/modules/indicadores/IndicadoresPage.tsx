import {NationalRanking} from '../atlas/NationalAtlas';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import * as echarts from 'echarts';
import { ClassificationText, ProvenanceDisclosure } from '../../components/ProvenanceDisclosure';
import { terraCarApi } from '../../services/terraCarApi';
import type { IndicatorItem, TerritoryRecord } from '../../types/terracar';

export const IndicadoresPage: React.FC = () => {
  const [indicators, setIndicators] = useState<IndicatorItem[]>([]);
  const [rjMuns, setRjMuns] = useState<TerritoryRecord[]>([]);
  const [ufs, setUfs] = useState<TerritoryRecord[]>([]);
  const [selectedMeso, setSelectedMeso] = useState<string>('Todas');
  const [selectedRegion, setSelectedRegion] = useState<string>('Todas');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const barChartRef = useRef<HTMLDivElement | null>(null);
  const scatterChartRef = useRef<HTMLDivElement | null>(null);
  const d3TreemapRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      terraCarApi.getIndicators(),
      terraCarApi.getTerritories('municipio'),
      terraCarApi.getTerritories('uf'),
    ])
      .then(([indRes, munRes, ufRes]) => {
        if (!active) return;
        setIndicators(indRes.indicators);
        setRjMuns(munRes.territories);
        setUfs(ufRes.territories);
        setLoading(false);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Erro ao carregar indicadores.');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const mesoregions = useMemo(() => {
    const set = new Set(rjMuns.map((m) => m.mesoregion || 'Outras'));
    return ['Todas', ...Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'))];
  }, [rjMuns]);

  const regions = useMemo(() => {
    const set = new Set(ufs.map((u) => u.region));
    return ['Todas', ...Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'))];
  }, [ufs]);

  const filteredMuns = useMemo(() => {
    if (selectedMeso === 'Todas') return rjMuns;
    return rjMuns.filter((m) => m.mesoregion === selectedMeso);
  }, [rjMuns, selectedMeso]);

  const filteredUfs = useMemo(() => {
    if (selectedRegion === 'Todas') return ufs;
    return ufs.filter((u) => u.region === selectedRegion);
  }, [ufs, selectedRegion]);

  // ECharts 1: Top Municipalities of Rio de Janeiro by Official Harvested Area (IBGE PAM 2023)
  useEffect(() => {
    if (!barChartRef.current || filteredMuns.length === 0) return;
    const chart = echarts.init(barChartRef.current);
    const top12 = [...filteredMuns]
      .filter((m) => (m.harvestedAreaHa2023 ?? 0) > 0)
      .sort((a, b) => (b.harvestedAreaHa2023 ?? 0) - (a.harvestedAreaHa2023 ?? 0))
      .slice(0, 12)
      .reverse();

    chart.setOption({
      animationDuration: 450,
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        formatter: (params: unknown) => {
          const item = (params as Array<{ name: string; value: number }>)[0];
          return `<strong>${item.name}</strong><br/>Área colhida PAM 2023: ${item.value.toLocaleString('pt-BR')} ha`;
        },
      },
      grid: { left: 150, right: 32, top: 16, bottom: 28 },
      xAxis: {
        type: 'value',
        axisLabel: { color: '#5C6860', fontSize: 11 },
        splitLine: { lineStyle: { color: 'rgba(23,26,23,0.08)' } },
      },
      yAxis: {
        type: 'category',
        data: top12.map((m) => m.name),
        axisLabel: { color: '#171A17', fontSize: 11 },
      },
      series: [
        {
          name: 'Área colhida (ha)',
          type: 'bar',
          data: top12.map((m) => m.harvestedAreaHa2023 ?? 0),
          itemStyle: { color: '#004D32' },
          emphasis: { itemStyle: { color: '#00A83B' } },
        },
      ],
    });

    const onResize = () => chart.resize();
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      chart.dispose();
    };
  }, [filteredMuns]);

  // ECharts 2: Scatter Plot — Official Territorial Area vs Harvested Area across UFs
  useEffect(() => {
    if (!scatterChartRef.current || filteredUfs.length === 0) return;
    const chart = echarts.init(scatterChartRef.current);

    chart.setOption({
      animationDuration: 450,
      tooltip: {
        trigger: 'item',
        formatter: (p: unknown) => {
          const d = (p as { data: [number, number, string, string] }).data;
          return `<strong>${d[2]} (${d[3]})</strong><br/>Área territorial: ${(d[0] / 1_000_000).toFixed(2)} mi ha<br/>Área colhida 2023: ${(d[1] / 1_000_000).toFixed(2)} mi ha`;
        },
      },
      grid: { left: 68, right: 24, top: 20, bottom: 44 },
      xAxis: {
        name: 'Área territorial oficial (ha)',
        nameLocation: 'middle',
        nameGap: 28,
        type: 'value',
        axisLabel: {
          color: '#5C6860',
          fontSize: 10,
          formatter: (v: number) => `${(v / 1_000_000).toFixed(0)}M`,
        },
        splitLine: { lineStyle: { color: 'rgba(23,26,23,0.08)' } },
      },
      yAxis: {
        name: 'Área colhida 2023 (ha)',
        type: 'value',
        axisLabel: {
          color: '#5C6860',
          fontSize: 10,
          formatter: (v: number) => `${(v / 1_000_000).toFixed(0)}M`,
        },
        splitLine: { lineStyle: { color: 'rgba(23,26,23,0.08)' } },
      },
      series: [
        {
          type: 'scatter',
          symbolSize: (val: number[]) => Math.max(10, Math.min(34, Math.sqrt(val[1] / 60000) * 3.5)),
          data: filteredUfs.map((u) => [u.areaHa, u.harvestedAreaHa2023 ?? 0, u.name, u.uf || '']),
          itemStyle: {
            color: (params: unknown) => {
              const d = (params as { data: [number, number, string, string] }).data;
              return d[3] === 'RJ' ? '#C5F64A' : '#299FC8';
            },
            borderColor: '#142D28',
            borderWidth: 1.2,
          },
          label: {
            show: true,
            position: 'top',
            formatter: (p: unknown) => (p as { data: [number, number, string, string] }).data[3],
            color: '#171A17',
            fontSize: 10,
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
  }, [filteredUfs]);

  // D3.js Bespoke Editorial Proportional Treemap by Rio de Janeiro Mesoregion (Official IBGE Area)
  useEffect(() => {
    if (!d3TreemapRef.current || rjMuns.length === 0) return;

    const grouped = d3.rollups(
      rjMuns,
      (vals) => ({
        areaHa: d3.sum(vals, (v) => v.areaHa),
        count: vals.length,
        harvested: d3.sum(vals, (v) => v.harvestedAreaHa2023 ?? 0),
      }),
      (d) => d.mesoregion || 'Outras',
    );

    interface MesoNode {
      name: string;
      areaHa?: number;
      count?: number;
      harvested?: number;
      children?: MesoNode[];
    }

    const root = d3
      .hierarchy<MesoNode>({
        name: 'RJ',
        children: grouped.map(([name, stats]) => ({ name, ...stats })),
      })
      .sum((d) => d.areaHa ?? 0)
      .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));

    const width = 640;
    const height = 270;
    const treemapRoot = d3.treemap<MesoNode>().size([width, height]).padding(3)(root);

    const svg = d3.select(d3TreemapRef.current);
    svg.selectAll('*').remove();

    const palette = ['#142D28', '#004D32', '#344F3C', '#56744F', '#299FC8', '#789263'];

    const leaves = treemapRoot.leaves();
    const cell = svg
      .selectAll('g')
      .data(leaves)
      .join('g')
      .attr('transform', (d) => `translate(${d.x0},${d.y0})`)
      .style('cursor', 'pointer')
      .on('click', (_event, d) => {
        setSelectedMeso((prev) => (prev === d.data.name ? 'Todas' : d.data.name));
      });

    cell
      .append('rect')
      .attr('width', (d) => Math.max(0, d.x1 - d.x0))
      .attr('height', (d) => Math.max(0, d.y1 - d.y0))
      .attr('fill', (d, i) => (selectedMeso === d.data.name ? '#C5F64A' : palette[i % palette.length]))
      .attr('stroke', '#F6F6F0')
      .attr('stroke-width', 1.5);

    cell
      .append('text')
      .attr('x', 10)
      .attr('y', 22)
      .attr('fill', (d) => (selectedMeso === d.data.name ? '#142D28' : '#E8EAE2'))
      .attr('font-size', 12)
      .attr('font-weight', 600)
      .text((d) => (d.x1 - d.x0 > 95 ? d.data.name : d.data.name.slice(0, 12)));

    cell
      .append('text')
      .attr('x', 10)
      .attr('y', 40)
      .attr('fill', (d) => (selectedMeso === d.data.name ? '#142D28' : '#DFE9D4'))
      .attr('font-size', 11)
      .attr('font-family', 'JetBrains Mono, monospace')
      .text((d) =>
        d.x1 - d.x0 > 95 && d.y1 - d.y0 > 50
          ? `${((d.data.areaHa ?? 0) / 1000).toFixed(0)}k ha · ${d.data.count ?? 0} mun.`
          : '',
      );
  }, [rjMuns, selectedMeso]);

  if (loading) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-12 text-sm text-[#5C6860]">
        Carregando indicadores verificados do Núcleo Terra CAR...
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-12 text-sm text-[#991B1B]">
        Erro ao carregar indicadores: {error}
      </div>
    );
  }

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
      {/* Editorial Header */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pb-6 border-b border-[#171A17]/12 items-end">
        <div className="lg:col-span-8">
          <div className="text-xs font-mono-data text-[#004D32]">
            Módulo 02 · Inteligência Analítica e Infografia Interativa
          </div>
          <h1 className="headline-chapter text-[#142D28] mt-1">Indicadores Territoriais</h1>
          <p className="mt-2 text-sm sm:text-base text-[#434E46] max-w-2xl leading-relaxed">
            Visualizações estatísticas reproduzíveis sobre a malha oficial deduplicada do IBGE (2024) e a Pesquisa Agrícola Municipal (2023), com filtragem cruzada por mesorregião e região.
          </p>
        </div>
        <div className="lg:col-span-4 bg-[#DFE9D4]/55 border border-[#004D32]/20 p-4 text-xs text-[#142D28]">
          <div className="font-semibold">Nota metodológica obrigatória</div>
          <p className="mt-1 leading-relaxed text-[#434E46]">
            Áreas territoriais oficiais do IBGE são <strong>geograficamente deduplicadas</strong>. Elas nunca devem ser confundidas com a soma bruta de áreas autodeclaradas no CAR (que podem apresentar sobreposições).
          </p>
        </div>
      </div>

      <div id="ranking-car" className="scroll-mt-20"><NationalRanking /></div>
      <section aria-label="Indicadores-chave verificados">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px bg-[#171A17]/12 border border-[#171A17]/12">
          {indicators.map((ind) => (
            <article key={ind.id} className="bg-[#FFFFFF] p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-[#5C6860]">
                  <ClassificationText classification={ind.classification} />
                  <span className="font-mono-data">Ref. {ind.referenceDate}</span>
                </div>
                <div className="mt-4 font-display text-4xl sm:text-5xl font-semibold text-[#142D28] tabular-nums tracking-tight">
                  {ind.formattedValue}
                </div>
                <h2 className="mt-2 text-sm font-semibold text-[#171A17]">{ind.title}</h2>
                <p className="mt-1.5 text-xs text-[#5C6860] leading-relaxed">
                  Universo: {ind.universe}. Denominador: {ind.denominator}.
                </p>
              </div>
              <ProvenanceDisclosure provenance={ind.provenance} compact />
            </article>
          ))}
        </div>
      </section>

      {/* D3.js Interactive Proportional Infographic (Cross-Filter Driver) */}
      <section className="bg-[#FFFFFF] border border-[#171A17]/12 p-6">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[#171A17]/10">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#142D28]">
              Proporção territorial por Mesorregião — Rio de Janeiro (D3.js)
            </h2>
            <p className="text-xs text-[#5C6860] mt-1">
              Clique em qualquer bloco do diagrama proporcional para filtrar o gráfico municipal ao lado. Mesorregião ativa:{' '}
              <strong className="text-[#004D32]">{selectedMeso}</strong>
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {mesoregions.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setSelectedMeso(m)}
                className={`px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                  selectedMeso === m
                    ? 'bg-[#142D28] text-[#C5F64A]'
                    : 'bg-[#F6F6F0] text-[#434E46] hover:bg-[#DFE9D4]'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6">
            <svg
              ref={d3TreemapRef}
              viewBox="0 0 640 270"
              role="img"
              aria-label="Diagrama proporcional D3 da área territorial oficial por mesorregião do Rio de Janeiro"
              className="w-full h-auto"
            />
          </div>
          <div className="lg:col-span-6">
            <div className="text-xs font-semibold text-[#171A17] mb-2">
              Maiores áreas agrícolas colhidas (PAM 2023) — {selectedMeso}
            </div>
            <div ref={barChartRef} className="w-full h-[270px]" aria-label="Gráfico de barras ECharts de área colhida por município do Rio de Janeiro" />
          </div>
        </div>

        {indicators[4] && <ProvenanceDisclosure provenance={indicators[4].provenance} />}
      </section>

      {/* National UF Comparative Scatter Plot (Apache ECharts) */}
      <section className="bg-[#FFFFFF] border border-[#171A17]/12 p-6">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[#171A17]/10">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#142D28]">
              Comparação Nacional: Área Territorial vs. Uso Agrícola Colhido (27 UFs)
            </h2>
            <p className="text-xs text-[#5C6860] mt-1">
              O Estado do Rio de Janeiro (destacado em verde-lima) contrasta com estados de fronteira agrícola extensiva.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {regions.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setSelectedRegion(r)}
                className={`px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                  selectedRegion === r
                    ? 'bg-[#142D28] text-[#C5F64A]'
                    : 'bg-[#F6F6F0] text-[#434E46] hover:bg-[#DFE9D4]'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        <div ref={scatterChartRef} className="mt-4 w-full h-[340px]" aria-label="Gráfico de dispersão ECharts comparando área territorial e área colhida nas 27 Unidades Federativas" />
        {indicators[0] && <ProvenanceDisclosure provenance={indicators[0].provenance} />}
      </section>
    </div>
  );
};

