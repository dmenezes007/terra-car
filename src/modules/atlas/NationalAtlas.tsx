import {useSearchParams} from 'react-router-dom';
import ibgeStates from '../../../data/samples/ibge_ufs.json';
import type {Key} from './environment';
import {EnvironmentalPanel} from './EnvironmentalPanel';
import {MunicipalAtlas,type ViewHandler} from './MunicipalAtlas';
import {useEffect,useState,useRef} from 'react';
import type {Map as AtlasMap} from 'maplibre-gl';
import inventory from '../../../data/national/inventory.json';
import localThemes from '../../../data/national/themes.json';
import history from '../../../data/national/history.json';
const themes={...localThemes,historico:'Histórico de imóveis'};
const past:Record<string,number>=history.counts;

const states=[...inventory.rows].sort((a,b)=>b.count-a.count);
const total=states.reduce((v,r)=>v+r.count,0);
const number=(n:number)=>n.toLocaleString('pt-BR');
const date=new Date(inventory.date).toLocaleDateString('pt-BR');
const label='block text-xs font-semibold';
const button='rounded border border-[#004D32] px-3 py-2 font-semibold text-[#004D32] disabled:opacity-50';
const field='block w-full mt-1 border border-stone-400 p-2 bg-white rounded';
const overlays={biomas_brasil:'Biomas',prodes_brasil:'PRODES • desmatamento'};
type Row=typeof states[number];
type Local={uf:string;theme:keyof typeof themes;count:number;date:string;source:string};
type Table={uf:string;kind:string;properties:number;records:number;invalid:number;unmatched:number};
type Attribute={label:string;area:string;kind:string};
type Page=GeoJSON.FeatureCollection & {uf:string;theme:keyof typeof themes;start:number;next:number|null;origin:string;source:string;date:string;bbox:number[]};
function save(file:string, data:string){
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([data],{type:file.endsWith('csv')?'text/csv;charset=utf-8':'application/geo+json'}));
  link.download=file;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
function example(row:Row){
  const [x,y]=row.example;
  return [x-.01,y-.01,x+.01,y+.01].map(v=>v.toFixed(5)).join(',');
}

export function NationalRanking({scopeRegion='', uf=''}:{scopeRegion?:string;uf?:string}={}){
  const [region,setRegion]=useState('');
  const [historical,setHistorical]=useState(false);
  const rows=states.filter(r=>(!uf||r.uf===uf)&&(!(scopeRegion||region)||r.region===(scopeRegion||region))).map(r=>({...r,count:historical?past[r.uf]:r.count})).sort((a,b)=>b.count-a.count);
  return <section aria-label="Comparativo estadual do CAR" className="bg-white border border-stone-200 p-5 space-y-4">
    <h2 className="font-display text-2xl font-semibold">Imóveis declarados no CAR</h2>
    <label className="block"><input type="checkbox" checked={historical} onChange={e=>setHistorical(e.target.checked)}/> Mostrar registros históricos</label>
    {historical&&<p>Uma declaração pode ter várias versões. Não some as versões históricas à base atual.</p>}
    <div className="flex flex-wrap items-center justify-between gap-3">
      <strong className="text-3xl text-[#004D32]">{number(rows.reduce((v,r)=>v+r.count,0))} registros</strong>
      {!scopeRegion&&<select className="border p-2" aria-label="Região do CAR" value={region} onChange={e=>setRegion(e.target.value)}>
        <option value="">Brasil · 27 UFs</option>
        {[...new Set(states.map(r=>r.region))].sort().map(r=><option key={r}>{r}</option>)}
      </select>}
      <button className={button} onClick={()=>save(historical?'historico-car-ufs.csv':'car-ufs.csv','\uFEFFUF;Estado;Região;Registros;Coleta\r\n'+rows.map(r=>[r.uf,r.name,r.region,r.count,historical?history.date:inventory.date].join(';')).join('\r\n'))}>Baixar CSV</button>
    </div>
    <p className="text-sm">Contagens do SICAR em {date}. Cada barra é proporcional à UF com mais registros no filtro. Selecione uma UF para explorar um recorte no Atlas.</p>
    <div className="max-h-80 overflow-auto space-y-1" tabIndex={0} role="region" aria-label="Registros por estado">
      {rows.map(r=><a key={r.uf} href={'/atlas?uf='+r.uf+(historical?'&tema=historico':'')+'#nacional'} className="grid grid-cols-[2rem_1fr_6rem] items-center p-1 hover:bg-stone-100 gap-2 text-sm" title={r.name}>
        <b>{r.uf}</b><span className="bg-[#E8EAE2]"><span className="block h-3 bg-[#006844]" style={{width:(100*r.count/rows[0].count)+'%'}}/></span><span className="text-right tabular-nums">{number(r.count)}</span>
      </a>)}
    </div>
    <p className="text-xs">A contagem inclui declarações, sem deduplicação territorial ou validação fundiária. O total não representa o número de polígonos armazenados localmente.</p>
  </section>
}

