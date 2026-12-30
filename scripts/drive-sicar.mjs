/** Import a flat Drive folder. Never expose Drive credentials to the browser. */
import {createHash} from 'node:crypto';
import {createReadStream,createWriteStream} from 'node:fs';
import {mkdir,mkdtemp,readFile,rename,stat,copyFile} from 'node:fs/promises';
import {pipeline} from 'node:stream/promises';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';

export const pattern=/^([A-Z]{2})_(AREA_IMOVEL|APP|AREA_CONSOLIDADA|AREA_POUSIO|HIDROGRAFIA|RESERVA_LEGAL|SERVIDAO_ADMINISTRATIVA|USO_RESTRITO|VEGETACAO_NATIVA)\.csv$/i;
export function folderId(input){
  const id=input.match(/^https:\/\/drive\.google\.com\/drive\/(?:u\/\d+\/)?folders\/([\w-]+)(?:[/?#]|$)/)?.[1]??input;
  if(!/^[\w-]{10,150}$/.test(id))throw Error('Informe SICAR_DRIVE_FOLDER com o link ou ID da pasta.');
  return id;
}
export function selectFiles(files,states){
  const selected=new Map();
  for(const file of files){
    const match=pattern.exec(file.name);
    if(!match||!states.has(match[1].toUpperCase()))continue;
    const name=match[1].toUpperCase()+'_'+match[2].toUpperCase()+'.csv';
    if(!/^[a-f0-9]{32}$/.test(file.md5Checksum)||!Number(file.size)||! /^[\w-]+$/.test(file.id))
      throw Error('CSV inválido no Drive: '+name);
    if(selected.has(name))throw Error('Arquivo duplicado no Drive: '+name);
    selected.set(name,file);
  }
  if(!selected.size)throw Error('Nenhum CSV estadual na raiz da pasta.');
  for(const name of selected.keys())if(!selected.has(name.slice(0,3)+'AREA_IMOVEL.csv'))throw Error('Falta AREA_IMOVEL para '+name);
  return selected;
}

async function sync(){
  const folder=folderId(process.env.SICAR_DRIVE_FOLDER??'');
  const token=process.env.SICAR_DRIVE_TOKEN;
  const key=process.env.SICAR_DRIVE_API_KEY;
  if(!key&&!token)throw Error('Informe SICAR_DRIVE_API_KEY para pasta pública ou SICAR_DRIVE_TOKEN para leitura autorizada.');
  async function get(path,params){
    const url=new URL('https://www.googleapis.com/drive/v3/files'+path);
    url.search=new URLSearchParams(params);
    const headers=token?{Authorization:'Bearer '+token}:{'X-Goog-Api-Key':key};
    const res=await fetch(url,{headers,signal:AbortSignal.timeout(300000)});
    if(!res.ok)throw Error('Drive HTTP '+res.status+'. Verifique leitura, credencial e cota.');
    return res;
  }
  const files=[];
  let pageToken;
  do{
    const res=await get('',{q:"'"+folder+"' in parents and trashed=false",pageSize:1000,
      fields:'nextPageToken,incompleteSearch,files(id,name,size,md5Checksum)',...(pageToken?{pageToken}:{})});
    const data=await res.json();
    if(data.incompleteSearch)throw Error('Busca incompleta no Drive.');
    files.push(...data.files);
    pageToken=data.nextPageToken;
  }while(pageToken);
  const states=new Set(JSON.parse(await readFile('data/national/inventory.json','utf8')).rows.map(r=>r.uf));
  const selected=selectFiles(files,states);
  const cache='.car-staging/drive';
  await mkdir(cache,{recursive:true});
  const batch=await mkdtemp(cache+'/lote-');
  for(const [name,{id,md5Checksum,size}] of selected){
    const path=cache+'/'+md5Checksum;
    const existing=await stat(path).catch(()=>null);
    if(!existing){
      const response=await get('/'+id,{alt:'media'});
      await pipeline(response.body,createWriteStream(path+'.part'));
    }
    const tmp=existing?path:path+'.part';
    const hash=createHash('md5');
    for await(const chunk of createReadStream(tmp))hash.update(chunk);
    if(hash.digest('hex')!==md5Checksum||(await stat(tmp)).size!==Number(size))throw Error('Falha de integridade: '+name);
    if(!existing)await rename(tmp,path);
    await copyFile(path,batch+'/'+name);
  }
  console.log(selected.size,'CSVs conferidos em',batch);
  if(!process.argv.includes('--process'))return;
  const previous=await readFile('.car-staging/auditoria-csv.json','utf8').catch(e=>{if(e.code!=='ENOENT')throw e;return '[]'});
  for(const r of JSON.parse(previous)){
    if(r.sha256&&r.uf&&r.kind&&!selected.has(r.uf+'_'+r.kind+'.csv'))throw Error('Lote incompleto, falta '+r.uf+'_'+r.kind);
  }
  processBatch(batch);
}
export function processBatch(batch){
  for(const script of ['indexar-csv','car-municipal','publicar-municipios']){
    const r=spawnSync('python',['-X','utf8','scripts/'+script+'.py'],{stdio:'inherit',env:{...process.env,SICAR_CSV_DIR:batch}});
    if(r.status!==0)throw Error('Falha em '+script);
  }
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await sync();
