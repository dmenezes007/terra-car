import {unzipSync} from 'fflate';
import shp from 'shpjs';
import {sanitize} from './environment';

self.onmessage=({data}:{data:ArrayBuffer})=>{
  try{
    let bytes=0,files=0;
    const entries=unzipSync(new Uint8Array(data),{filter:f=>{
      if(++files>1000)throw Error('Muitos arquivos.');
      if(!/\.(shp|dbf|prj|cpg)$/i.test(f.name))return false;
      bytes+=f.originalSize;
      if(bytes>80*1024**2)throw Error('Limite de 80 MB após descompactar. Faça um recorte.');
      return true;
    }});
    const groups:Record<string,Uint8Array>[]=[];
    const names=Object.keys(entries);
    for(const name of names.filter(n=>/\.shp$/i.test(n))){
      const parts:Record<string,Uint8Array>={};
      for(const file of names)if(file.slice(0,-4).toLowerCase()===name.slice(0,-4).toLowerCase())
        parts[file.slice(-3).toLowerCase()]=entries[file];
      if(!parts.dbf||!parts.prj)throw Error('Inclua .shp, .dbf e .prj com o mesmo nome.');
      const prj=new TextDecoder().decode(parts.prj);
      if(!/GEOGCS|PROJCS/i.test(prj))throw Error('Projeção não reconhecida.');
      groups.push(parts);
    }
    if(!groups.length)throw Error('Nenhum Shapefile no ZIP.');
    void Promise.all(groups.map(g=>shp(g))).then(collections=>{
      const features=collections.flatMap(c=>c.features);
      if(!features.length||features.length>5000)throw Error('Use um recorte com 1 a 5.000 polígonos.');
      self.postMessage({features:features.map(sanitize)});
    }).catch(e=>self.postMessage({error:e.message}));
  }catch(e){self.postMessage({error:e instanceof Error?e.message:'ZIP inválido.'})}
};