export function NationalAtlas({map,measuring,onView,onLegend}:{onLegend:(ids:Key[])=>void;onView:ViewHandler;map:AtlasMap|null;measuring:boolean}){
  const [params,setParams]=useSearchParams();
  const territory=params.get('territory')??'';
  const requested=params.get('uf')??ibgeStates.find(s=>String(s.id)===territory.slice(0,2))?.sigla;
  const row=states.find(r=>r.uf===requested);
  const uf=row?.uf??'BR';
  const municipal=params.get('municipios')!=='0';
  const [tables,setTables]=useState<Table[]>([]);
  const availableTables=tables.filter(t=>t.uf===uf);
  const [local,setLocal]=useState<Local[]>([]);
  const [theme,setTheme]=useState<keyof typeof themes>(new URLSearchParams(location.search).get('tema')==='historico'?'historico':'imoveis');
  const [bbox,setBox]=useState(()=>row?example(row):'');
  const [page,setPage]=useState<Page>();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [visible,setVisible]=useState<string[]>([]);
  const [choropleth,setChoropleth]=useState(false);
  useEffect(()=>{
    if(!map || !choropleth || !map.getSource('uf_limites'))return;
    const colors=['#e4f1db','#b4d69b','#76b578','#318563','#07564e'];
    const counts=Object.fromEntries(states.map(r=>[r.uf,r.count]));
    map.addLayer({id:'car-uf-counts',type:'fill',source:'uf_limites',paint:{
      'fill-opacity':0.78,
      'fill-color':['step',['number',['get',['get','uf'],['literal',counts]],0],colors[0],50000,colors[1],150000,colors[2],300000,colors[3],600000,colors[4]]
    }},'uf_limites-line');
    map.fitBounds([-74,-34,-34,6],{padding:16,duration:0});
    return ()=>{if(map.getLayer('car-uf-counts'))map.removeLayer('car-uf-counts')};
  },[map,choropleth]);
  const [opacity,setOpacity]=useState(50);
  const request=useRef<AbortController|null>(null);
  const point=useRef<number[]|undefined>(undefined);
  function choose(next:string,code='',metric='pop',coords?:number[]){
    point.current=coords;
    setChoropleth(false);
    setParams({uf:next,municipios:'1',municipio:code,indicador:metric});
  }
  useEffect(()=>{
    request.current?.abort();
    setBusy(false);setPage(undefined);setError('');
    const coords=point.current;
    point.current=undefined;
    setBox(coords?[coords[0]-.01,coords[1]-.01,coords[0]+.01,coords[1]+.01].map(v=>v.toFixed(5)).join(','):row?example(row):'');
    setTheme(params.get('tema')==='historico'?'historico':'imoveis');
  },[uf]);
  const layers=local.filter(c=>c.uf===uf);
  useEffect(()=>{
    fetch('/api/v1/national/catalog').then(r=>r.json()).then(v=>{setLocal(v.local??[]);setTables(v.tables??[])}).catch(()=>setError('Catálogo local indisponível.'));
    return ()=>request.current?.abort();
  },[]);
  useEffect(()=>{
    if(!map)return;
    const ids:string[]=[];
    for(const key of visible){
      const id='inpe-'+key;
      map.addSource(id,{type:'raster',tileSize:256,attribution:'INPE · TerraBrasilis',tiles:[
        'https://terrabrasilis.dpi.inpe.br/geoserver/ows?service=WMS&version=1.1.1&request=GetMap&layers=prodes-brasil-nb:'+key+'&styles=&srs=EPSG:3857&bbox={bbox-epsg-3857}&width=256&height=256&format=image/png&transparent=true'
      ]});
      map.addLayer({id,type:'raster',source:id,paint:{'raster-opacity':opacity/100}},map.getLayer('national-fill')?'national-fill':undefined);
      ids.push(id);
    }
    return ()=>{for(const id of ids)if(map.getLayer(id)){map.removeLayer(id);map.removeSource(id)}};
  },[map,visible,opacity]);
  useEffect(()=>{
    if(!map||!page)return;
    const [w,s,e,n]=page.bbox;
    map.fitBounds([w,s,e,n],{padding:28,duration:0});
    map.addSource('national',{type:'geojson',data:page});
    map.addLayer({id:'national-fill',source:'national',type:'fill',filter:['==',['geometry-type'],'Polygon'],paint:{'fill-color':'#0f766e','fill-opacity':0.32}});
    map.addLayer({id:'national-line',source:'national',type:'line',paint:{'line-color':'#07564e','line-width':1.6}});
    map.addLayer({id:'national-point',source:'national',type:'circle',filter:['==',['geometry-type'],'Point'],paint:{'circle-color':'#004D32','circle-radius':5}});
    return ()=>{for(const id of ['national-fill','national-line','national-point'])if(map.getLayer(id))map.removeLayer(id);
      if(map.getSource('national'))map.removeSource('national')};
  },[map,page]);

  async function query(start=0,box=bbox,live=false){
    request.current?.abort();
    const controller=new AbortController();
    request.current=controller;
    setBusy(true);setError('');setPage(undefined);
    try{
      const params=new URLSearchParams({uf,theme,bbox:box,start:String(start),live:live?'1':'0'});
      const r=await fetch('/api/v1/national/features?'+params,{signal:controller.signal});
      const result=await r.json();
      if(!r.ok)throw Error(result.error);
      if(!controller.signal.aborted)setPage(result);
    }catch(err){if(!controller.signal.aborted)setError(err instanceof Error?err.message:'Falha de consulta')}
    finally{if(!controller.signal.aborted)setBusy(false)}
  }
  useEffect(()=>{
    if(row&&location.hash==='#nacional')void query();
  },[]);
  return <section id="nacional" className="scroll-mt-20 space-y-3 text-sm text-[#142D28]">
    <h2 className="font-display text-xl font-semibold">CAR nacional</h2>
    <p>{number(total)} registros em 27 UFs · {date}</p>
    <label className="block"><input type="checkbox" checked={choropleth} disabled={!map} onChange={e=>{setChoropleth(e.target.checked);setParams({uf,municipios:e.target.checked?'0':'1'})}}/> Mapa de registros por UF</label>
    {choropleth&&<div className="text-xs"><div className="flex h-3">{['#e4f1db','#b4d69b','#76b578','#318563','#07564e'].map(color=><span key={color} className="flex-1" style={{background:color}}/>)}</div>Faixas em milhares, do claro ao escuro: &lt;50 · 50–149 · 150–299 · 300–599 · 600 ou mais.</div>}
    <label className={label}>Unidade federativa
      <select aria-label="Unidade federativa" disabled={busy} value={uf} className={field} onChange={e=>choose(e.target.value)}>
        <option value="BR">Brasil · 27 UFs</option>{[...states].sort((a,b)=>a.uf.localeCompare(b.uf)).map(r=><option key={r.uf} value={r.uf}>{r.uf} · {r.name}</option>)}</select>
    </label>
    <label className="block font-semibold"><input type="checkbox" checked={municipal} onChange={e=>{setParams({uf,municipios:e.target.checked?'1':'0'});setChoropleth(false)}}/> Explorar municípios · IBGE e CAR</label>
    {uf!=='BR'&&<button className="underline font-semibold" onClick={()=>choose('BR')}>Buscar em todo o Brasil</button>}
    {municipal&&<MunicipalAtlas choose={choose} onView={onView} key={uf+':'+(params.get('municipio')??territory)} uf={uf} map={map} measuring={measuring} onPoint={(x,y)=>{
      if(!busy){setBox([x-.01,y-.01,x+.01,y+.01].map(v=>v.toFixed(5)).join(','));setPage(undefined)}
    }}/>}
    {row&&<div className="bg-[#EAF2E9] p-3 rounded">
      <strong className="block text-xl">{number(row.count)} atuais · {number(past[row.uf])} históricos</strong>
      <a className="underline" href="/indicadores#ranking-car">Comparar UFs e baixar CSV</a>
    </div>}
    {availableTables.length>0&&<details className="bg-stone-50 p-3 text-xs">
      <summary className="cursor-pointer font-semibold">{availableTables.length} tabelas CSV · {uf}</summary>
      <p className="my-2">Totais por tabela. As contagens municipais estão disponíveis acima. O cruzamento dos CSVs por imóvel está disponível apenas na instalação local. As áreas dos temas podem se sobrepor. Os CSVs descrevem atributos e não delimitam polígonos.</p>
      {availableTables.map(t=><div key={t.kind} className="flex justify-between gap-2 border-t py-1">
        <span>{t.kind.replaceAll('_',' ')}</span><b>{number(t.properties)}</b>
      </div>)}
      {!availableTables.some(t=>t.kind==='HIDROGRAFIA')&&<p>Hidrografia indisponível nesta UF.</p>}
    </details>}
    <EnvironmentalPanel onLegend={onLegend} map={map} page={page}/>
    {row?<>
    <label className={label}>Tema do recorte
      <select disabled={busy} className={field} value={theme} onChange={e=>{setTheme(e.target.value as keyof typeof themes);setPage(undefined)}}>
        {Object.entries(themes).map(([key,name])=>{
          const c=layers.find(l=>l.theme===key);
          return <option value={key} key={key} disabled={!c&&key!=='imoveis'&&key!=='historico'}>{name} · {c?number(c.count)+' locais':key==='imoveis'||key==='historico'?'WFS':'sem arquivo'}</option>
        })}
      </select>
    </label>
    <details>
      <summary className="cursor-pointer">Geometrias locais · {layers.length} de {Object.keys(localThemes).length} temas</summary>
      <ul className="mt-2 space-y-1 text-xs">
        {layers.map(c=><li key={c.theme}><a className="underline" href={c.source} target="_blank" rel="noreferrer">{themes[c.theme]}</a> · {number(c.count)} · {c.date}</li>)}
      </ul>
      <a className="underline" href="https://consulta.car.gov.br/" target="_blank" rel="noreferrer">Consulta Pública do CAR</a>
    </details>
    <label className={label}>Oeste, sul, leste, norte · até 0,25° por eixo
      <input className={field} value={bbox} disabled={busy} onChange={e=>{setBox(e.target.value);setPage(undefined)}}/>
    </label>
    <div className="flex flex-wrap gap-2">
      <button disabled={busy} className={button} onClick={()=>void query()}>Consultar recorte</button>
      <button disabled={busy||!map} className={button} onClick={()=>{
        const b=map!.getBounds();const box=[b.getWest(),b.getSouth(),b.getEast(),b.getNorth()].map(x=>x.toFixed(6)).join(',');
        setBox(box);void query(0,box);
      }}>Usar mapa</button>
      <button className={button} disabled={busy} onClick={()=>{setBox(example(row));void query(0,example(row))}}>Ver exemplo</button>
    </div>
    {theme==='imoveis'&&<button className="underline" disabled={busy} onClick={()=>void query(0,bbox,true)}>Consultar diretamente no WFS</button>}
    <p className="text-xs">O recorte usa os retângulos envolventes das feições e pode incluir vizinhos. Os exemplos não representam amostras estatísticas.</p>
    {busy&&<p role="status">Consultando {uf}…</p>}{error&&<p role="alert">{error}</p>}
    {page&&<div className="space-y-2">
      <p role="status">{page.features.length} feições nesta página · {page.origin} · {page.date.slice(0,10)}</p>
      <a href={page.source} target="_blank" rel="noreferrer" className="mr-3 underline">Fonte</a>
      <button className="underline" onClick={()=>setPage(undefined)}>Remover recorte do mapa</button>
      {theme==='imoveis'&&<div aria-label="Situação cadastral desta página" role="group">
        {Array.from(new Set(page.features.map(f=>String(f.properties?.status_imovel??'Sem situação')))).map(status=>{
          const count=page.features.filter(f=>String(f.properties?.status_imovel??'Sem situação')===status).length;
          return <div className="flex items-center gap-2 text-xs" key={status}><span>{status}</span><progress className="min-w-0 flex-1 accent-[#004D32]" aria-label={status} value={count} max={page.features.length}/><span>{count}</span></div>
        })}
      </div>}
      <ul className="max-h-40 overflow-auto break-all text-xs" tabIndex={0} aria-label="Feições do recorte">
        {page.features.map((f,i)=><li className="py-1 border-b" key={i}>{f.properties?.municipio??row.name} · {f.properties?.status_imovel} {f.properties?.dat_criacao?.slice(0,10)} {f.properties?.cod_imovel??themes[theme]}
          {f.properties?.csvThemes&&<details className="mt-1 break-normal">
            <summary className="cursor-pointer underline">Áreas declaradas · CSV</summary>
            <p>Imóvel · {Number(f.properties.csvArea).toLocaleString('pt-BR',{maximumFractionDigits:6})} ha</p>
            {(f.properties.csvThemes as Attribute[]).map((t,j)=><p key={j}>{t.label} · {Number(t.area).toLocaleString('pt-BR',{maximumFractionDigits:6})} ha</p>)}
            <p>Vínculo pelo código do imóvel. A edição do CSV pode divergir da consulta cartográfica.</p>
          </details>}
        </li>)}
      </ul>
      <div className="flex gap-2 flex-wrap">
        {page.start>0&&<button className={button} disabled={busy} onClick={()=>void query(page.start-100,bbox,page.origin!=='Índice local')}>Anterior</button>}
        {page.next!==null&&<button className={button} disabled={busy} onClick={()=>void query(page.next!,bbox,page.origin!=='Índice local')}>Próxima</button>}
        <button className={button} onClick={()=>save(uf+'-'+theme+'-'+page.start+'.geojson',JSON.stringify(page))}>GeoJSON da página</button>
      </div>
    </div>}
    </>:<p>Escolha uma UF ou um município para consultar imóveis do CAR.</p>}
    <fieldset className="space-y-2">
      <legend className="font-semibold">Referências ambientais · INPE</legend>
      {Object.entries(overlays).map(([key,name])=><label key={key} className="block"><input type="checkbox" disabled={!map} checked={visible.includes(key)} onChange={e=>setVisible(e.target.checked?[...visible,key]:visible.filter(x=>x!==key))}/> {name}</label>)}
      <label className={label}>Opacidade {opacity}%<input className="w-full" type="range" value={opacity} onChange={e=>setOpacity(Number(e.target.value))}/></label>
      <p className="text-xs">Imagens do TerraBrasilis. Consulte a declaração do imóvel separadamente para APP, reserva legal e vegetação nativa.</p>
    </fieldset>
  </section>
}
