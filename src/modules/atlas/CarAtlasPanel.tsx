import {useQuery} from '@tanstack/react-query';
import type {FeatureCollection} from 'geojson';
import type {GeoJSONSource, Map, MapMouseEvent} from 'maplibre-gl';
import {useEffect, useState} from 'react';

const root = '/api/v1/car';
const themes = {
  imoveis: ['Imóveis declarados', '#0f766e'],
  app: ['APPs declaradas', '#2563eb'],
  'reserva-legal': ['Reservas legais declaradas', '#15803d'],
  'vegetacao-nativa': ['Remanescentes declarados', '#854d0e'],
} as const;
type Theme = keyof typeof themes;
type Point = [number, number];
type Coverage = {uf: string; theme: Theme; count: number; source: string; bounds: [number, number, number, number] | null};
type Snapshot = {id: string; date: string; coverage: Coverage[]};
type Result = {items: {id: string; publicId: string | null; uf: string; municipality: string | null}[]; next: string | null};
type Comparison = {snapshot: string; date: string; uf: string; count: number};
const button = 'border border-stone-300 px-2 py-1.5 disabled:opacity-50';
const select = 'w-full border border-stone-300 bg-white p-1.5';

async function request(path: string, init?: RequestInit) {
  const response = await fetch(root + path, init);
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.error?.message || 'Não foi possível consultar a base do CAR.');
  }
  return response;
}

