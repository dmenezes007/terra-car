import {readFile,writeFile,rename} from 'node:fs/promises';
const table=JSON.parse(await readFile('data/national/inventory.json','utf8'));
const output={date:new Date().toISOString(),counts:{}};
for(const {uf} of table.rows){
  const search=new URLSearchParams({service:'WFS',version:'2.0.0',request:'GetFeature',typeNames:'sicar:sicar_imoveis_historico_'+uf.toLowerCase(),resultType:'hits'});
  const response=await fetch(table.source+'?'+search,{signal:AbortSignal.timeout(60000)});
  const count=Number((await response.text()).match(/numberMatched="(\d+)"/)?.[1]);
  if(!Number.isSafeInteger(count))throw Error('Sem contagem: '+uf);
  output.counts[uf]=count;
}
await writeFile('data/national/history.json.tmp',JSON.stringify(output,null,2)+'\n');
await rename('data/national/history.json.tmp','data/national/history.json');
console.log(Object.values(output.counts).reduce((a,b)=>a+b,0));
