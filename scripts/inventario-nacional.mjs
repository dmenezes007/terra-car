import {readFile, writeFile, mkdir, rename} from 'node:fs/promises';
const states=JSON.parse(await readFile('data/samples/ibge_ufs.json','utf8'));
const shapes=JSON.parse(await readFile('data/samples/ibge_br_uf_malha.geojson','utf8'));
const rows=[];
const root='https://geoserver.car.gov.br/geoserver/sicar/wfs';
const date=new Date().toISOString();
async function load(params){
  const url=root+'?'+new URLSearchParams({service:'WFS',version:'2.0.0',request:'GetFeature',...params});
  const r=await fetch(url,{signal:AbortSignal.timeout(60000)});
  if(!r.ok) throw Error(String(r.status));
  return r.text();
}
for(const {sigla:uf,nome:name,regiao} of states){
  const typeNames='sicar:sicar_imoveis_'+uf.toLowerCase();
  const feature=shapes.features.find(f=>String(f.properties.codarea)===String(states.find(s=>s.sigla===uf).id));
  const coords=feature.geometry.coordinates.flat(feature.geometry.type==='Polygon'?1:2);
  const bounds=[Math.min(...coords.map(p=>p[0])),Math.min(...coords.map(p=>p[1])),Math.max(...coords.map(p=>p[0])),Math.max(...coords.map(p=>p[1]))];
  let count;
  for(let retry=0;retry<3;retry++){
    try {
      const result=await load({typeNames,resultType:'hits'});
      count=Number(result.match(/numberMatched="(\d+)"/)?.[1]);
      if(Number.isSafeInteger(count) && count>0)break;
    }catch(e){console.warn(uf,e.message)}
    await new Promise(ok=>setTimeout(ok,1500));
  }
  if(!Number.isSafeInteger(count)||!count)throw Error('Contagem ausente em '+uf);
  rows.push({uf,name,region:regiao.nome,bounds,count});
  console.log(uf,count);
}
if(new Set(rows.map(r=>r.uf)).size!==27)throw Error('Cobertura incompleta');
await mkdir('data/national',{recursive:true});
const path='data/national/inventory.pending';
await writeFile(path+'.tmp',JSON.stringify({date,source:root,rows},null,2)+'\n');
await rename(path+'.tmp',path);
console.log('Total',rows.reduce((sum,r)=>sum+r.count,0));
