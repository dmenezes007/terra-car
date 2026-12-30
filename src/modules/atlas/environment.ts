import {bbox} from '@turf/bbox';
import {booleanIntersects} from '@turf/boolean-intersects';
import {gunzipSync,strFromU8} from 'fflate';

export type PolygonFeature=GeoJSON.Feature<GeoJSON.Polygon|GeoJSON.MultiPolygon>;
export type Polygons=GeoJSON.FeatureCollection<GeoJSON.Polygon|GeoJSON.MultiPolygon>;
export const layers={
  ti:{name:'Terras indígenas',agency:'FUNAI',color:'#9954ce',url:'https://www.gov.br/funai/pt-br/atuacao/terras-indigenas/geoprocessamento-e-mapas/geprocessamento'},
  integral:{name:'UC · proteção integral',agency:'MMA / CNUC',color:'#067c51',url:'https://dados.mma.gov.br/dataset/unidadesdeconservacao'},
  sustentavel:{name:'UC · uso sustentável',agency:'MMA / CNUC',color:'#e19917',url:'https://dados.mma.gov.br/dataset/unidadesdeconservacao'},
};
export type Key=keyof typeof layers;
export const keys=Object.keys(layers) as Key[];
export function isPolygon(f:GeoJSON.Feature):f is PolygonFeature{
  return f.geometry?.type==='Polygon'||f.geometry?.type==='MultiPolygon';
}

export async function loadLayer(key:Key,expected:number,signal:AbortSignal):Promise<Polygons>{
  const r=await fetch('/ambiental/'+key+'.gz',{signal});
  if(!r.ok)throw Error('Falha no download');
  const bytes=new Uint8Array(await r.arrayBuffer());
  const fc=JSON.parse(strFromU8(bytes[0]===31?gunzipSync(bytes):bytes));
  if(fc.features?.length!==expected||!fc.features.every(isPolygon))throw Error('Pacote incompatível');
  return fc;
}

// Envelope filtering is only a candidate search. Respect holes and multipart shapes.
export function contacts(area:PolygonFeature,features:PolygonFeature[]){
  const [w,s,e,n]=bbox(area,{recompute:true});
  return features.filter(f=>{
    const [x,y,r,t]=f.bbox??bbox(f);
    return x<=e&&r>=w&&y<=n&&t>=s&&booleanIntersects(area,f);
  });
}

export function sanitize(f:GeoJSON.Feature):PolygonFeature{
  if(!isPolygon(f))throw Error('Selecione uma camada de polígonos.');
  const g=f.geometry;
  const rings=g.type==='Polygon'?g.coordinates:g.coordinates.flat();
  if(!rings.length||rings.some(r=>r.length<4||r[0][0]!==r.at(-1)?.[0]||r[0][1]!==r.at(-1)?.[1]||
    r.some(([x,y])=>!Number.isFinite(x)||!Number.isFinite(y)||x< -76||x> -25||y< -36||y>7))){
    throw Error('Geometria aberta ou fora da área de trabalho brasileira. Confira a projeção.');
  }
  const props:Record<string,string>={};
  for(const [key,v] of Object.entries(f.properties??{})){
    const k=key.toLowerCase();
    if(['cod_imovel','municipio','cod_estado','ind_status','status_imo','nom_tema','num_area','des_condic'].includes(k))
      props[k]=String(v??'').slice(0,140);
  }
  return {type:'Feature',geometry:g,properties:props};
}
