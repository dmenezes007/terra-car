import {useEffect,useMemo,useRef,useState} from 'react';
import type {Map as AtlasMap} from 'maplibre-gl';
import {bbox} from '@turf/bbox';
import {contacts,keys,layers,loadLayer,isPolygon,type Key,type Polygons,type PolygonFeature} from './environment';
import catalog from '../../../data/national/environment.json';

function Overlay({map,id,data,color,opacity}:{map:AtlasMap|null;id:string;data:Polygons;color:string;opacity:number}){
  useEffect(()=>{
    if(!map)return;
    map.addSource(id,{type:'geojson',data});
    const before=map.getLayer('national-fill')?'national-fill':undefined;
    map.addLayer({id,source:id,type:'fill',paint:{'fill-color':color}},before);
    map.addLayer({id:id+'-outline',source:id,type:'line',paint:{'line-color':color,'line-width':1.35}},before);
    return ()=>{
      for(const key of [id+'-outline',id])if(map.getLayer(key))map.removeLayer(key);
      if(map.getSource(id))map.removeSource(id);
    };
  },[map,id,data,color]);
  useEffect(()=>{if(map?.getLayer(id))map.setPaintProperty(id,'fill-opacity',opacity)},[map,id,opacity,data]);
  return null;
}

function datasetDownload(name:string,data:unknown){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
  a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}

