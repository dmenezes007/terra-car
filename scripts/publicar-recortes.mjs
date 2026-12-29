import {readFile, writeFile} from 'node:fs/promises';
import {gzipSync} from 'node:zlib';
const {rows}=JSON.parse(await readFile('data/national/inventory.json','utf8'));
for (const dir of ['samples','history']) {
  const pages={};
  for (const {uf} of rows) {
    const {features,bbox,date,source,theme,next}=JSON.parse(await readFile('.car-staging/'+dir+'/'+uf+'.json','utf8'));
    if(!source.startsWith('https://geoserver.car.gov.br/') || !Array.isArray(features))throw Error(uf);
    pages[uf]={uf,theme,bbox,date,source,next,features:features.map(({geometry,properties})=>{
      const {municipio,status_imovel,dat_criacao,area,tipo_imovel}=properties;
      return {type:'Feature',geometry,properties:{municipio,status_imovel,dat_criacao,area,tipo_imovel}};
    })};
  }
  await writeFile('data/samples/sicar-'+dir+'.json.gz',gzipSync(JSON.stringify(pages)));
}
