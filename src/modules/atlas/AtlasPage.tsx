import {layers as environmentalLayers,type Key} from './environment';
import type {MunicipalView} from './MunicipalAtlas';
import {NationalAtlas} from './NationalAtlas';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {CarAtlasPanel} from './CarAtlasPanel';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import {
  Compass,
  Download,
  Layers,
  MapPin,
  Ruler,
  Search,
  Share2,
  Star,
  Table,
  Upload,
} from 'lucide-react';
import { ClassificationText, ProvenanceDisclosure } from '../../components/ProvenanceDisclosure';
import { terraCarApi } from '../../services/terraCarApi';
import { useAppState } from '../../state/AppStateContext';
import type { LayerDefinition, TerritoryRecord } from '../../types/terracar';

function haversineKm(a: [number, number], b: [number, number]): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b[1] - a[1]);
  const dLon = toRad(b[0] - a[0]);
  const lat1 = toRad(a[1]);
  const lat2 = toRad(b[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export const AtlasPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { setSelectedTerritory, favorites, toggleFavorite } = useAppState();

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const [carClient] = useState(() => new QueryClient({defaultOptions: {queries: {retry: false}}}));
  const mapRef = useRef<maplibregl.Map | null>(null);

  const [layers, setLayers] = useState<LayerDefinition[]>([]);
  const [territories, setTerritories] = useState<TerritoryRecord[]>([]);
  const [layerVisibility, setLayerVisibility] = useState<Record<string, boolean>>({
    rj_municipios: true,
    uf_limites: true,
    car_demo_parcelas: true,
    imported_user_geojson: true,
  });
  const [layerOpacity, setLayerOpacity] = useState<Record<string, number>>({
    rj_municipios: 0.72,
    uf_limites: 0.3,
    car_demo_parcelas: 0.82,
    imported_user_geojson: 0.85,
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFeature, setSelectedFeature] = useState<Record<string, unknown> | null>(null);
  const [viewMode, setViewMode] = useState<'mapa' | 'tabela'>('mapa');
  const [isTilted, setIsTilted] = useState(false);
  const [measureMode, setMeasureMode] = useState(false);
  const [measurePoints, setMeasurePoints] = useState<Array<[number, number]>>([]);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [legend,setLegend]=useState<Key[]>([]);
  const [municipal,setMunicipal]=useState<MunicipalView|null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);

  const measureModeRef = useRef(measureMode);
  measureModeRef.current = measureMode;

  // Fetch metadata & territories
  useEffect(() => {
    let active = true;
    Promise.all([terraCarApi.getLayers(), terraCarApi.getTerritories()])
      .then(([layerRes, terrRes]) => {
        if (!active) return;
        setLayers(layerRes.layers);
        setTerritories(terrRes.territories);
      })
      .catch((err) => {
        if (active) setMapError(err instanceof Error ? err.message : 'Falha ao carregar camadas.');
      });
    return () => {
      active = false;
    };
  }, []);

  // Initialize MapLibre GL JS with OpenFreeMap open vector style + Terra CAR official IBGE layers
  useEffect(() => {
    if (viewMode !== 'mapa' || !mapContainerRef.current) return;

    let map: maplibregl.Map;
    try {
      maplibregl.setWorkerUrl(workerUrl);
      map = new maplibregl.Map({
        container: mapContainerRef.current,
        style: 'https://tiles.openfreemap.org/styles/positron',
        center: [-42.65, -22.35], // Rio de Janeiro Pilot Territory
        zoom: 7.2,
        pitch: 0,
        attributionControl: false,
      });
    } catch {
      setMapError('WebGL indisponível para o mapa interativo. Utilize a visualização tabular acessível.');
      return;
    }

    mapRef.current = map;
    // Keep the IBGE polygons usable when the external style is unavailable.
    let initialized = false;
    let usingLocalStyle = false;
    const localStyle = () => {
      if (initialized || usingLocalStyle || mapRef.current !== map) return;
      usingLocalStyle = true;
      map.setStyle({version:8,sources:{},layers:[
        {id:'fundo-local',type:'background',paint:{'background-color':'#e0edf0'}}
      ]},{diff:false});
      setStatusMessage('Mapa-base externo indisponível. Exibindo as camadas territoriais sobre fundo simples.');
    };
    const timer = window.setTimeout(localStyle, 9000);
    map.on('error', localStyle);
    map.addControl(new maplibregl.NavigationControl({ showCompass: true }), 'top-right');
    map.addControl(new maplibregl.ScaleControl({ maxWidth: 120, unit: 'metric' }), 'bottom-left');
    map.addControl(
      new maplibregl.AttributionControl({
        compact: true,
        customAttribution: 'IBGE Malhas v3 & PAM · OpenFreeMap / OSM · Terra CAR',
      }),
      'bottom-right',
    );

    map.on('load', async () => {
      initialized = true;
      window.clearTimeout(timer);
      try {
        const [ufFc, rjFc, demoFc] = await Promise.all([
          terraCarApi.getFeatures('uf_limites'),
          terraCarApi.getFeatures('rj_municipios'),
          terraCarApi.getFeatures('car_demo_parcelas'),
        ]);

        // 1. Official IBGE 27 UFs
        map.addSource('uf_limites', { type: 'geojson', data: ufFc as any });
        map.addLayer({
          id: 'uf_limites-fill',
          type: 'fill',
          source: 'uf_limites',
          paint: {
            'fill-color': '#789263',
            'fill-opacity': 0.16,
          },
        });
        map.addLayer({
          id: 'uf_limites-line',
          type: 'line',
          source: 'uf_limites',
          paint: {
            'line-color': '#344F3C',
            'line-width': 1.2,
          },
        });

        // 2. Official IBGE 92 Rio de Janeiro Pilot Municipalities (choropleth by harvestedAreaHa2023)
        map.addSource('rj_municipios', { type: 'geojson', data: rjFc as any });
        map.addLayer({
          id: 'rj_municipios-fill',
          type: 'fill',
          source: 'rj_municipios',
          paint: {
            'fill-color': [
              'case',
              ['==', ['get', 'harvestedAreaHa2023'], null],
              '#DFE9D4',
              [
                'interpolate',
                ['linear'],
                ['coalesce', ['get', 'harvestedAreaHa2023'], 0],
                0, '#DFE9D4',
                500, '#9EC788',
                3000, '#4E9A54',
                15000, '#004D32',
              ],
            ],
            'fill-opacity': 0.72,
          },
        });
        map.addLayer({
          id: 'rj_municipios-line',
          type: 'line',
          source: 'rj_municipios',
          paint: {
            'line-color': '#142D28',
            'line-width': 0.9,
          },
        });

        // 3. Demonstration CAR Schema Polygons (Explicitly marked Demonstration)
        map.addSource('car_demo_parcelas', { type: 'geojson', data: demoFc as any });
        map.addLayer({
          id: 'car_demo_parcelas-fill',
          type: 'fill',
          source: 'car_demo_parcelas',
          paint: {
            'fill-color': '#C5F64A',
            'fill-opacity': 0.55,
          },
        });
        map.addLayer({
          id: 'car_demo_parcelas-line',
          type: 'line',
          source: 'car_demo_parcelas',
          paint: {
            'line-color': '#142D28',
            'line-width': 1.8,
          },
        });

        // Measurement line source
        map.addSource('measure-line', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: [] },
        });
        map.addLayer({
          id: 'measure-line-layer',
          type: 'line',
          source: 'measure-line',
          paint: { 'line-color': '#FFB43B', 'line-width': 3, 'line-dasharray': [2, 1] },
        });

        // Interactive click inspection
        map.on('click', (e: maplibregl.MapMouseEvent) => {
          if (measureModeRef.current) {
            setMeasurePoints((prev) => [...prev, [Number(e.lngLat.lng.toFixed(5)), Number(e.lngLat.lat.toFixed(5))]]);
            return;
          }
          if (map.getLayer('municipios-nacionais') &&
              map.queryRenderedFeatures(e.point, {layers:['municipios-nacionais']}).length) return;
          const hits = map.queryRenderedFeatures(e.point, {
            layers: ['car_demo_parcelas-fill', 'rj_municipios-fill', 'uf_limites-fill'].filter((id) =>
              Boolean(map.getLayer(id)),
            ),
          });
          if (hits.length > 0) {
            const props = hits[0].properties || {};
            setSelectedFeature({
              ...props,
              clickedLon: Number(e.lngLat.lng.toFixed(4)),
              clickedLat: Number(e.lngLat.lat.toFixed(4)),
            });
            if (props.ibgeCode && props.name) {
              setSelectedTerritory(String(props.ibgeCode), String(props.name));
              setSearchParams({ territory: String(props.ibgeCode) }, { replace: true });
            }
          }
        });

        ['car_demo_parcelas-fill', 'rj_municipios-fill', 'uf_limites-fill'].forEach((lid) => {
          map.on('mouseenter', lid, () => {
            map.getCanvas().style.cursor = measureModeRef.current ? 'crosshair' : 'pointer';
          });
          map.on('mouseleave', lid, () => {
            map.getCanvas().style.cursor = '';
          });
        });

        setMapReady(true);
      } catch (err) {
        setMapError(err instanceof Error ? err.message : 'Erro ao carregar feições no mapa.');
      }
    });

    return () => {
      window.clearTimeout(timer);
      map.off('error', localStyle);
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewMode]);

  // Sync layer visibility & opacity to MapLibre
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    (['rj_municipios', 'uf_limites', 'car_demo_parcelas', 'imported_user_geojson'] as const).forEach((lid) => {
      const vis = layerVisibility[lid] ? 'visible' : 'none';
      const op = layerOpacity[lid] ?? 0.7;
      if (map.getLayer(`${lid}-fill`)) {
        map.setLayoutProperty(`${lid}-fill`, 'visibility', vis);
        map.setPaintProperty(`${lid}-fill`, 'fill-opacity', op);
      }
      if (map.getLayer(`${lid}-line`)) {
        map.setLayoutProperty(`${lid}-line`, 'visibility', vis);
      }
    });
  }, [layerVisibility, layerOpacity, mapReady]);

  // Sync measurement line
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const src = map.getSource('measure-line') as maplibregl.GeoJSONSource | undefined;
    if (!src) return;
    if (measurePoints.length >= 2) {
      src.setData({
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            properties: {},
            geometry: { type: 'LineString', coordinates: measurePoints },
          },
        ],
      });
    } else {
      src.setData({ type: 'FeatureCollection', features: [] });
    }
  }, [measurePoints, mapReady]);

  // Fly to URL ?territory= on load
  useEffect(() => {
    if(municipal)return;
    const tid = searchParams.get('territory');
    if (!tid || !mapReady || territories.length === 0) return;
    const found = territories.find((t) => t.ibgeCode === tid || t.id === tid);
    if (found && mapRef.current) {
      mapRef.current.flyTo({
        center: found.centroid,
        zoom: found.level === 'municipio' ? 9.8 : found.ibgeCode === '33' ? 7.3 : 5.4,
        duration: 900,
      });
    }
  }, [searchParams, mapReady, territories, municipal]);

  const filteredTerritories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return territories.filter((t) => t.isPilot).slice(0, 12);
    return territories
      .filter(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          t.ibgeCode.startsWith(q) ||
          (t.uf && t.uf.toLowerCase() === q) ||
          (t.mesoregion && t.mesoregion.toLowerCase().includes(q)),
      )
      .slice(0, 16);
  }, [territories, searchQuery]);

  const totalMeasuredKm = useMemo(() => {
    let sum = 0;
    for (let i = 1; i < measurePoints.length; i++) {
      sum += haversineKm(measurePoints[i - 1], measurePoints[i]);
    }
    return sum;
  }, [measurePoints]);

  const flyToTerritory = (t: TerritoryRecord) => {
    setSelectedTerritory(t.ibgeCode, t.name);
    setSearchParams({ territory: t.ibgeCode });
    setSelectedFeature({
      ibgeCode: t.ibgeCode,
      name: t.name,
      uf: t.uf,
      region: t.region,
      mesoregion: t.mesoregion,
      biomePrimary: t.biomePrimary,
      areaKm2: t.areaKm2,
      areaHa: t.areaHa,
      harvestedAreaHa2023: t.harvestedAreaHa2023,
      classification: t.classification,
    });
    if (mapRef.current) {
      mapRef.current.flyTo({
        center: t.centroid,
        zoom: t.level === 'municipio' ? 10 : 6.4,
        duration: 900,
      });
    }
  };

  const handleImportGeoJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setStatusMessage('Arquivo excede o limite de 2 MB no Modo A.');
      return;
    }
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await terraCarApi.importGeoJson(parsed);
      setStatusMessage(
        `Camada importada com ${res.acceptedCount} feições (${res.geodesicAreaTotalHa.toLocaleString('pt-BR')} ha geodésicos). ${res.privacyNote}`,
      );
      const fc = res.preview;
      const map = mapRef.current;
      if (map && mapReady) {
        if (map.getSource('imported_user_geojson')) {
          (map.getSource('imported_user_geojson') as maplibregl.GeoJSONSource).setData(fc as any);
        } else {
          map.addSource('imported_user_geojson', { type: 'geojson', data: fc as any });
          map.addLayer({
            id: 'imported_user_geojson-fill',
            type: 'fill',
            source: 'imported_user_geojson',
            paint: { 'fill-color': '#FFB43B', 'fill-opacity': 0.5 },
          });
          map.addLayer({
            id: 'imported_user_geojson-line',
            type: 'line',
            source: 'imported_user_geojson',
            paint: { 'line-color': '#142D28', 'line-width': 2 },
          });
        }
      }
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Erro ao validar arquivo GeoJSON.');
    } finally {
      e.target.value = '';
    }
  };

  const handleExportCurrentGeoJson = async () => {
    if(municipal){
      const a=document.createElement('a');
      a.href=URL.createObjectURL(new Blob([JSON.stringify({type:'FeatureCollection',features:municipal.features})],{type:'application/geo+json'}));
      a.download='municipios-'+municipal.uf+'.geojson';
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),1000);
      return;
    }
    try {
      const exp = await terraCarApi.downloadExport('geojson', {
        dataset: 'municipios_rj',
        operator: 'AND',
        page: 1,
        pageSize: 100,
      });
      setStatusMessage(`Exportação GeoJSON pronta (${exp.recordCount} feições, ${(exp.byteLength / 1024).toFixed(1)} KB).`);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Falha na exportação.');
    }
  };

  const handleCopyShareLink = async () => {
    try {
      const url=new URL(window.location.href);
      if(municipal){
        url.search=new URLSearchParams({uf:municipal.uf,municipios:'1',indicador:municipal.metric,municipio:municipal.code}).toString();
      }else{
        for(const k of ['municipios','indicador','municipio'])url.searchParams.delete(k);
      }
      await navigator.clipboard.writeText(url.href);
      setStatusMessage('Link compartilhável da visão cartográfica copiado.');
    } catch {
      setStatusMessage('Não foi possível copiar automaticamente; copie o endereço na barra do navegador.');
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
      {/* Module Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-[#171A17]/12">
        <div>
          <div className="text-xs font-mono-data text-[#004D32]">
            Módulo 01 · Exploração Geoespacial · EPSG:4326 / Web Mercator
          </div>
          <h1 className="headline-section text-[#142D28] mt-1">Atlas Territorial</h1>
          <p className="text-sm text-[#434E46] mt-1 max-w-2xl">
            Explore os municípios das 27 UFs com malhas e indicadores do IBGE. Compare registros do CAR nas UFs com CSV disponível.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex border border-[#171A17]/20 bg-[#FFFFFF]">
            <button
              type="button"
              onClick={() => setViewMode('mapa')}
              className={`px-3 py-1.5 text-xs font-medium cursor-pointer ${
                viewMode === 'mapa' ? 'bg-[#142D28] text-[#E8EAE2]' : 'text-[#434E46] hover:bg-[#DFE9D4]/50'
              }`}
            >
              Mapa interativo
            </button>
            <button
              type="button"
              onClick={() => setViewMode('tabela')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium cursor-pointer ${
                viewMode === 'tabela' ? 'bg-[#142D28] text-[#E8EAE2]' : 'text-[#434E46] hover:bg-[#DFE9D4]/50'
              }`}
            >
              <Table className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Alternativa tabular</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportCurrentGeoJson}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#142D28] text-[#E8EAE2] hover:bg-[#004D32] transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Exportar GeoJSON</span>
          </button>

          <button
            type="button"
            onClick={handleCopyShareLink}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#171A17]/20 bg-[#FFFFFF] hover:bg-[#DFE9D4]/50 cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Compartilhar vista</span>
          </button>
        </div>
      </div>

      {statusMessage && (
        <div role="status" className="mt-4 p-3 bg-[#DFE9D4]/70 border border-[#004D32]/25 text-xs text-[#142D28] flex items-center justify-between gap-4">
          <span>{statusMessage}</span>
          <button type="button" onClick={() => setStatusMessage(null)} className="font-semibold underline cursor-pointer">
            Fechar
          </button>
        </div>
      )}

      {/* Main Split Workspace: Controls Rail + Map Viewport */}
      <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Analytical Control Rail */}
        <aside className="lg:col-span-4 space-y-6 bg-[#FFFFFF] border border-[#171A17]/12 p-5">
          <NationalAtlas onLegend={setLegend} onView={setMunicipal} measuring={measureMode} map={mapReady ? mapRef.current : null} />
          <div>
            <label htmlFor="atlas-search" className="block text-xs font-semibold text-[#171A17]">
              Buscar território (UF, município RJ ou código IBGE)
            </label>
            <div className="mt-1.5 relative">
              <Search className="w-4 h-4 text-[#5C6860] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                id="atlas-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Ex.: Campos dos Goytacazes, 3301009, MG..."
                className="w-full pl-9 pr-3 py-2 text-sm bg-[#F6F6F0] border border-[#171A17]/20 text-[#171A17]"
              />
            </div>

            {/* Quick Scale Presets */}
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => mapRef.current?.flyTo({ center: [-51.9, -14.2], zoom: 3.6, duration: 850 })}
                className="px-2.5 py-1 text-xs font-medium bg-[#F6F6F0] border border-[#171A17]/15 hover:bg-[#DFE9D4] cursor-pointer"
              >
                Brasil (27 UFs)
              </button>
              <button
                type="button"
                onClick={() => mapRef.current?.flyTo({ center: [-42.65, -22.35], zoom: 7.2, duration: 850 })}
                className="px-2.5 py-1 text-xs font-medium bg-[#DFE9D4] border border-[#004D32]/30 text-[#004D32] hover:bg-[#C5F64A]/40 cursor-pointer"
              >
                Piloto RJ (92 mun.)
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = !isTilted;
                  setIsTilted(next);
                  mapRef.current?.easeTo({ pitch: next ? 48 : 0, bearing: next ? -18 : 0, duration: 700 });
                }}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium border cursor-pointer ${
                  isTilted ? 'bg-[#142D28] text-[#C5F64A] border-[#142D28]' : 'bg-[#F6F6F0] border-[#171A17]/15'
                }`}
              >
                <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isTilted ? 'Vista 2D plana' : 'Perspectiva inclinada'}</span>
              </button>
            </div>

            <ul className="mt-3 max-h-44 overflow-y-auto divide-y divide-[#171A17]/8 border-y border-[#171A17]/10">
              {filteredTerritories.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-2 py-2 px-1 hover:bg-[#F6F6F0]">
                  <button
                    type="button"
                    onClick={() => flyToTerritory(t)}
                    className="text-left flex-1 cursor-pointer"
                  >
                    <div className="text-xs font-semibold text-[#171A17]">
                      {t.name} {t.uf ? `(${t.uf})` : ''}
                    </div>
                    <div className="text-[11px] font-mono-data text-[#5C6860]">
                      IBGE {t.ibgeCode} · {t.areaHa.toLocaleString('pt-BR', { maximumFractionDigits: 0 })} ha
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleFavorite(t.ibgeCode)}
                    aria-label={favorites.includes(t.ibgeCode) ? `Remover ${t.name} dos favoritos` : `Favoritar ${t.name}`}
                    className="p-1.5 text-[#5C6860] hover:text-[#004D32] cursor-pointer"
                  >
                    <Star
                      className={`w-3.5 h-3.5 ${favorites.includes(t.ibgeCode) ? 'fill-[#FFB43B] text-[#FFB43B]' : ''}`}
                    />
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Layer Management & Opacity Controls */}
          <div className="pt-4 border-t border-[#171A17]/12">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold text-[#171A17] inline-flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-[#004D32]" aria-hidden="true" />
                <span>Camadas e opacidade</span>
              </h2>
              <span className="text-[11px] text-[#5C6860]">{layers.length} camadas</span>
            </div>

            <div className="mt-3 space-y-4">
              {layers.map((layer) => {
                const visible = layerVisibility[layer.id] ?? layer.defaultVisible;
                const opacity = layerOpacity[layer.id] ?? layer.defaultOpacity;
                return (
                  <div key={layer.id} className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <label className="flex items-start gap-2 text-xs text-[#171A17] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={visible}
                          onChange={(e) =>
                            setLayerVisibility((prev) => ({ ...prev, [layer.id]: e.target.checked }))
                          }
                          className="mt-0.5 accent-[#004D32]"
                        />
                        <span>
                          <span className="font-semibold block">{layer.name}</span>
                          <span className="text-[11px] text-[#5C6860]">
                            <ClassificationText classification={layer.classification} /> · {layer.featureCount} feições
                          </span>
                        </span>
                      </label>
                      <span
                        className="w-3.5 h-3.5 mt-0.5 shrink-0 border border-[#171A17]/20"
                        style={{ backgroundColor: layer.color }}
                        aria-hidden="true"
                      />
                    </div>
                    {visible && (
                      <div className="pl-5 flex items-center gap-2">
                        <span className="text-[11px] text-[#5C6860]">Opacidade</span>
                        <input
                          type="range"
                          min={0.1}
                          max={1}
                          step={0.05}
                          value={opacity}
                          aria-label={`Opacidade de ${layer.name}`}
                          onChange={(e) =>
                            setLayerOpacity((prev) => ({ ...prev, [layer.id]: Number(e.target.value) }))
                          }
                          className="flex-1 accent-[#004D32]"
                        />
                        <span className="text-[11px] font-mono-data tabular-nums w-8 text-right">
                          {Math.round(opacity * 100)}%
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Spatial Measurement & Lawful Manual SICAR GeoJSON Import */}
          <div className="pt-4 border-t border-[#171A17]/12 space-y-3">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setMeasureMode((v) => !v);
                  if (measureMode) setMeasurePoints([]);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border cursor-pointer ${
                  measureMode
                    ? 'bg-[#FFB43B] text-[#142D28] border-[#142D28]'
                    : 'bg-[#F6F6F0] text-[#171A17] border-[#171A17]/20 hover:bg-[#DFE9D4]'
                }`}
              >
                <Ruler className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{measureMode ? 'Encerrar medição' : 'Medir distância geodésica'}</span>
              </button>

              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#F6F6F0] border border-[#171A17]/20 hover:bg-[#DFE9D4] cursor-pointer">
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Importar GeoJSON SICAR</span>
                <input
                  type="file"
                  accept=".geojson,.json,application/geo+json"
                  onChange={handleImportGeoJson}
                  className="sr-only"
                />
              </label>
            </div>

            {measureMode && (
              <div className="p-3 bg-[#F6F6F0] border border-[#171A17]/15 text-xs">
                <div className="font-semibold text-[#142D28]">
                  Distância geodésica (Haversine WGS 84):{' '}
                  <span className="font-mono-data tabular-nums">{totalMeasuredKm.toFixed(2)} km</span>
                </div>
                <p className="text-[#5C6860] mt-1">
                  Clique em dois ou mais pontos no mapa ({measurePoints.length} vértices marcados).
                </p>
                {measurePoints.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setMeasurePoints([])}
                    className="mt-1.5 text-[#004D32] font-medium underline cursor-pointer"
                  >
                    Limpar pontos
                  </button>
                )}
              </div>
            )}
          </div>
          <QueryClientProvider client={carClient}>
            <CarAtlasPanel map={mapReady ? mapRef.current : null} stopMeasurement={() => {
              setMeasureMode(false);
              setMeasurePoints([]);
            }} />
          </QueryClientProvider>
        </aside>

        {/* Right Map or Accessible Tabular View */}
        <div className="lg:col-span-8 space-y-4 lg:sticky lg:top-16">
          {viewMode === 'mapa' ? (
            <div className="relative bg-[#DFE9D4]/40 border border-[#171A17]/15 h-[560px] sm:h-[620px]">
              {mapError ? (
                <div className="h-full flex flex-col items-center justify-center p-8 text-center">
                  <p className="text-sm text-[#171A17] font-medium">{mapError}</p>
                  <button
                    type="button"
                    onClick={() => setViewMode('tabela')}
                    className="mt-4 px-4 py-2 text-xs font-semibold bg-[#142D28] text-[#E8EAE2] cursor-pointer"
                  >
                    Abrir alternativa tabular acessível
                  </button>
                </div>
              ) : (
                <div ref={mapContainerRef} className="w-full h-full" aria-label="Mapa interativo Terra CAR" />
              )}

              {/* Dynamic Legend Strip (bottom-left above scale) */}
              <div className="absolute top-3 left-3 bg-[#F6F6F0]/95 border border-[#171A17]/15 px-3 py-2 text-[11px] text-[#171A17] max-w-xs">
                {legend.map(k=><div key={k} className="flex items-center gap-1">
                  <span className="w-3 h-3" style={{background:environmentalLayers[k].color}}/>
                  {environmentalLayers[k].name} · {environmentalLayers[k].agency}
                </div>)}
                {municipal ? <div className="font-semibold">{municipal.uf} · {municipal.title}<br/>Claro a escuro por quintil · cinza sem dado</div> : legend.length ? null : <>
                <div className="font-semibold">Legenda · Área agrícola colhida (IBGE PAM 2023)</div>
                <div className="mt-1.5 flex items-center gap-2">
                  <span className="inline-block w-3 h-3 bg-[#DFE9D4] border border-[#171A17]/20" />
                  <span>0 / N.D.</span>
                  <span className="inline-block w-3 h-3 bg-[#9EC788] border border-[#171A17]/20" />
                  <span>500 ha</span>
                  <span className="inline-block w-3 h-3 bg-[#004D32]" />
                  <span>15k+ ha</span>
                </div>
                <div className="mt-1 flex items-center gap-2 text-[#5C6860]">
                  <span className="inline-block w-3 h-3 bg-[#C5F64A] border border-[#142D28]" />
                  <span>Parcelas modelo CAR (Demonstração não oficial)</span>
                </div>
                </>}
              </div>
            </div>
          ) : municipal ? (
            <div className="max-h-[65vh] overflow-auto bg-white">
              <table className="w-full text-sm text-left">
                <thead className="sticky top-0 bg-stone-100"><tr><th>IBGE</th><th>Município · {municipal.uf}</th><th>{municipal.title}</th></tr></thead>
                <tbody>{municipal.features.map(({properties:p})=><tr key={p.code} className="border-b">
                  <td>{p.code}</td><td className="py-2">{p.name}</td><td>{p[municipal.metric]?.toLocaleString('pt-BR')??'Sem dado'}</td>
                </tr>)}</tbody>
              </table>
            </div>
          ) : (
            <div className="bg-[#FFFFFF] border border-[#171A17]/12 overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-[#F6F6F0] border-b border-[#171A17]/15 text-[#434E46]">
                    <th className="py-3 px-3 font-semibold">Código IBGE</th>
                    <th className="py-3 px-3 font-semibold">Território</th>
                    <th className="py-3 px-3 font-semibold">Mesorregião / Região</th>
                    <th className="py-3 px-3 font-semibold text-right">Área oficial (ha)</th>
                    <th className="py-3 px-3 font-semibold text-right">Área colhida 2023 (ha)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#171A17]/8">
                  {territories
                    .filter((t) => t.isPilot)
                    .map((t) => (
                      <tr key={t.id} className="hover:bg-[#F6F6F0]">
                        <td className="py-2.5 px-3 font-mono-data tabular-nums">{t.ibgeCode}</td>
                        <td className="py-2.5 px-3 font-medium text-[#171A17]">{t.name}</td>
                        <td className="py-2.5 px-3 text-[#5C6860]">{t.mesoregion || t.region}</td>
                        <td className="py-2.5 px-3 text-right font-mono-data tabular-nums">
                          {t.areaHa.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-data tabular-nums">
                          {t.harvestedAreaHa2023 !== null
                            ? t.harvestedAreaHa2023.toLocaleString('pt-BR')
                            : '—'}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Selected Feature Identification Panel */}
          <div className="bg-[#FFFFFF] border border-[#171A17]/12 p-5">
            {selectedFeature ? (
              <div>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-[#5C6860] flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-[#004D32]" aria-hidden="true" />
                      <ClassificationText
                        classification={
                          (selectedFeature.classification as 'official' | 'demonstration') || 'official'
                        }
                      />
                      {Boolean(selectedFeature.ibgeCode) && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-data">IBGE {String(selectedFeature.ibgeCode)}</span>
                        </>
                      )}
                    </div>
                    <h2 className="font-display text-xl font-semibold text-[#142D28] mt-1">
                      {String(selectedFeature.name || selectedFeature.carDemoCode || 'Feição selecionada')}
                    </h2>
                  </div>

                  <div className="flex gap-2">
                    <Link
                      to={`/consulta?search=${encodeURIComponent(String(selectedFeature.name || selectedFeature.municipalityName || ''))}`}
                      className="px-3 py-1.5 text-xs font-semibold bg-[#DFE9D4] text-[#004D32] hover:bg-[#C5F64A]/60 transition-colors"
                    >
                      Consultar tabela
                    </Link>
                    <Link
                      to="/indicadores"
                      className="px-3 py-1.5 text-xs font-medium border border-[#171A17]/20 hover:bg-[#F6F6F0]"
                    >
                      Ver indicadores
                    </Link>
                  </div>
                </div>

                {Boolean(selectedFeature.disclaimer) && (
                  <p className="mt-2.5 p-2.5 bg-[#FFB43B]/15 border border-[#FFB43B]/50 text-xs text-[#5C3A00]">
                    {String(selectedFeature.disclaimer)}
                  </p>
                )}

                <dl className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-4 pt-3 border-t border-[#171A17]/10 text-xs">
                  {selectedFeature.areaHa !== undefined && (
                    <div>
                      <dt className="text-[#5C6860]">Área oficial deduplicada</dt>
                      <dd className="font-mono-data tabular-nums text-sm font-semibold text-[#171A17] mt-0.5">
                        {Number(selectedFeature.areaHa).toLocaleString('pt-BR')} ha
                      </dd>
                    </div>
                  )}
                  {selectedFeature.declaredAreaHa !== undefined && (
                    <div>
                      <dt className="text-[#5C6860]">Área declarada (demo)</dt>
                      <dd className="font-mono-data tabular-nums text-sm font-semibold text-[#171A17] mt-0.5">
                        {Number(selectedFeature.declaredAreaHa).toLocaleString('pt-BR')} ha
                      </dd>
                    </div>
                  )}
                  {selectedFeature.harvestedAreaHa2023 !== undefined && (
                    <div>
                      <dt className="text-[#5C6860]">Área colhida PAM 2023</dt>
                      <dd className="font-mono-data tabular-nums text-sm font-semibold text-[#171A17] mt-0.5">
                        {selectedFeature.harvestedAreaHa2023 !== null
                          ? `${Number(selectedFeature.harvestedAreaHa2023).toLocaleString('pt-BR')} ha`
                          : 'Sem registro'}
                      </dd>
                    </div>
                  )}
                  {selectedFeature.reservaLegalDeclaredHa !== undefined && (
                    <div>
                      <dt className="text-[#5C6860]">Reserva Legal (demo)</dt>
                      <dd className="font-mono-data tabular-nums text-sm font-semibold text-[#004D32] mt-0.5">
                        {Number(selectedFeature.reservaLegalDeclaredHa).toLocaleString('pt-BR')} ha
                      </dd>
                    </div>
                  )}
                  {selectedFeature.appDeclaredHa !== undefined && (
                    <div>
                      <dt className="text-[#5C6860]">APP declarada (demo)</dt>
                      <dd className="font-mono-data tabular-nums text-sm font-semibold text-[#299FC8] mt-0.5">
                        {Number(selectedFeature.appDeclaredHa).toLocaleString('pt-BR')} ha
                      </dd>
                    </div>
                  )}
                  {Boolean(selectedFeature.mesoregion || selectedFeature.region) && (
                    <div>
                      <dt className="text-[#5C6860]">Região / Mesorregião</dt>
                      <dd className="text-sm font-medium text-[#171A17] mt-0.5">
                        {String(selectedFeature.mesoregion || selectedFeature.region)}
                      </dd>
                    </div>
                  )}
                </dl>
              </div>
            ) : (
              <p className="text-xs text-[#5C6860]">
                Clique em qualquer município do Rio de Janeiro, Unidade Federativa ou parcela de demonstração no mapa para inspecionar atributos geodésicos, área oficial e proveniência.
              </p>
            )}

            {layers[0] && <ProvenanceDisclosure provenance={layers[0].provenance} compact />}
          </div>
        </div>
      </div>
    </div>
  );
};


