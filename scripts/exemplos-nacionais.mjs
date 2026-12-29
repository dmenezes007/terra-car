import {readFile,writeFile,rename} from 'node:fs/promises';
const path='data/national/inventory.json';
const inventory=JSON.parse(await readFile('data/national/inventory.pending','utf8'));
for(const row of inventory.rows){
  if(row.example) continue; const params=new URLSearchParams({service:'WFS',version:'2.0.0',request:'GetFeature',
    typeNames:'sicar:sicar_imoveis_'+row.uf.toLowerCase(),outputFormat:'application/json',
    srsName:'EPSG:4326',count:'3'});
  const res=await fetch(inventory.source+'?'+params,{signal:AbortSignal.timeout(60000)});
  const raw=await res.text(); if(raw.startsWith('<')){console.warn(row.uf,raw.slice(-400));continue;} const fc=JSON.parse(raw);
  for(const feature of fc.features){
    const geom=feature.geometry;
    const point=geom?.type==='MultiPolygon'?geom.coordinates[0][0][0]:geom?.coordinates[0][0];
    if(!point)continue;
    const [x,y]=point;
    const [w,s,e,n]=row.bounds;
    if(x>=w && x<=e && y>=s && y<=n){
      row.example=[x,y].map(v=>Number(v.toFixed(4)));
      break;
    }
  }
  console.log(row.uf,Boolean(row.example));
}
if(inventory.rows.some(r=>!r.example))throw Error('Faltam coordenadas. O inventário publicado foi preservado.');
await writeFile(path+'.tmp',JSON.stringify(inventory,null,2)+'\n');
await rename(path+'.tmp',path);
