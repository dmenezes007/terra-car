import fs from 'node:fs';
import {setTimeout as wait} from 'node:timers/promises';
const root='.car-staging/ibge';
fs.mkdirSync(root,{recursive:true});
const base='https://servicodados.ibge.gov.br/api/';
const refresh=process.argv.includes('--refresh');
async function collect(key,path,validate){
  const file=root+'/'+key+'.json';
  if(!refresh && fs.existsSync(file))return JSON.parse(fs.readFileSync(file)).data;
  for(let i=0;i<3;i++){
    try{
      const url=base+path;
      const r=await fetch(url,{signal:AbortSignal.timeout(65000)});
      if(!r.ok)throw Error(String(r.status));
      const data=await r.json();
      if(!validate(data))throw Error('Resposta incompleta');
      fs.writeFileSync(file+'.tmp',JSON.stringify({url,date:new Date().toISOString(),data}));
      fs.renameSync(file+'.tmp',file);
      console.log(key,data.features?.length??data[0]?.resultados?.[0].series.length??data.length);
      return data;
    }catch(e){console.warn(key,e.message);if(i===2)throw e;await wait(2000*(i+1))}
  }
}
const cities=await collect('cities','v1/localidades/municipios?view=nivelado',a=>a.length>5500);
const uf=new Map(cities.map(m=>[m['UF-sigla'],m['UF-id']]));
if(uf.size!==27)throw Error('Cadastro incompleto');
const jobs=[];
for(const [name,id] of uf)if(name!=="MT")jobs.push(()=>collect(name,'v3/malhas/estados/'+id+'?formato=application/vnd.geo+json&qualidade=minima&intrarregiao=municipio',a=>a.features?.length>0));
for(const [key,id,period,variable] of [
  ['censo',4714,2022,'93|6318|614'],['agro',6753,2017,183],
  ['pam',5457,'2015|2016|2017|2018|2019|2020|2021|2022|2023',216]
]){
  jobs.unshift(()=>collect(key,'v3/agregados/'+id+'/periodos/'+period+'/variaveis/'+variable+'?localidades=N6[all]'+(key==='pam'?'&classificacao=782[0]':''),a=>a.length>0&&a.every(v=>v.resultados.length===1&&v.resultados[0].series.length>5000)));
}
// The simplified API still omits Boa Esperança do Norte.
jobs.push(async()=>{
  const file=root+'/MT.zip';
  if(!refresh&&fs.existsSync(file))return;
  const url='https://geoftp.ibge.gov.br/organizacao_do_territorio/malhas_territoriais/malhas_municipais/municipio_2024/UFs/MT/MT_Municipios_2024.zip';
  const r=await fetch(url,{signal:AbortSignal.timeout(100000)});
  if(!r.ok)throw Error('MT '+r.status);
  const data=Buffer.from(await r.arrayBuffer());
  if(data.toString('ascii',0,2)!=='PK')throw Error('MT inválido');
  fs.writeFileSync(file,data);
  fs.writeFileSync(root+'/mt-source.json',JSON.stringify({url,date:new Date().toISOString()}));
});
async function worker(){
  while(jobs.length){
    try{await jobs.shift()()}catch(e){console.error(e.message);process.exitCode=1}
    await wait(450);
  }
}
await Promise.all([worker(),worker(),worker()]);
