import {useQuery} from '@tanstack/react-query';
import * as turf from '@turf/turf';
import {
  Compass,
  Download,
  Layers,
  Ruler,
  Share2,
  SlidersHorizontal,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import * as maplibregl from 'maplibre-gl';
import {useEffect, useMemo, useRef, useState} from 'react';
import {Link, useSearchParams} from 'react-router-dom';
import {ProvenanceInline} from '../../design-system/components/ProvenancePanel';
import {usePreferences} from '../../hooks/usePreferences';
import {formatHa, formatNumberPtBr, formatPercent} from '../../lib/format';
import {api} from '../../services/apiClient';

import {CarAtlasPanel} from './CarAtlasPanel';

type ChoroplethMetric =
  | 'taxaOcupacaoAgroPct'
  | 'estabelecimentosAgro2017'
  | 'areaTerritorialHa'
  | 'areaColhidaHa2023';

const METRIC_LABELS: Record<ChoroplethMetric, {label: string; unit: string; stops: [number, string][]}> = {
  taxaOcupacaoAgroPct: {
    label: 'Ocupação agropecuária (2017)',
    unit: '%',
    stops: [
      [0, '#DFE9D4'],
      [25, '#9ED49B'],
      [50, '#2BB058'],
      [75, '#006B43'],
      [95, '#004D32'],
    ],
  },
  estabelecimentosAgro2017: {
    label: 'Estabelecimentos agropecuários (2017)',
    unit: 'unidades',
    stops: [
      [0, '#E7D3B2'],
      [200, '#B8D8A3'],
      [800, '#36B059'],
      [2000, '#007A43'],
      [4000, '#004D32'],
    ],
  },
  areaTerritorialHa: {
    label: 'Área territorial oficial (IBGE)',
    unit: 'ha',
    stops: [
      [0, '#DFE9D4'],
      [25000, '#8DC9D8'],
      [75000, '#299FC8'],
      [150000, '#136B8A'],
      [300000, '#004D32'],
    ],
  },
  areaColhidaHa2023: {
    label: 'Área colhida de lavouras (PAM 2023)',
    unit: 'ha',
    stops: [
      [0, '#F6F6F0'],
      [500, '#E7D3B2'],
      [2500, '#FFB43B'],
      [10000, '#00A83B'],
      [40000, '#004D32'],
    ],
  },
};

const FALLBACK_VECTOR_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {},
  layers: [
    {
      id: 'background',
      type: 'background',
      paint: {'background-color': '#ECEFE8'},
    },
  ],
};

