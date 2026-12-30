import inventory from '../../../data/national/inventory.json';
import {useEffect,useState,useMemo} from 'react';
import {useAppState} from '../../state/AppStateContext';
import type {Map as AtlasMap,MapLayerMouseEvent} from 'maplibre-gl';

type Metrics=Partial<Record<string,number|null>>;
type City={code:string;name:string;uf:string}&Metrics;
type District=GeoJSON.Feature<GeoJSON.MultiPolygon|GeoJSON.Polygon,City>;
type Package={features:District[];carMunicipalities:number;mesh:{url:string};sources:Record<string,{date:string;url:string}>};
const indicators:Record<string,string>={
  pop:'População · 2022',area:'Área (km²) · 2022',density:'Habitantes/km² · 2022',farms:'Estabelecimentos agropecuários · 2017',
  ...Object.fromEntries(Array.from({length:9},(_,i)=>['pam'+(2023-i),'Área colhida (ha) · '+(2023-i)]))
};
const themes:Record<string,string>={
  AREA_IMOVEL:'Imóveis', APP:'APP',AREA_CONSOLIDADA:'Área consolidada',AREA_POUSIO:'Pousio',
  HIDROGRAFIA:'Hidrografia',RESERVA_LEGAL:'Reserva legal',SERVIDAO_ADMINISTRATIVA:'Servidão administrativa',
  USO_RESTRITO:'Uso restrito',VEGETACAO_NATIVA:'Vegetação nativa'
};
const colors=['#e2f0c8','#a7d795','#5cb787','#23866f','#004a43'];
const fmt=(v:number|null|undefined)=>v==null?'Sem dado':v.toLocaleString('pt-BR');
const id='municipios-nacionais';
const field='w-full border border-stone-400 rounded p-2 bg-white';
function bounds(features:District[]):[number,number,number,number]{
  let w=180,e=-180,s=90,n=-90;
  for(const f of features){
    const g=f.geometry;
    const rings=g.type==='Polygon'?g.coordinates:g.coordinates.flat();
    for(const ring of rings)for(const [x,y] of ring){
      w=Math.min(x,w);e=Math.max(x,e);s=Math.min(y,s);n=Math.max(y,n);
    }
  }
  return [w,s,e,n];
}
const normalize=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();

export async function municipalData(uf:string,signal:AbortSignal):Promise<Package>{
  const states=inventory.rows.filter(r=>uf==='BR'||r.uf===uf);
  const packs=await Promise.all(states.map(async state=>{
    const r=await fetch('/municipios/'+state.uf+'.json',{signal});
    if(!r.ok)throw Error();
    const pack:Package=await r.json();
    if(!pack.features?.length)throw Error();
    for(const f of pack.features)f.properties.uf=state.uf;
    return pack;
  }));
  return {
    features:packs.flatMap(p=>p.features),
    sources:packs[0].sources,
    mesh:uf==='BR'?{url:'https://www.ibge.gov.br/geociencias/organizacao-do-territorio/malhas-territoriais/15774-malhas.html'}:packs[0].mesh,
    carMunicipalities:packs.reduce((sum,p)=>sum+p.carMunicipalities,0),
  };
}

