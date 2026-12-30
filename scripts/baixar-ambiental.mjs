import {createWriteStream} from 'node:fs';
import {mkdir,rename,writeFile} from 'node:fs/promises';
import {pipeline} from 'node:stream/promises';
const dir='.car-staging/ambiental/';
await mkdir(dir,{recursive:true});
const catalog='https://dados.mma.gov.br/api/3/action/package_show?id=unidadesdeconservacao';
const resources=(await (await fetch(catalog)).json()).result.resources;
const july=resources.find(r=>r.name==='CNUC_2026_07'&&r.url.startsWith('https://mmabr-my.sharepoint.com/'));
const older=resources.find(r=>r.url.endsWith('/shp_cnuc_2025_08.zip'));
async function download(url,file){
  const response=await fetch(url,{signal:AbortSignal.timeout(240000)});
  if(!response.ok||response.headers.get('content-type')?.includes('html'))throw Error(file+': '+response.status);
  await pipeline(response.body,createWriteStream(dir+file+'.part'));
  await rename(dir+file+'.part',dir+file);
  console.log(file,response.headers.get('content-length'));
}
const ti='https://geoserver.funai.gov.br/geoserver/Funai/ows?service=WFS&version=1.0.0&request=GetFeature&typeName=Funai%3Atis_poligonais&maxFeatures=10000&outputFormat=SHAPE-ZIP';
const pending=download(ti,'ti.zip').catch(e=>e);
let edition='2026-07';
try{await download(july.url.split('?')[0]+'?download=1','cnuc.zip')}
catch(e){console.warn(e.message);edition='2025-08';await download(older.url,'cnuc.zip')}
const error=await pending;if(error)throw error;
await writeFile(dir+'source.json',JSON.stringify({ti,edition,date:new Date().toISOString().slice(0,10)}));
