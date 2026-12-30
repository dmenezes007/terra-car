// Anonymous read of an explicitly shared folder. Stop on a confirmation page.
import {chromium} from '@playwright/test';
import {mkdir,mkdtemp,readFile,writeFile} from 'node:fs/promises';
import {createReadStream,createWriteStream} from 'node:fs';
import {pipeline} from 'node:stream/promises';
import {createHash} from 'node:crypto';
import {folderId,processBatch,pattern} from './drive-sicar.mjs';

const id=folderId(process.env.SICAR_DRIVE_FOLDER??'');
const browser=await chromium.launch({channel:'chrome'});
const files=new Map();
try{
  const page=await browser.newPage({viewport:{width:1280,height:760}});
  await page.goto('https://drive.google.com/drive/folders/'+id,{waitUntil:'domcontentloaded',timeout:90000});
  await page.getByText(/^[A-Z]{2}_[A-Z_]+\.csv$/i).first().waitFor({state:'attached',timeout:30000});
  let stable=0;
  for(let i=0;i<130&&stable<6;i++){
    const before=files.size;
    const rows=await page.locator('[data-id]').evaluateAll(es=>es.map(e=>[e.getAttribute('data-id'),e.innerText?.split('\n').map(s=>s.trim()).find(s=>/^[A-Z]{2}_[A-Z_]+\.csv$/i.test(s))]));
    for(const [fileId,name] of rows){
      if(!name||!pattern.test(name)||!/^[-\w]+$/.test(fileId))continue;
      if(files.has(name)&&files.get(name)!==fileId)throw Error('Duplicata: '+name);
      files.set(name,fileId);
    }
    stable=before===files.size?stable+1:0;
    await page.mouse.move(850,540);
    await page.mouse.wheel(0,1200);
    await page.waitForTimeout(700);
  }
}finally{await browser.close()}
if(!files.size)throw Error('Não foi possível listar CSVs públicos.');
const root='.car-staging/drive';
await mkdir(root,{recursive:true});
const batch=await mkdtemp(root+'/publico-');
const previous=JSON.parse(await readFile('.car-staging/auditoria-csv.json','utf8').catch(e=>{if(e.code!=='ENOENT')throw e;return '[]'}));
const expected=new Map(previous.filter(r=>r.uf&&r.sha256).map(r=>[r.file,r.sha256]));
const missing=[...expected.keys()].filter(name=>!files.has(name));
const report={batch,listed:files.size,missing,verified:[],changed:[],failures:[],local:[],reused:[]};
const last=process.argv.includes('--resume') ? JSON.parse(await readFile(root+'/publico.json','utf8')) : null;
console.log('Arquivos listados',files.size,'ausentes',missing.length);
const pending=[...files.entries()];
async function worker(){
 while(pending.length){
  const [name,fileId]=pending.shift();
  try{
    const reuse=last?.verified.includes(name)&&/^\.car-staging\/drive\/publico-[a-z0-9]+$/i.test(last.batch);
    const r=reuse?null:await fetch('https://drive.usercontent.google.com/download?id='+fileId+'&export=download',{signal:AbortSignal.timeout(180000)});
    const confirmation=r?.ok&&r.headers.get('content-type')?.includes('html');
    const local=confirmation&&expected.has(name)&&process.argv.includes('--local-on-confirmation');
    if(!reuse&&!local&&(!r.ok||confirmation))throw Error('HTTP '+r.status+' ou confirmação necessária');
    const source=reuse?createReadStream(last.batch+'/'+name):local?createReadStream('geosservicos/'+name):r.body;
    const hash=createHash('sha256');
    let head='';
    await pipeline(source,async function*(stream){
      for await(const chunk of stream){
        if(head.length<1024)head+=Buffer.from(chunk).toString('utf8').slice(0,1024);
        hash.update(chunk);
        yield chunk;
      }
    },createWriteStream(batch+'/'+name,{flags:'wx'}));
    if(!head.split('\n')[0].includes('cod_imovel;cod_estado;municipio;'))throw Error('Cabeçalho inválido');
    const sha=hash.digest('hex');
    if((local||reuse)&&expected.get(name)!==sha)throw Error('Cópia diferente da auditoria.');
    if(local)report.local.push(name);
    else if(expected.get(name)===sha){
      report.verified.push(name);
      if(reuse)report.reused.push(name);
    }
    else report.changed.push({name,sha});
  }catch(e){report.failures.push({name,reason:e.message})}
}
}
await Promise.all([worker(),worker(),worker()]);
await writeFile(root+'/publico.json',JSON.stringify(report,null,2));
console.log('Iguais ao lote local',report.verified.length,'novos ou alterados',report.changed.length,'falhas',report.failures.length,'locais',report.local.length,'reutilizados',report.reused.length);
if(report.failures.length)process.exitCode=1;
else if(process.argv.includes('--process')){
  if(missing.length||[...files.keys()].some(n=>!files.has(n.slice(0,3)+'AREA_IMOVEL.csv')))throw Error('Lote incompleto. Índice preservado.');
  processBatch(batch);
}