export function AtlasPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const {prefs, toggleFavorite, isFavorite} = usePreferences();

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [mapReady, setMapReady] = useState(false);

  const [activeLayer, setActiveLayer] = useState<'rj-municipios' | 'br-ufs'>('rj-municipios');
  const [showDemoPolygons, setShowDemoPolygons] = useState(() => searchParams.get('demo') === '1');
  const [metric, setMetric] = useState<ChoroplethMetric>('taxaOcupacaoAgroPct');
  const [fillOpacity, setFillOpacity] = useState(0.72);
  const [panelOpen, setPanelOpen] = useState(true);
  const [selectedFeature, setSelectedFeature] = useState<Record<string, unknown> | null>(null);

  // Geodesic Measurement Tool
  const [measureMode, setMeasureMode] = useState<'off' | 'distance' | 'area'>('off');
  const [measurePoints, setMeasurePoints] = useState<[number, number][]>([]);
  const measureModeRef = useRef(measureMode);
  measureModeRef.current = measureMode;

  const [shareCopied, setShareCopied] = useState(false);

  const rjGeoQuery = useQuery({
    queryKey: ['features', 'rj-municipios'],
    queryFn: () => api.getFeatures('rj-municipios'),
  });

  const brGeoQuery = useQuery({
    queryKey: ['features', 'br-ufs'],
    queryFn: () => api.getFeatures('br-ufs'),
  });

  const demoGeoQuery = useQuery({
    queryKey: ['features', 'demo-imoveis-rj'],
    queryFn: () => api.getFeatures('demo-imoveis-rj'),
    enabled: showDemoPolygons,
  });

  const sicarImportedQuery = useQuery({
    queryKey: ['features', 'sicar-importados'],
    queryFn: () => api.getFeatures('sicar-importados'),
  });

  const territoriesQuery = useQuery({
    queryKey: ['territories-atlas-jump'],
    queryFn: () => api.getTerritories({pageSize: 100}),
  });

  // Geodesic measurement result (Turf.js WGS84 ellipsoid)
  const measurementResult = useMemo(() => {
    if (measurePoints.length < 2) return null;
    if (measureMode === 'distance') {
      const line = turf.lineString(measurePoints);
      const km = turf.length(line, {units: 'kilometers'});
      return {label: 'Distância geodésica', value: `${formatNumberPtBr(km, 2)} km`};
    }
    if (measureMode === 'area' && measurePoints.length >= 3) {
      const closed = [...measurePoints, measurePoints[0]];
      const poly = turf.polygon([closed]);
      const ha = turf.area(poly) / 10_000;
      return {label: 'Área geodésica (WGS84)', value: formatHa(ha, 2)};
    }
    return null;
  }, [measureMode, measurePoints]);

  // Initialize MapLibre GL JS
  useEffect(() => {
    if (!mapContainerRef.current) return;

    const initialLng = Number(searchParams.get('lng')) || -42.85;
    const initialLat = Number(searchParams.get('lat')) || -22.25;
    const initialZoom = Number(searchParams.get('z')) || 7.2;

    const styleUrl = prefs.lowDataMode
      ? FALLBACK_VECTOR_STYLE
      : prefs.theme === 'dark'
        ? import.meta.env.VITE_MAP_DARK_STYLE_URL || 'https://tiles.openfreemap.org/styles/dark'
        : import.meta.env.VITE_MAP_STYLE_URL || 'https://tiles.openfreemap.org/styles/positron';

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: styleUrl,
      center: [initialLng, initialLat],
      zoom: initialZoom,
      attributionControl: {compact: true},
    });

    map.addControl(new maplibregl.NavigationControl({showCompass: true}), 'top-right');
    map.addControl(new maplibregl.ScaleControl({maxWidth: 120, unit: 'metric'}), 'bottom-right');

    map.on('load', () => {
      setMapReady(true);
    });

    map.on('error', () => {
      // If external basemap style fails offline, gracefully fall back to offline vector canvas
      if (!map.isStyleLoaded()) {
        map.setStyle(FALLBACK_VECTOR_STYLE);
      }
    });

    map.on('click', (e: maplibregl.MapMouseEvent) => {
      if (measureModeRef.current !== 'off') {
        setMeasurePoints((prev) => [...prev, [Number(e.lngLat.lng.toFixed(5)), Number(e.lngLat.lat.toFixed(5))]]);
        return;
      }

      const clickableLayers = ['demo-imoveis-fill', 'sicar-import-fill', 'rj-mun-fill', 'br-uf-fill'].filter((id) =>
        map.getLayer(id)
      );
      if (clickableLayers.length === 0) return;

      const hits = map.queryRenderedFeatures(e.point, {layers: clickableLayers});
      if (hits.length > 0) {
        setSelectedFeature(hits[0].properties as Record<string, unknown>);
      }
    });

    mapRef.current = map;
    return () => {
      setMapReady(false);
      map.remove();
      mapRef.current = null;
    };
  }, [prefs.theme, prefs.lowDataMode]);

  // Synchronize GeoJSON sources and choropleth styling
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const currentData = activeLayer === 'rj-municipios' ? rjGeoQuery.data : brGeoQuery.data;
    if (!currentData) return;

    const stops = METRIC_LABELS[metric].stops;
    const fillColorExpr: maplibregl.ExpressionSpecification = [
      'interpolate',
      ['linear'],
      ['coalesce', ['to-number', ['get', metric]], 0],
      ...stops.flatMap(([v, color]) => [v, color]),
    ] as unknown as maplibregl.ExpressionSpecification;

    // Remove older layers cleanly
    for (const lid of [
      'rj-mun-fill',
      'rj-mun-line',
      'br-uf-fill',
      'br-uf-line',
      'demo-imoveis-fill',
      'demo-imoveis-line',
      'sicar-import-fill',
      'sicar-import-line',
    ]) {
      if (map.getLayer(lid)) map.removeLayer(lid);
    }

    const primarySourceId = activeLayer === 'rj-municipios' ? 'rj-mun-src' : 'br-uf-src';
    const fillId = activeLayer === 'rj-municipios' ? 'rj-mun-fill' : 'br-uf-fill';
    const lineId = activeLayer === 'rj-municipios' ? 'rj-mun-line' : 'br-uf-line';

    if (map.getSource(primarySourceId)) {
      (map.getSource(primarySourceId) as maplibregl.GeoJSONSource).setData(
        currentData as unknown as GeoJSON.FeatureCollection
      );
    } else {
      map.addSource(primarySourceId, {
        type: 'geojson',
        data: currentData as unknown as GeoJSON.FeatureCollection,
      });
    }

    map.addLayer({
      id: fillId,
      type: 'fill',
      source: primarySourceId,
      paint: {
        'fill-color': fillColorExpr,
        'fill-opacity': fillOpacity,
      },
    });

    map.addLayer({
      id: lineId,
      type: 'line',
      source: primarySourceId,
      paint: {
        'line-color': prefs.theme === 'dark' ? '#C5F64A' : '#171A17',
        'line-width': activeLayer === 'rj-municipios' ? 0.9 : 1.1,
        'line-opacity': 0.55,
      },
    });

    // Optional Opt-in Demo Polygons (clearly distinct Amber/Sol border)
    if (showDemoPolygons && demoGeoQuery.data) {
      if (map.getSource('demo-src')) {
        (map.getSource('demo-src') as maplibregl.GeoJSONSource).setData(
          demoGeoQuery.data as unknown as GeoJSON.FeatureCollection
        );
      } else {
        map.addSource('demo-src', {
          type: 'geojson',
          data: demoGeoQuery.data as unknown as GeoJSON.FeatureCollection,
        });
      }
      map.addLayer({
        id: 'demo-imoveis-fill',
        type: 'fill',
        source: 'demo-src',
        paint: {
          'fill-color': '#FFB43B',
          'fill-opacity': 0.55,
        },
      });
      map.addLayer({
        id: 'demo-imoveis-line',
        type: 'line',
        source: 'demo-src',
        paint: {
          'line-color': '#8A4B08',
          'line-width': 1.8,
        },
      });
    }

    // Manually imported SICAR GeoJSON features
    if (sicarImportedQuery.data && sicarImportedQuery.data.features.length > 0) {
      if (map.getSource('sicar-import-src')) {
        (map.getSource('sicar-import-src') as maplibregl.GeoJSONSource).setData(
          sicarImportedQuery.data as unknown as GeoJSON.FeatureCollection
        );
      } else {
        map.addSource('sicar-import-src', {
          type: 'geojson',
          data: sicarImportedQuery.data as unknown as GeoJSON.FeatureCollection,
        });
      }
      map.addLayer({
        id: 'sicar-import-fill',
        type: 'fill',
        source: 'sicar-import-src',
        paint: {'fill-color': '#C5F64A', 'fill-opacity': 0.6},
      });
      map.addLayer({
        id: 'sicar-import-line',
        type: 'line',
        source: 'sicar-import-src',
        paint: {'line-color': '#004D32', 'line-width': 2},
      });
    }
  }, [
    mapReady,
    activeLayer,
    metric,
    fillOpacity,
    showDemoPolygons,
    rjGeoQuery.data,
    brGeoQuery.data,
    demoGeoQuery.data,
    sicarImportedQuery.data,
    prefs.theme,
  ]);

  // Draw measurement vertices & lines on map
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const features: GeoJSON.Feature[] = measurePoints.map((pt, i) => ({
      type: 'Feature',
      properties: {idx: i + 1},
      geometry: {type: 'Point', coordinates: pt},
    }));
    if (measurePoints.length >= 2) {
      features.push({
        type: 'Feature',
        properties: {},
        geometry:
          measureMode === 'area' && measurePoints.length >= 3
            ? {type: 'Polygon', coordinates: [[...measurePoints, measurePoints[0]]]}
            : {type: 'LineString', coordinates: measurePoints},
      });
    }

    const fc: GeoJSON.FeatureCollection = {type: 'FeatureCollection', features};
    if (map.getSource('measure-src')) {
      (map.getSource('measure-src') as maplibregl.GeoJSONSource).setData(fc);
    } else {
      map.addSource('measure-src', {type: 'geojson', data: fc});
      map.addLayer({
        id: 'measure-fill',
        type: 'fill',
        source: 'measure-src',
        filter: ['==', '$type', 'Polygon'],
        paint: {'fill-color': '#C5F64A', 'fill-opacity': 0.35},
      });
      map.addLayer({
        id: 'measure-line',
        type: 'line',
        source: 'measure-src',
        paint: {'line-color': '#171A17', 'line-width': 2.5, 'line-dasharray': [2, 2]},
      });
      map.addLayer({
        id: 'measure-pts',
        type: 'circle',
        source: 'measure-src',
        filter: ['==', '$type', 'Point'],
        paint: {
          'circle-radius': 5,
          'circle-color': '#C5F64A',
          'circle-stroke-color': '#004D32',
          'circle-stroke-width': 2,
        },
      });
    }
  }, [measurePoints, measureMode, mapReady]);

  // Handle deep-link ?territory=...
  useEffect(() => {
    const tParam = searchParams.get('territory');
    if (!tParam || !mapReady || !territoriesQuery.data || !mapRef.current) return;
    const found = territoriesQuery.data.items.find((t) => t.id === tParam || t.codigoIbge === tParam);
    if (!found) return;

    if (found.nivel === 'uf' && found.codigoIbge !== '33') {
      setActiveLayer('br-ufs');
    } else if (found.nivel === 'municipio') {
      setActiveLayer('rj-municipios');
    }

    if (found.bbox) {
      mapRef.current.fitBounds(
        [
          [found.bbox[0], found.bbox[1]],
          [found.bbox[2], found.bbox[3]],
        ],
        {padding: 64, duration: prefs.reduceMotion ? 0 : 900}
      );
      setSelectedFeature(found as unknown as Record<string, unknown>);
    }
  }, [searchParams, mapReady, territoriesQuery.data, prefs.reduceMotion]);

  const flyToPreset = (layer: 'rj-municipios' | 'br-ufs', center: [number, number], zoom: number) => {
    setActiveLayer(layer);
    mapRef.current?.flyTo({
      center,
      zoom,
      duration: prefs.reduceMotion ? 0 : 950,
    });
  };

  const handleShareExtent = () => {
    const map = mapRef.current;
    if (!map) return;
    const c = map.getCenter();
    const z = map.getZoom();
    const next = new URLSearchParams(searchParams);
    next.set('lat', c.lat.toFixed(4));
    next.set('lng', c.lng.toFixed(4));
    next.set('z', z.toFixed(2));
    setSearchParams(next, {replace: true});
    const fullUrl = `${window.location.origin}/atlas?${next.toString()}`;
    void navigator.clipboard?.writeText(fullUrl);
    setShareCopied(true);
    setTimeout(() => setShareCopied(false), 2200);
  };

  const handleExportVisibleBbox = async () => {
    const map = mapRef.current;
    if (!map) return;
    const b = map.getBounds();
    const bboxStr = `${b.getWest().toFixed(4)},${b.getSouth().toFixed(4)},${b.getEast().toFixed(4)},${b.getNorth().toFixed(4)}`;
    const targetLayer = showDemoPolygons ? 'demo-imoveis-rj' : activeLayer;
    const data = await api.getFeatures(targetLayer, bboxStr);
    const blob = new Blob([JSON.stringify(data, null, 2)], {type: 'application/geo+json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `terra-car-atlas-recorte-${targetLayer}.geojson`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const selectedId = String(selectedFeature?.id || selectedFeature?.codigoIbge || selectedFeature?.codigoDemo || '');

  return (
    <div className="relative w-full h-[calc(100vh-3.5rem-3.5rem)] lg:h-[calc(100vh-3.5rem)] overflow-hidden bg-[var(--bg)]">
      {/* Full-bleed MapLibre GL JS Canvas */}
      <div ref={mapContainerRef} className="w-full h-full" aria-label="Mapa interativo do Atlas Terra CAR" />

      {/* Mobile & Desktop Toggle for Layer Drawer */}
      <button
        type="button"
        onClick={() => setPanelOpen((v) => !v)}
        className="absolute top-3 left-3 z-20 inline-flex items-center gap-2 bg-[var(--surface)] border border-[var(--border-strong)] px-3.5 py-2 text-xs font-semibold min-h-[40px]"
      >
        <SlidersHorizontal className="w-4 h-4" />
        <span>{panelOpen ? 'Ocultar painel' : 'Camadas e ferramentas'}</span>
      </button>

      {/* Left Control & Layer Panel */}
      {(
        <aside
          aria-label="Controles do Atlas"
          hidden={!panelOpen}
          className="absolute top-14 left-3 z-20 w-[calc(100vw-1.5rem)] max-w-xs max-h-[calc(100%-5.5rem)] overflow-y-auto bg-[var(--surface)] border border-[var(--border-strong)] p-4 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-2.5">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#004D32] dark:text-[#C5F64A]" />
              <h1 className="font-display font-bold text-sm">Atlas Territorial</h1>
            </div>
            <button
              type="button"
              onClick={() => setPanelOpen(false)}
              aria-label="Fechar painel"
              className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <CarAtlasPanel map={mapReady ? mapRef.current : null} stopMeasurement={() => setMeasureMode('off')} />

          {/* Quick Spatial Navigation */}
          <div>
            <p className="font-mono text-[11px] text-[var(--text-muted)]">Escala e enquadramento</p>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => flyToPreset('rj-municipios', [-42.85, -22.25], 7.3)}
                className={`px-2.5 py-2 text-xs font-semibold border text-left ${
                  activeLayer === 'rj-municipios'
                    ? 'bg-[#004D32] text-[#C5F64A] border-[#004D32]'
                    : 'border-[var(--border)] hover:border-[var(--border-strong)]'
                }`}
              >
                Piloto RJ (92 mun.)
              </button>
              <button
                type="button"
                onClick={() => flyToPreset('br-ufs', [-52.0, -14.5], 3.5)}
                className={`px-2.5 py-2 text-xs font-semibold border text-left ${
                  activeLayer === 'br-ufs'
                    ? 'bg-[#004D32] text-[#C5F64A] border-[#004D32]'
                    : 'border-[var(--border)] hover:border-[var(--border-strong)]'
                }`}
              >
                Brasil (27 UFs)
              </button>
              <button
                type="button"
                onClick={() => flyToPreset('rj-municipios', [-43.17, -22.51], 10.2)}
                className="px-2.5 py-1.5 text-[11px] border border-[var(--border)] hover:border-[var(--border-strong)] text-left"
              >
                Petrópolis · RJ
              </button>
              <button
                type="button"
                onClick={() => flyToPreset('rj-municipios', [-41.32, -21.75], 9.4)}
                className="px-2.5 py-1.5 text-[11px] border border-[var(--border)] hover:border-[var(--border-strong)] text-left"
              >
                Campos · RJ
              </button>
            </div>
          </div>

          {/* Choropleth Variable */}
          <div>
            <label htmlFor="atlas-metric" className="block font-mono text-[11px] text-[var(--text-muted)]">
              Variável coroplética (IBGE Oficial)
            </label>
            <select
              id="atlas-metric"
              value={metric}
              onChange={(e) => setMetric(e.target.value as ChoroplethMetric)}
              className="mt-1.5 w-full border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-xs font-medium"
            >
              {Object.entries(METRIC_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </select>

            {/* Dynamic Color Legend */}
            <div className="mt-2.5">
              <div className="grid grid-cols-5 h-2.5 border border-[var(--border)]">
                {METRIC_LABELS[metric].stops.map(([val, color]) => (
                  <div key={val} style={{backgroundColor: color}} title={`${val} ${METRIC_LABELS[metric].unit}`} />
                ))}
              </div>
              <div className="mt-1 flex justify-between font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
                <span>{formatNumberPtBr(METRIC_LABELS[metric].stops[0][0])}</span>
                <span>
                  {formatNumberPtBr(METRIC_LABELS[metric].stops[4][0])} {METRIC_LABELS[metric].unit}
                </span>
              </div>
            </div>
          </div>

          {/* Opacity Slider */}
          <div>
            <div className="flex justify-between font-mono text-[11px] text-[var(--text-muted)]">
              <label htmlFor="atlas-opacity">Opacidade da camada</label>
              <span className="tabular-nums">{Math.round(fillOpacity * 100)}%</span>
            </div>
            <input
              id="atlas-opacity"
              type="range"
              min={0.15}
              max={0.95}
              step={0.05}
              value={fillOpacity}
              onChange={(e) => setFillOpacity(Number(e.target.value))}
              className="mt-1 w-full accent-[#004D32]"
            />
          </div>

          {/* Explicit Opt-in Synthetic Demo Layer */}
          <div className="border-t border-[var(--border)] pt-3">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={showDemoPolygons}
                onChange={(e) => {
                  setShowDemoPolygons(e.target.checked);
                  if (e.target.checked) {
                    flyToPreset('rj-municipios', [-43.15, -22.45], 9.2);
                  }
                }}
                className="mt-0.5 accent-[#8A4B08]"
              />
              <span className="text-xs">
                <strong className="block font-semibold text-[#8A4B08] dark:text-[#FFB43B]">
                  Polígonos Demonstrativos (Sintético)
                </strong>
                <span className="text-[11px] text-[var(--text-muted)]">
                  64 polígonos fictícios em 5 municípios do RJ para teste de inspeção de RL/APP (NÃO OFICIAL).
                </span>
              </span>
            </label>
          </div>

          {/* Geodesic Measurement Tool */}
          <div className="border-t border-[var(--border)] pt-3">
            <p className="font-mono text-[11px] text-[var(--text-muted)]">Medição geodésica (WGS84 / Turf.js)</p>
            <div className="mt-2 flex gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setMeasurePoints([]);
                  setMeasureMode((m) => (m === 'distance' ? 'off' : 'distance'));
                }}
                className={`flex-1 inline-flex items-center justify-center gap-1 py-2 text-xs font-medium border ${
                  measureMode === 'distance'
                    ? 'bg-[#004D32] text-[#C5F64A] border-[#004D32]'
                    : 'border-[var(--border)]'
                }`}
              >
                <Ruler className="w-3.5 h-3.5" />
                <span>Distância</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMeasurePoints([]);
                  setMeasureMode((m) => (m === 'area' ? 'off' : 'area'));
                }}
                className={`flex-1 inline-flex items-center justify-center gap-1 py-2 text-xs font-medium border ${
                  measureMode === 'area'
                    ? 'bg-[#004D32] text-[#C5F64A] border-[#004D32]'
                    : 'border-[var(--border)]'
                }`}
              >
                <Compass className="w-3.5 h-3.5" />
                <span>Área (ha)</span>
              </button>
              {measurePoints.length > 0 && (
                <button
                  type="button"
                  onClick={() => setMeasurePoints([])}
                  aria-label="Limpar medição"
                  className="px-2.5 border border-[var(--border)] hover:border-[var(--border-strong)]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            {measureMode !== 'off' && (
              <p className="mt-2 text-[11px] text-[var(--text-secondary)]">
                Clique no mapa para marcar vértices ({measurePoints.length} pontos).
              </p>
            )}
            {measurementResult && (
              <div className="mt-2 bg-[var(--surface-subtle)] border border-[var(--border)] p-2.5 text-xs">
                <span className="block font-mono text-[10px] text-[var(--text-muted)]">
                  {measurementResult.label}
                </span>
                <span className="font-display font-bold text-base tabular-nums">
                  {measurementResult.value}
                </span>
              </div>
            )}
          </div>

          {/* Share & Export Current Extent */}
          <div className="border-t border-[var(--border)] pt-3 flex gap-2">
            <button
              type="button"
              onClick={handleShareExtent}
              className="flex-1 inline-flex items-center justify-center gap-1.5 border border-[var(--border)] hover:border-[var(--border-strong)] py-2 text-xs font-medium min-h-[38px]"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{shareCopied ? 'Link copiado' : 'Compartilhar'}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleExportVisibleBbox()}
              className="flex-1 inline-flex items-center justify-center gap-1.5 bg-[#171A17] dark:bg-[#C5F64A] text-[#F6F6F0] dark:text-[#171A17] py-2 text-xs font-semibold min-h-[38px]"
            >
              <Download className="w-3.5 h-3.5" />
              <span>GeoJSON BBox</span>
            </button>
          </div>
        </aside>
      )}

      {/* Selected Feature Inspector Drawer (Bottom-Right / Bottom on Mobile) */}
      {selectedFeature && (
        <section
          aria-label="Detalhes da feição selecionada"
          className="absolute bottom-3 left-3 right-3 sm:left-auto sm:right-3 sm:w-96 z-20 bg-[var(--surface)] border border-[var(--border-strong)] p-4 max-h-[55vh] overflow-y-auto"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <ProvenanceInline
                status={
                  selectedFeature.isSynthetic
                    ? 'Dado de demonstração'
                    : 'Dado oficial'
                }
                source={selectedFeature.isSynthetic ? 'Amostra Sintética Terra CAR' : 'IBGE Malhas v3 & SIDRA'}
                referenceDate={selectedFeature.isSynthetic ? 'NÃO OFICIAL' : '2017–2023'}
              />
              <h2 className="mt-1.5 font-display text-lg font-bold">
                {String(selectedFeature.nome || selectedFeature.codigoDemo || selectedFeature.codigoImovel || 'Feição')}
              </h2>
            </div>
            <div className="flex items-center gap-1">
              {!selectedFeature.isSynthetic && selectedId && (
                <button
                  type="button"
                  onClick={() =>
                    toggleFavorite({
                      id: selectedId,
                      codigoIbge: String(selectedFeature.codigoIbge || ''),
                      nome: String(selectedFeature.nome || ''),
                      nivel: activeLayer === 'rj-municipios' ? 'municipio' : 'uf',
                      ufSigla: String(selectedFeature.ufSigla || selectedFeature.sigla || ''),
                    })
                  }
                  aria-label="Salvar nos favoritos"
                  className="p-2 text-[var(--text-secondary)] hover:text-[#004D32]"
                >
                  <Star
                    className={`w-4 h-4 ${isFavorite(selectedId) ? 'fill-[#FFB43B] text-[#FFB43B]' : ''}`}
                  />
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedFeature(null)}
                aria-label="Fechar detalhes"
                className="p-2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {selectedFeature.isSynthetic ? (
            <dl className="mt-3 grid grid-cols-2 gap-2.5 text-xs border-t border-[var(--border)] pt-3 tabular-nums">
              <div>
                <dt className="text-[var(--text-muted)]">Município</dt>
                <dd className="font-semibold">{String(selectedFeature.municipio)}</dd>
              </div>
              <div>
                <dt className="text-[var(--text-muted)]">Tipo / Situação</dt>
                <dd className="font-semibold">
                  {String(selectedFeature.tipoImovel)} · {String(selectedFeature.situacaoCadastral)}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--text-muted)]">Área declarada (demo)</dt>
                <dd className="font-semibold">{formatHa(Number(selectedFeature.areaDeclaradaHa), 2)}</dd>
              </div>
              <div>
                <dt className="text-[var(--text-muted)]">Área geodésica WGS84</dt>
                <dd className="font-semibold">{formatHa(Number(selectedFeature.areaGeodesicaHa), 2)}</dd>
              </div>
              <div>
                <dt className="text-[var(--text-muted)]">Reserva Legal (demo)</dt>
                <dd className="font-semibold">{formatHa(Number(selectedFeature.reservaLegalDeclaradaHa), 2)}</dd>
              </div>
              <div>
                <dt className="text-[var(--text-muted)]">APP declarada (demo)</dt>
                <dd className="font-semibold">{formatHa(Number(selectedFeature.appDeclaradaHa), 2)}</dd>
              </div>
            </dl>
          ) : (
            <dl className="mt-3 grid grid-cols-2 gap-2.5 text-xs border-t border-[var(--border)] pt-3 tabular-nums">
              <div>
                <dt className="text-[var(--text-muted)]">Código IBGE</dt>
                <dd className="font-mono font-semibold">{String(selectedFeature.codigoIbge || '—')}</dd>
              </div>
              <div>
                <dt className="text-[var(--text-muted)]">Bioma predominante</dt>
                <dd className="font-semibold">{String(selectedFeature.biomaPredominante || '—')}</dd>
              </div>
              <div>
                <dt className="text-[var(--text-muted)]">Área territorial oficial</dt>
                <dd className="font-semibold">
                  {formatHa(Number(selectedFeature.areaTerritorialKm2 || 0) * 100, 0)}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--text-muted)]">Área geodésica (Turf.js)</dt>
                <dd className="font-semibold">{formatHa(Number(selectedFeature.areaGeodesicaHa), 0)}</dd>
              </div>
              <div>
                <dt className="text-[var(--text-muted)]">Estabelecimentos Agro (2017)</dt>
                <dd className="font-semibold">
                  {formatNumberPtBr(Number(selectedFeature.estabelecimentosAgro2017))}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--text-muted)]">Ocupação agropecuária</dt>
                <dd className="font-semibold">
                  {formatPercent(Number(selectedFeature.taxaOcupacaoAgroPct), 1)}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--text-muted)]">Área colhida (PAM 2023)</dt>
                <dd className="font-semibold">{formatHa(Number(selectedFeature.areaColhidaHa2023), 0)}</dd>
              </div>
              <div>
                <dt className="text-[var(--text-muted)]">População (Censo 2022)</dt>
                <dd className="font-semibold">{formatNumberPtBr(Number(selectedFeature.populacao2022))}</dd>
              </div>
            </dl>
          )}

          {!selectedFeature.isSynthetic && selectedId && (
            <div className="mt-4 pt-3 border-t border-[var(--border)] flex gap-2">
              <Link
                to={`/evolucao?territory=${encodeURIComponent(selectedId)}`}
                className="flex-1 text-center border border-[var(--border-strong)] py-2 text-xs font-semibold hover:bg-[var(--surface-subtle)]"
              >
                Ver série histórica
              </Link>
              <Link
                to={`/consulta?municipio=${encodeURIComponent(String(selectedFeature.nome || ''))}`}
                className="flex-1 text-center bg-[#004D32] text-[#C5F64A] py-2 text-xs font-semibold"
              >
                Filtrar na Consulta
              </Link>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
