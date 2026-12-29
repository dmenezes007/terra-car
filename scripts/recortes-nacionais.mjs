import express from 'express';
import {mkdir,writeFile,rename} from 'node:fs/promises';
import {national} from '../server/api/national.ts';
const app=express();
app.use(national);
const server=app.listen(0,'127.0.0.1');
await new Promise(resolve=>server.once('listening',resolve));
const root='http://127.0.0.1:'+server.address().port;
const historical=process.argv.includes('--historico');
const dir=historical?'.car-staging/history':'.car-staging/samples';
try{
  await mkdir(dir,{recursive:true});
  const {rows}=await (await fetch(root+'/catalog')).json();
  for(const {uf,example:[x,y]} of rows){
    const bbox=[x-.01,y-.01,x+.01,y+.01].map(v=>v.toFixed(5)).join(',');
    const r=await fetch(root+'/features?live=1&theme='+(historical?'historico':'imoveis')+'&uf='+uf+'&bbox='+bbox);
    const data=await r.json();
    console.log(uf,r.status,data.features?.length);
    if(!r.ok||(!historical&&!data.features.length)){process.exitCode=1;continue;}
    await writeFile(dir+'/'+uf+'.tmp',JSON.stringify(data));
    await rename(dir+'/'+uf+'.tmp',dir+'/'+uf+'.json');
  }
}finally{server.close()}