export function EnvironmentalPanel({map,page,onLegend}:{onLegend:(ids:Key[])=>void;map:AtlasMap|null;page?:GeoJSON.FeatureCollection}){
  const [active,setActive]=useState<Key[]>([]);
  const [loaded,setLoaded]=useState<Partial<Record<Key,Polygons>>>({});
  const [failed,setFailed]=useState<Key[]>([]);
  const [opacity,setOpacity]=useState(40);
  const [local,setLocal]=useState<Polygons>();
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [index,setIndex]=useState(0);
  const worker=useRef<Worker|null>(null);
  const candidates=useMemo(()=>local?.features??page?.features.filter(isPolygon)??[],[local,page]);
  const target=candidates[index]??candidates[0];
  const focus=useMemo<Polygons>(()=>({type:'FeatureCollection',features:target?[target]:[]}),[target]);
  useEffect(()=>{onLegend(active.filter(k=>loaded[k]))},[active,loaded,onLegend]);
  useEffect(()=>{setIndex(0)},[local,page]);
  useEffect(()=>()=>worker.current?.terminate(),[]);
  useEffect(()=>{
    const request=new AbortController();
    for(const k of active){
      if(loaded[k])continue;
      loadLayer(k,catalog.counts[k],request.signal).then(data=>{
        if(!request.signal.aborted)setLoaded(prev=>({...prev,[k]:data}));
      }).catch(()=>{if(!request.signal.aborted)setFailed(prev=>[...prev,k])});
    }
    return ()=>request.abort();
  },[active]);
  const results=useMemo(()=>active.map(k=>({
    key:k,layer:layers[k].name,source:layers[k].url,date:k==='ti'?catalog.date:catalog.edition,
    matches:target&&loaded[k]?contacts(target,loaded[k].features).map(f=>f.properties):null,
  })),[active,loaded,target]);
  function zoom(f:PolygonFeature){
    const [w,s,e,n]=bbox(f,{recompute:true});
    map?.fitBounds([w,s,e,n],{padding:40,duration:0,maxZoom:16});
  }
  function open(file:File){
    setError('');
    if(file.size>32*1024**2){setError('ZIP acima de 32 MB. Recorte a área antes de importar.');return}
    const task=new Worker(new URL('./shape.worker.ts',import.meta.url),{type:'module'});
    worker.current=task;
    setBusy(true);
    const timer=setTimeout(()=>finish('Tempo excedido. Reduza o recorte.'),30000);
    function finish(message:string){
      clearTimeout(timer);task.terminate();setError(message);setBusy(false);
    }
    task.onmessage=({data})=>{
      if(data.error){finish(data.error);return}
      setLocal({type:'FeatureCollection',features:data.features});
      finish('');zoom(data.features[0]);
    };
    task.onerror=()=>finish('Falha ao abrir o ZIP.');
    file.arrayBuffer().then(buffer=>task.postMessage(buffer,[buffer])).catch(()=>finish('Falha na leitura.'));
  }
  return <section className="rounded-lg border border-emerald-900/25 p-3 space-y-3 text-xs bg-stone-50">
    <h3 className="text-base font-semibold">Triagem socioambiental</h3>
    <p>Ative camadas e use um polígono da página do CAR consultada abaixo ou abra um recorte local.</p>
    {keys.map(k=><div key={k}>
      <label className="flex items-center gap-2 font-semibold">
        <input type="checkbox" checked={active.includes(k)} onChange={e=>{
          setFailed(prev=>prev.filter(x=>x!==k));
          setActive(e.target.checked?[...active,k]:active.filter(x=>x!==k));
        }}/>
        <span className="h-3 w-3 rounded-sm" style={{background:layers[k].color}}/>
        {layers[k].name} ({catalog.counts[k]})
      </label>
      <a className="underline ml-5" href={layers[k].url} target="_blank" rel="noreferrer">
        {layers[k].agency} · {k==='ti'?'coleta '+catalog.date:'edição '+catalog.edition}
      </a>
      {active.includes(k)&&(loaded[k]?<>
        <Overlay map={map} id={'env-'+k} data={loaded[k]} color={layers[k].color} opacity={opacity/100}/>
        <button className="underline ml-2" onClick={()=>datasetDownload(k+'.geojson',loaded[k])}>GeoJSON</button>
      </>:<p role="status">{failed.includes(k)?'Indisponível. Desmarque e tente novamente.':'Carregando…'}</p>)}
    </div>)}
    {!!active.length&&<label className="block">Opacidade · {opacity}%
      <input className="w-full" type="range" value={opacity} onChange={e=>setOpacity(+e.target.value)}/>
    </label>}
    <label className="block font-semibold">Abrir Shapefile ZIP
      <input type="file" className="block w-full mt-1" accept=".zip" disabled={busy} onChange={e=>{
        const file=e.target.files?.[0];if(file)open(file);e.target.value='';
      }}/>
    </label>
    <p>Processamento no navegador. ZIP até 32 MB, com SHP, DBF e PRJ. Máximo de 5.000 polígonos. Apenas campos ambientais e cadastrais selecionados são exibidos.</p>
    {busy&&<p role="status">Lendo geometrias…</p>}
    {error&&<p role="alert">{error}</p>}
    {local&&<button className="underline" onClick={()=>setLocal(undefined)}>Remover ZIP e voltar ao recorte CAR</button>}
    {target&&<>
      <label className="block font-semibold">Polígono · {local?'ZIP local':'recorte CAR'} ({candidates.length})
        <select className="w-full rounded border p-2" value={index} onChange={e=>{setIndex(+e.target.value);zoom(candidates[+e.target.value])}}>
          {candidates.map((f,i)=><option key={i} value={i}>{i+1} · {f.properties?.cod_imovel??f.properties?.nom_tema??f.properties?.municipio??'Polígono'}</option>)}
        </select>
      </label>
      <Overlay map={map} id="env-target" data={focus} color="#dc3545" opacity={.28}/>
      <button onClick={()=>zoom(target)} className="underline">Enquadrar polígono em vermelho</button>
      <button className="underline ml-2" onClick={()=>datasetDownload('poligono.geojson',focus)}>GeoJSON do polígono</button>
      {local&&<dl>{Object.entries(target.properties??{}).map(([k,v])=><div key={k} className="break-all">{k} · {String(v)}</div>)}</dl>}
      {results.map(r=><div key={r.key} className="border-t pt-2">
        <b>{r.layer} · {r.matches===null?'sem resultado':r.matches.length===1?'1 contato':r.matches.length+' contatos'}</b>
        <ul className="max-h-32 overflow-auto">{r.matches?.map((m,i)=><li key={i}>{m?.name} · {m?.category} · {m?.code}</li>)}</ul>
      </div>)}
      {!!results.length&&results.every(r=>r.matches!==null)&&<button className="underline font-semibold" onClick={()=>datasetDownload('triagem.json',{
        origin:local?'ZIP local':'recorte CAR',position:index+1,geometry:target.geometry,results,
        method:'Interseção ou toque com polígonos simplificados. Não conclusivo. Sem análise de área ou distância.'
      })}>Baixar relatório JSON</button>}
    </>}
    <p>Triagem aproximada, inclusive toque de bordas. Generalização de 0,0007°. Ausência de contato não comprova regularidade. Exclui pontos e {catalog.withoutGeometry.cnuc} registro do CNUC sem geometria.</p>
    <div className="flex gap-3 flex-wrap">
      <a className="underline" href="https://ilovegis.com.br/camadas" target="_blank" rel="noreferrer">Catálogo iLoveGIS</a>
      <a className="underline" href="https://ilovegis.com.br/guias/como-baixar-shapefile-do-car" target="_blank" rel="noreferrer">Guia CAR por UF ou imóvel</a>
    </div>
  </section>;
}