export function CarAtlasPanel({map, stopMeasurement}: {map: Map | null; stopMeasurement: () => void}) {
  const catalog = useQuery({
    queryKey: ['national-car'],
    queryFn: async () => {
      const status=await fetch('/api/v1/national/catalog');
      if(status.ok && !(await status.json()).postgisConfigured)return {snapshots: [] as Snapshot[]};
      return (await request('/catalog')).json() as Promise<{snapshots: Snapshot[]}>;
    },
    retry: false,
  });
  const [version, setVersion] = useState('');
  const current = catalog.data?.snapshots.find((item) => item.id === version) ?? catalog.data?.snapshots[0];
  const [enabled, setEnabled] = useState<Theme[]>(['imoveis']);
  const [contextual, setContextual] = useState(true);
  const [view, setView] = useState<ReturnType<Map['getBounds']> | null>(null);
  const [density, setDensity] = useState<'off' | 'heat' | 'groups'>('off');
  const [drawing, setDrawing] = useState(false);
  const [points, setPoints] = useState<Point[]>([]);
  const [target, setTarget] = useState<Theme>('imoveis');
  const [relation, setRelation] = useState('intersects');
  const [clip, setClip] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [uf, setUf] = useState('');
  const [otherUf, setOtherUf] = useState('');
  const available = [...new Set(current?.coverage.map((item) => item.theme))];
  const territoryOptions = [...new Set(catalog.data?.snapshots.flatMap((item) => item.coverage.filter((entry) => entry.theme === target).map((entry) => entry.uf)))].sort();

  const coveredHere = current?.coverage.filter(({bounds}) => !view || (
    bounds && view.getWest() <= bounds[2] && view.getEast() >= bounds[0] &&
    view.getSouth() <= bounds[3] && view.getNorth() >= bounds[1]
  )) ?? [];
  const activeThemes = available.filter((id) => enabled.includes(id) ||
    (contextual && id !== 'imoveis' && coveredHere.some((entry) => entry.theme === id))).join(',');

  useEffect(() => {
    if (!map) return;
    const update = () => setView(map.getBounds());
    update();
    map.on('moveend', update);
    return () => { map.off('moveend', update); };
  }, [map]);

  const comparison = useQuery({
    queryKey: ['car-comparison', target, uf, otherUf],
    enabled: Boolean(uf),
    queryFn: async () => {
      const params = new URLSearchParams({theme: target, uf});
      if (otherUf) params.set('otherUf', otherUf);
      const data = await (await request('/compare?' + params)).json();
      if (!Array.isArray(data?.items)) throw new Error('Resposta de comparação inválida. Tente novamente.');
      return data as {items: Comparison[]};
    },
  });

  useEffect(() => {
    if (!map || !current) return;
    const sourceIds: string[] = [];
    const layerIds: string[] = [];
    function install() {
      if (!map || !current) return;
      function source(layer: Theme | 'densidade', minzoom: number) {
        const id = 'car-' + layer;
        if (!map?.getSource(id)) {
          map?.addSource(id, {
            type: 'vector', minzoom, maxzoom: 16,
            tiles: [location.origin + root + '/tiles/' + current?.id + '/' + layer + '/{z}/{x}/{y}.mvt'],
            attribution: 'SICAR · dados declarados',
          });
          sourceIds.push(id);
        }
        return id;
      }
      for (const id of activeThemes.split(',').filter(Boolean) as Theme[]) {
        if (!current.coverage.some((item) => item.theme === id)) continue;
        const name = source(id, 8);
        const layer = name + '-fill';
        if (map.getLayer(layer)) continue;
        map.addLayer({id: layer, source: name, 'source-layer': 'car', type: 'fill', minzoom: 8, paint: {
          'fill-color': themes[id][1], 'fill-opacity': 0.42, 'fill-outline-color': themes[id][1],
        }});
        layerIds.push(layer);
      }
      if (density !== 'off' && current.coverage.some((entry) => entry.theme === 'imoveis')) {
        const name = source('densidade', 0);
        const layer = name + '-display';
        if (!map.getLayer(layer)) {
          if (density === 'heat') {
            map.addLayer({id: layer, source: name, 'source-layer': 'car', type: 'heatmap',
              paint: {'heatmap-weight': ['interpolate', ['linear'], ['get', 'count'], 1, 0.05, 100, 1], 'heatmap-radius': 24}});
          } else {
            map.addLayer({id: layer, source: name, 'source-layer': 'car', type: 'circle',
              paint: {'circle-color': '#115e59', 'circle-opacity': 0.75, 'circle-radius': ['interpolate', ['linear'], ['get', 'count'], 1, 4, 100, 16]}});
            if (map.getStyle().glyphs) {
              map.addLayer({id: layer + '-count', source: name, 'source-layer': 'car', type: 'symbol',
                layout: {'text-field': ['to-string', ['get', 'count']], 'text-size': 11}, paint: {'text-color': '#fff'}});
              layerIds.push(layer + '-count');
            }
          }
          layerIds.push(layer);
        }
      }
    }
    install();
    map.on('style.load', install);
    return () => {
      map.off('style.load', install);
      layerIds.forEach((id) => { if (map.getLayer(id)) map.removeLayer(id); });
      sourceIds.forEach((id) => { if (map.getSource(id)) map.removeSource(id); });
    };
  }, [map, current, activeThemes, density]);

  useEffect(() => {
    if (!map || density !== 'groups' || drawing) return;
    const click = (event: MapMouseEvent) => {
      const layer = 'car-densidade-display';
      if (!map.getLayer(layer)) return;
      const [group] = map.queryRenderedFeatures(event.point, {layers: [layer]});
      if (group) {
        setMessage(`${Number(group.properties.count).toLocaleString('pt-BR')} cadastros na célula selecionada.`);
        map.easeTo({center: event.lngLat, zoom: Math.min(map.getMaxZoom(), map.getZoom() + 1)});
      }
    };
    map.on('click', click);
    return () => { map.off('click', click); };
  }, [map, density, drawing]);

  useEffect(() => {
    if (!map || !drawing) return;
    const click = ({lngLat}: MapMouseEvent) => {
      const point = lngLat.wrap();
      setPoints((previous) => previous.length < 299 ? [...previous, [point.lng, point.lat]] : previous);
    };
    const canvas = map.getCanvas();
    const cursor = canvas.style.cursor;
    canvas.style.cursor = 'crosshair';
    map.on('click', click);
    return () => {
      map.off('click', click);
      canvas.style.cursor = cursor;
    };
  }, [map, drawing]);

  useEffect(() => {
    if (!map) return;
    const source = 'car-selection';
    const line = source + '-line';
    const fill = source + '-fill';
    const data: FeatureCollection = {type: 'FeatureCollection', features: []};
    if (points.length >= 3) data.features.push({type: 'Feature', properties: {}, geometry: {type: 'Polygon', coordinates: [[...points, points[0]]]}});
    if (points.length >= 2) data.features.push({type: 'Feature', properties: {}, geometry: {type: 'LineString', coordinates: points}});
    function update() {
      if (!map) return;
      const existing = map.getSource(source) as GeoJSONSource | undefined;
      if (existing) existing.setData(data);
      else {
        map.addSource(source, {type: 'geojson', data});
        map.addLayer({id: fill, type: 'fill', source, paint: {'fill-color': '#f59e0b', 'fill-opacity': 0.28}});
        map.addLayer({id: line, type: 'line', source, paint: {'line-color': '#b45309', 'line-width': 3}});
      }
    }
    update();
    map.on('style.load', update);
    return () => { map.off('style.load', update); };
  }, [map, points]);

  async function run(exporting: boolean, after?: string, format = 'geojson') {
    if (!current || points.length < 3 || busy) return;
    setBusy(true);
    setMessage('');
    if (!exporting && !after) setResult(null);
    try {
      const response = await request(exporting ? '/export' : '/query', {
        method: 'POST', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({snapshot: current.id, theme: target, relation, clip, after, format,
          area: {type: 'Polygon', coordinates: [[...points, points[0]]]},
        }),
      });
      if (exporting) {
        const url = URL.createObjectURL(await response.blob());
        const download = document.createElement('a');
        download.href = url;
        download.download = 'terra-car-' + target + '-' + current.id + '.' + format;
        download.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      } else {
        const data = await response.json();
        if (!Array.isArray(data?.items)) throw new Error('Resposta de consulta inválida. Tente novamente.');
        setResult(data as Result);
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'A operação falhou.');
    } finally {
      setBusy(false);
    }
  }

  const ready = Boolean(current && available.includes(target) && points.length >= 3 && !drawing && !busy);
  return (
    <section id="car" className="scroll-mt-20 space-y-2 border-b border-stone-300 pb-3 text-xs" aria-label="Cadastro Ambiental Rural">
      <h2 className="font-bold">Edições PostGIS</h2>
      {catalog.isPending && <p role="status">Consultando cobertura oficial…</p>}
      {catalog.error && <p role="status">{catalog.error.message}</p>}
      {catalog.data && !current && <p role="status">Sem edição PostGIS nesta instância. Use o painel CAR nacional para consultar os dados locais e o SICAR.</p>}
      {current && (
        <>
          <label className="block">Edição dos dados
            <select className={select} value={current.id} disabled={busy} onChange={(e) => {setVersion(e.target.value); setResult(null);}}>
              {catalog.data?.snapshots.map((item) => <option value={item.id} key={item.id}>{item.date} · {item.id}</option>)}
            </select>
          </label>
          <fieldset className="space-y-1">
            <legend className="font-semibold">Camadas declaradas · zoom 8 ou maior</legend>
            <label className="flex gap-2"><input type="checkbox" checked={contextual} onChange={(e) => setContextual(e.target.checked)} />Ativar temas ambientais na área com cobertura</label>
            {view && !coveredHere.length && <p role="status">A edição não tem cobertura publicada na área visível.</p>}
            {available.map((id) => (
              <label className="flex items-center gap-2" key={id}>
                <input type="checkbox" checked={activeThemes.split(',').includes(id)} onChange={(e) => {setContextual(false); setEnabled(e.target.checked ? [...new Set([...activeThemes.split(',').filter(Boolean) as Theme[], id])] : (activeThemes.split(',') as Theme[]).filter((entry) => entry && entry !== id));}} />
                <span style={{background: themes[id][1]}} className="inline-block size-2.5" />
                {themes[id][0]}
              </label>
            ))}
          </fieldset>
          {current.coverage.filter(c => c.theme === target && c.bounds).map(c =>
            <button key={c.uf} className={button} disabled={!map} onClick={() => {
              if (c.bounds) map?.fitBounds(c.bounds, {padding: 24, duration: 0});
            }}>Ver {c.uf} · {c.count.toLocaleString('pt-BR')} registros</button>)}
          <details>
            <summary>Cobertura e fontes</summary>
            <ul className="max-h-36 overflow-auto">
              {current.coverage.map((entry) => <li key={entry.uf + entry.theme}>
                <a href={entry.source} target="_blank" rel="noreferrer" className="underline">{entry.uf} · {themes[entry.theme][0]} · {entry.count.toLocaleString('pt-BR')}</a>
              </li>)}
            </ul>
          </details>
          {available.includes('imoveis') && <label className="block">Concentração de cadastros
            <select className={select} value={density} onChange={(e) => setDensity(e.target.value as typeof density)}>
              <option value="off">Desativada</option><option value="heat">Mapa de calor</option><option value="groups">Contagem por célula</option>
            </select>
          </label>}
          <label className="block">Tema da consulta e comparação
            <select className={select} value={available.includes(target) ? target : ''} disabled={busy} onChange={(e) => {setTarget(e.target.value as Theme); setResult(null); setUf(''); setOtherUf('');}}>
              <option value="" disabled>Selecione um tema</option>
              {available.map((id) => <option value={id} key={id}>{themes[id][0]}</option>)}
            </select>
          </label>
          <div className="flex flex-wrap gap-1">
            <button className={button} disabled={!map || busy} onClick={() => {
              if (!drawing) {stopMeasurement(); setPoints([]); setResult(null);}
              setDrawing(!drawing);
            }}>{drawing ? 'Concluir desenho' : 'Desenhar seleção'}</button>
            <button className={button} disabled={!drawing || !points.length} onClick={() => setPoints((previous) => previous.slice(0, -1))}>Desfazer vértice</button>
            <button className={button} disabled={!points.length || busy} onClick={() => {setPoints([]); setResult(null); setDrawing(false);}}>Limpar</button>
          </div>
          <details>
            <summary>Selecionar por coordenadas sem desenhar</summary>
            <form onSubmit={e => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              const [w,s,east,n] = ['Oeste','Sul','Leste','Norte'].map(k => Number(data.get(k)));
              if (!(w < east && s < n)) {setMessage('Confira a ordem dos limites.'); return;}
              stopMeasurement(); setDrawing(false); setResult(null); setMessage('');
              setPoints([[w,s],[east,s],[east,n],[w,n]]);
              map?.fitBounds([w,s,east,n], {padding: 20, duration: 0});
            }}>
              <p>Graus decimais em WGS 84</p>
              {['Oeste','Sul','Leste','Norte'].map((k,i) => <label key={k} className="block">{k}
                <input type="number" className={select} name={k} step="any" required min={i%2 ? -85 : -180} max={i%2 ? 85 : 180} />
              </label>)}
              <button className={button} disabled={busy}>Aplicar limites</button>
            </form>
          </details>
          {drawing && <p role="status">Clique no mapa para adicionar vértices. {points.length} de até 299.</p>}
          <label className="block">Relação espacial
            <select className={select} disabled={busy} value={relation} onChange={(e) => {setRelation(e.target.value); setResult(null);}}>
              <option value="intersects">Intersecta a seleção</option><option value="inside">Inteiramente dentro</option>
            </select>
          </label>
          <label className="flex gap-2"><input type="checkbox" checked={clip} disabled={busy} onChange={(e) => setClip(e.target.checked)} />Recortar geometrias na exportação</label>
          <div className="flex flex-wrap gap-1">
            <button className={button} disabled={!ready} onClick={() => void run(false)}>Consultar seleção</button>
            <button className={button} disabled={!ready} onClick={() => void run(true)}>Exportar GeoJSON</button>
            <button className={button} disabled={!ready} onClick={() => void run(true, undefined, 'xlsx')}>Exportar XLSX</button>
          </div>
          {busy && <p role="status">Processando seleção…</p>}
          {message && <p role="alert">{message}</p>}
          {result && (
            <div>
              <p>{result.items.length ? 'Registros nesta página: ' + result.items.length : 'Nenhum registro na área selecionada.'}</p>
              <ul tabIndex={0} aria-label="Imóveis selecionados" className="max-h-32 overflow-auto">{result.items.map((item) => <li key={item.id}>{item.uf} · {item.municipality ?? 'Município indisponível'} · {item.publicId ?? item.id}</li>)}</ul>
              {result.next && <button className={button} disabled={!ready} onClick={() => void run(false, result.next ?? undefined)}>Próxima página</button>}
            </div>
          )}
          <details>
            <summary>Comparar registros por UF e data</summary>
            <label className="block">Primeira UF<select className={select} value={uf} onChange={(e) => setUf(e.target.value)}>
              <option value="">Selecione</option>{territoryOptions.map((id) => <option key={id}>{id}</option>)}
            </select></label>
            <label className="block">Segunda UF<select className={select} value={otherUf} onChange={(e) => setOtherUf(e.target.value)}>
              <option value="">Opcional</option>{territoryOptions.map((id) => <option key={id}>{id}</option>)}
            </select></label>
            {comparison.error && <p role="alert">{comparison.error.message}</p>}
            {comparison.data && <table className="w-full text-left">
              <thead><tr><th>Edição</th><th>UF</th><th>Registros</th></tr></thead>
              <tbody>{comparison.data.items.map((item) => <tr key={item.snapshot + item.uf}><td>{item.date} · {item.snapshot}</td><td>{item.uf}</td><td>{item.count.toLocaleString('pt-BR')}</td></tr>)}</tbody>
            </table>}
          </details>
        </>
      )}
    </section>
  );
}
