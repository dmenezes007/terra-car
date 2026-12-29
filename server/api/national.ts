import {Router} from 'express';
import {readFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {inflateSync,gunzipSync} from 'node:zlib';
import {z} from 'zod';
import summary from '../../data/national/summary.json' with {type:'json'};
import history from '../../data/national/history.json' with {type:'json'};
import inventory from '../../data/national/inventory.json' with {type:'json'};
import themes from '../../data/national/themes.json' with {type:'json'};

const path = '.car-staging/national.sqlite';
const limit = 100;
const states = new Map(inventory.rows.map(r=>[r.uf,r]));
const schema = z.object({
  uf:z.string().refine(v=>states.has(v)),
  theme:z.string().refine(v=>v==='historico'||Object.hasOwn(themes,v)).default('imoveis'),
  bbox:z.string().regex(/^-?\d+(?:\.\d+)?(?:,-?\d+(?:\.\d+)?){3}$/).transform(v=>v.split(',').map(Number)),
  start:z.coerce.number().int().min(0).max(100000).default(0),
  live:z.enum(['0','1']).default('0'),
}).refine(({bbox:[w,s,e,n],uf})=>{
  const row=states.get(uf);
  if(!row)return false;
  const [x,y,X,Y]=row.bounds;
  return w<e && s<n && e-w<=0.250000001 && n-s<=0.250000001 && e>=x && w<=X && n>=y && s<=Y;
});
async function openIndex(pathname=path){
  if(process.env.VERCEL || !existsSync(pathname))return;
  const {DatabaseSync}=await import('node:sqlite');
  return new DatabaseSync(pathname,{readOnly:true});
}
export const national=Router();
national.get('/catalog',async (_req,res)=>{
  try{
    const db=await openIndex();
    try {
      const local=db?.prepare('SELECT * FROM coverage ORDER BY uf,theme').all()??[];
      const csv=await openIndex('.car-staging/attributes.sqlite');
      try {
        const tables=csv?.prepare('SELECT * FROM report ORDER BY uf,kind').all()??summary;
        res.json({...inventory,history,themes,local,tables,postgisConfigured:Boolean(process.env.DATABASE_URL?.trim())});
      }finally{csv?.close()}
    }finally{db?.close()}
  }catch{res.status(503).json({error:'Falha ao ler o índice local.'})}
});

type Feature={type:'Feature';geometry:GeoJSON.Geometry;properties:Record<string,unknown>};
type Page={source:string;date:string;origin:string;features:Feature[];next:number|null};
const cache=new Map<string,{expires:number;page:Page}>();
let pending=0;
async function wfs({uf,theme,bbox,start}:z.infer<typeof schema>):Promise<Page>{
  const query=new URLSearchParams({service:'WFS',request:'GetFeature',version:'2.0.0',
    typeNames:'sicar:sicar_imoveis_'+(theme==='historico'?'historico_':'')+uf.toLowerCase(),srsName:'EPSG:4326',outputFormat:'application/json',
    bbox:bbox.join(',')+',EPSG:4326',count:String(limit),startIndex:String(start),sortBy:'cod_imovel A'});
  const source=inventory.source+'?'+query;
  const hit=cache.get(source);
  if(hit && hit.expires>Date.now())return hit.page;
  if(pending>=4)throw Error('busy');
  pending++;
  try{
    const response=await fetch(source,{signal:AbortSignal.timeout(30000)});
    if(!response.ok || !response.body)throw Error('WFS '+response.status);
    const chunks:Uint8Array[]=[];
    let bytes=0;
    for await(const chunk of response.body){
      bytes+=chunk.length;
      if(bytes>12000000)throw Error('size');
      chunks.push(chunk);
    }
    const result=JSON.parse(Buffer.concat(chunks).toString());
    if(!Array.isArray(result.features)||result.features.length>limit)throw Error('format');
    const features:Feature[]=result.features.map((f:GeoJSON.Feature)=>{
      if(!['Polygon','MultiPolygon'].includes(f.geometry?.type))throw Error('geometry');
      const properties=Object.fromEntries(Object.entries(f.properties??{}).filter(([key,value])=>
        ['cod_imovel','municipio','status_imovel','area','condicao','tipo_imovel','dat_criacao','data_atualizacao','flg_ativo','cod_municipio_ibge','m_fiscal'].includes(key)
        && ['number','string','boolean'].includes(typeof value)));
      return {type:'Feature',geometry:{type:f.geometry.type,coordinates:(f.geometry as GeoJSON.Polygon).coordinates},properties};
    });
    const page={features,source,origin:theme==='historico'?'Histórico SICAR WFS':'SICAR WFS',date:new Date().toISOString(),
      next:features.length===limit && start+limit<Number(result.numberMatched??Infinity)?start+limit:null};
    if(bytes<1500000){
      if(cache.size>=24)cache.delete(cache.keys().next().value!);
      cache.set(source,{page,expires:Date.now()+900000});
    }
    return page;
  }finally{pending--}
}

national.get('/features',async(req,res)=>{
  const parsed=schema.safeParse(req.query);
  if(!parsed.success){res.status(400).json({error:'Escolha uma UF e um recorte de até 0,25° por eixo dentro dela.'});return}
  const {uf,theme,bbox:[w,s,e,n],start,live}=parsed.data;
  try{
    let page:Page|undefined;
    const db=live==='0'?await openIndex():undefined;
    try {
      const dataset=uf+'/'+theme;
      const meta=db?.prepare('SELECT date,source FROM coverage WHERE dataset=?').get(dataset);
      if(db && meta){
        const rows=db.prepare(`SELECT f.data FROM spatial r CROSS JOIN feature f ON f.id=r.id
          WHERE r.w<=? AND r.e>=? AND r.s<=? AND r.n>=? AND f.dataset=? ORDER BY f.id LIMIT ? OFFSET ?`)
          .all(e,w,n,s,dataset,limit+1,start);
        page={origin:'Índice local',source:String(meta.source),date:String(meta.date),
          next:rows.length>limit?start+limit:null,
          features:rows.slice(0,limit).map(r=>JSON.parse(inflateSync(r.data as Uint8Array).toString()))};
      }
    }finally{db?.close()}
    if(!page && theme!=='imoveis' && theme!=='historico'){res.status(404).json({error:'Tema ainda não importado para esta UF.'});return}
    if(!page && !process.env.VERCEL && !start && live==='0'){
      const file=(theme==='historico'?'.car-staging/history/':'.car-staging/samples/')+uf+'.json';
      if(existsSync(file)){
        const sample=JSON.parse(await readFile(file,'utf8'));
        if(sample.uf===uf && sample.theme===theme && sample.bbox.join(',')===parsed.data.bbox.join(',')){
          page={...sample,origin:'Recorte local do SICAR'};
        }
      }
    }
    if(!page && !start && live==='0'){
      const group=theme==='historico'?'history':'samples';
      const file='data/samples/sicar-'+group+'.json.gz';
      if(existsSync(file)){
        const sample=JSON.parse(gunzipSync(await readFile(file)).toString())[uf];
        if(sample?.bbox.join(',')===parsed.data.bbox.join(',')){
          page={...sample,origin:'Exemplo SICAR sem identificadores'};
        }
      }
    }
    page??=await wfs(parsed.data);
    if(theme==='imoveis'){
      const csv=await openIndex('.car-staging/attributes.sqlite');
      if(csv){
        try{
          const lookup=csv.prepare(`SELECT p.area AS propertyArea, t.kind, t.label, i.area
            FROM property p LEFT JOIN item i ON p.id=i.property LEFT JOIN theme t ON t.id=i.theme
            WHERE p.uf=? AND p.code=? ORDER BY t.kind,t.label`);
          page={...page,features:page.features.map((feature:Feature)=>{
            const code=feature.properties.cod_imovel;
            if(typeof code!=='string')return feature;
            const items=lookup.all(uf,code);
            if(!items.length)return feature;
            return {...feature,properties:{...feature.properties,csvArea:items[0].propertyArea,
              csvThemes:items.filter(r=>r.kind).map(({kind,label,area})=>({kind,label,area}))}};
          })};
        }finally{csv.close()}
      }
    }
    const data={type:'FeatureCollection',...page,uf,theme,bbox:parsed.data.bbox,start};
    if(Buffer.byteLength(JSON.stringify(data))>3900000){
      res.status(413).json({error:'Recorte muito grande. Aproxime o mapa.'});return;
    }
    res.json(data);
  }catch(err){
    console.warn('national query',uf,err instanceof Error ? [err.name,err.message.slice(0,60),(err.cause as NodeJS.ErrnoException)?.code] : 'error');
    res.status(503).json({error:'Consulta indisponível. Reduza o recorte ou tente novamente.'})}
});