export type MunicipalView={uf:string;metric:string;title:string;code:string;features:District[]};
export type ViewHandler=(v:MunicipalView|null)=>void;
export function MunicipalAtlas({map,uf,measuring,onPoint,onView,choose}:{choose:(uf:string,code:string,metric:string,point?:number[])=>void;onView:ViewHandler;map:AtlasMap|null;uf:string;measuring:boolean;onPoint:(x:number,y:number)=>void}){
  const [data,setData]=useState<Package>();
  const [error,setError]=useState(false);
  const {setSelectedTerritory,favorites,toggleFavorite}=useAppState();
  const national=uf==='BR';
  const query=new URLSearchParams(location.search);
  const initial=query.get('uf')===uf;
  const requested=initial?query.get('indicador'):'';
  const [metric,setMetric]=useState(requested&&Object.hasOwn({...indicators,...themes},requested)?requested:'pop');
  const [code,setCode]=useState(initial?query.get('municipio')??'':query.get('territory')??'');
  const [search,setSearch]=useState('');
  const [limit,setLimit]=useState(50);
  useEffect(()=>{
    const request=new AbortController();
    municipalData(uf,request.signal).then(d=>{
      if(!request.signal.aborted)setData(d);
    }).catch(()=>{if(!request.signal.aborted)setError(true)});
    return ()=>request.abort();
  },[uf]);
  const all=data?.features??[];
  const current=all.find(f=>f.properties.code===code);
  function select(p:City,point?:number[]){
    if(national){choose(p.uf,p.code,metric,point);return}
    setCode(p.code);
    if(point)onPoint(point[0],point[1]);
  }
  const available=Object.keys(themes).filter(k=>all.some(f=>k in f.properties));
  const values=all.map(f=>f.properties[metric]).filter((n):n is number=>n!=null).sort((a,b)=>a-b);
  const cuts=[.2,.4,.6,.8].map(q=>values[Math.floor(q*values.length)]);
  const rank=(v:number)=>values[0]===values.at(-1)?2:cuts.filter(n=>v>=n).length;
  useEffect(()=>{
    if(!map||!data)return;
    const features=all.map(f=>({...f,properties:{code:f.properties.code,color:f.properties[metric]==null?'#bbbdbd':colors[rank(f.properties[metric]!)]}}));
    map.addSource(id,{type:'geojson',data:{type:'FeatureCollection',features}});
    const before=['uf_limites-line','car_demo_parcelas-fill','national-fill'].find(key=>map.getLayer(key));
    map.addLayer({id,source:id,type:'fill',paint:{'fill-color':['get','color'],'fill-opacity':.85}},before);
    map.addLayer({id:id+'-edge',source:id,type:'line',paint:{'line-color':'#234639','line-width':.55}},before);
    return ()=>{
      for(const key of [id+'-edge',id])if(map.getLayer(key))map.removeLayer(key);
      if(map.getSource(id))map.removeSource(id);
    };
  },[map,data,metric]);
  useEffect(()=>{
    if(!map||!data)return;
    const click=(e:MapLayerMouseEvent)=>{
      if(measuring||!e.features?.length)return;
      const city=all.find(f=>f.properties.code===e.features![0].properties.code);
      if(city)select(city.properties,[e.lngLat.lng,e.lngLat.lat]);
    };
    map.on('click',id,click);
    return ()=>{map.off('click',id,click)};
  },[map,data,measuring,onPoint,metric,choose]);
  useEffect(()=>{
    if(!map||!data)return;
    map.fitBounds(bounds(current?[current]:all),{padding:28,duration:0});
  },[map,data,current]);
  useEffect(()=>{
    if(map?.getLayer(id+'-edge'))map.setPaintProperty(id+'-edge','line-width',['case',['==',['get','code'],code],3,.65]);
  },[map,code,data,metric]);
  useEffect(()=>{
    if(!data)return;
    if(!Object.hasOwn(indicators,metric)&&!available.includes(metric)){setMetric('pop');return}
    const title=indicators[metric]??'Imóveis com registro · '+themes[metric];
    onView({uf,metric,title,code:current?.properties.code??'',features:all});
    setSelectedTerritory(current?.properties.code??(national?'BR':all[0].properties.code.slice(0,2)),current?.properties.name??(national?'Brasil':uf));
    return ()=>onView(null);
  },[uf,data,current,metric,onView,setSelectedTerritory]);
  const rows=useMemo(()=>all.filter(({properties:p})=>normalize(p.name+' '+p.uf+' '+p.code).includes(normalize(search.trim())))
    .sort((a,b)=>(b.properties[metric]??-1)-(a.properties[metric]??-1)||a.properties.name.localeCompare(b.properties.name,'pt-BR')),[data,metric,search]);
  if(error)return <p role="alert">Não foi possível carregar os municípios de {uf}. Reabra o painel para tentar novamente.</p>;
  if(!data)return <p role="status">Carregando municípios de {uf}…</p>;
  function download(){
    const keys=[...Object.keys(indicators),...available];
    const csv=[['UF','Código IBGE','Município',...keys.map(k=>indicators[k]??'Imóveis · '+themes[k])],
      ...rows.map(({properties:p})=>[p.uf,p.code,p.name,...keys.map(k=>String(p[k]??'').replace('.',','))])];
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob(['\ufeff'+csv.map(r=>r.map(s=>'"'+s.replaceAll('"','""')+'"').join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
    a.download='municipios-'+uf+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  }
  return <div className="rounded border border-emerald-800/30 p-3 space-y-2 text-xs">
    <h3 className="font-semibold text-base">Municípios · {national?'Brasil':uf} ({all.length.toLocaleString('pt-BR')})</h3>
    <select className={field} aria-label="Indicador municipal" value={metric} onChange={e=>setMetric(e.target.value)}>
      <optgroup label="IBGE">{Object.entries(indicators).map(([k,v])=><option key={k} value={k}>{v}</option>)}</optgroup>
      {available.length>0&&<optgroup label="SICAR · imóveis com registro">{available.map(k=><option key={k} value={k}>CAR · {themes[k]}</option>)}</optgroup>}
    </select>
    <p>{values.length} com dado · {all.length-values.length} sem dado (cinza)</p>
    {values.length>1&&values[0]!==values.at(-1)&&<><div className="flex h-2">{colors.map(c=><span key={c} style={{background:c}} className="flex-1"/>)}</div>
      <p>Quintis {national?'do Brasil':'da UF'}, do menor ao maior. Cortes em {cuts.map(fmt).join(' · ')}.</p></>}
    <input type="search" id="atlas-search" placeholder="Município, UF ou código IBGE" aria-label="Filtrar municípios" className={field} value={search} onChange={e=>{setSearch(e.target.value);setLimit(50)}}/>
    <div className="max-h-40 overflow-y-auto" aria-label="Comparação municipal">
      {rows.slice(0,limit).map(({properties:p})=><button key={p.code} aria-pressed={code===p.code} className="block w-full text-left border-b py-2 hover:bg-stone-100 aria-pressed:bg-emerald-100" onClick={()=>select(p)}>
        <span className="float-right font-semibold">{fmt(p[metric])}</span>{p.name} · {p.uf}
      </button>)}
      {rows.length>limit&&<button className="underline py-2" onClick={()=>setLimit(limit+100)}>Ver mais municípios</button>}
      {!rows.length&&<p>Nenhum resultado. Para buscar em outras UFs, selecione Brasil.</p>}
    </div>
    {current&&<div className="bg-emerald-50 p-2">
      <strong>{current.properties.name} · {code}</strong>
      {['pop','area','density','farms','pam2023',...available].map(k=><div key={k} className="flex gap-2 justify-between py-0.5"><span>{indicators[k]??'CAR · '+themes[k]}</span><b>{fmt(current.properties[k])}</b></div>)}
      <button className="underline mr-3" onClick={()=>toggleFavorite(code)}>{favorites.includes(code)?'Remover dos favoritos':'Favoritar'}</button>
      <button className="underline mt-2" onClick={()=>setCode('')}>Voltar à UF</button>
    </div>}
    <button className="underline font-semibold" disabled={!rows.length} onClick={download}>Baixar CSV municipal ({rows.length})</button>
    <p>IBGE · <a className="underline" href={data.mesh.url}>Malha simplificada</a> · {['censo','agro','pam'].map(k=><a key={k} className="underline mr-2" href={data.sources[k].url}>{k.toUpperCase()}</a>)}</p>
    <p>SICAR · {data.carMunicipalities} com CSV. Contagens de imóveis distintos por tema, sem somar áreas. Datas e situações cadastrais podem diferir do WFS.</p>
    <p>Clique no mapa para definir o recorte CAR ao redor do ponto. A consulta pode incluir imóveis vizinhos.</p>
  </div>;
}
