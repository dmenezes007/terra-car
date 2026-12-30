import {describe,expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import inventory from '../data/national/inventory.json';
import {folderId,selectFiles} from '../scripts/drive-sicar.mjs';

describe('Pacotes municipais',()=>{
  it('cobre todas as UFs, sem duplicação nem identificadores de imóveis',()=>{
    const ids=new Set<string>();
    let northern=0;
    for(const {uf} of inventory.rows){
      const raw=readFileSync('public/municipios/'+uf+'.json','utf8');
      expect(raw).not.toMatch(/cod_imovel|[A-Z]{2}-\d{7}-/);
      const pack=JSON.parse(raw);
      expect(pack.features.length).toBeGreaterThan(0);
      for(const {geometry,properties:p} of pack.features){
        expect(ids.has(p.code)).toBe(false);
        ids.add(p.code);
        expect(p.code).toMatch(/^\d{7}$/);
        expect(geometry.coordinates.length).toBeGreaterThan(0);
        if(p.code==='1400704')expect(p.AREA_IMOVEL).toBeUndefined();
        if(p.code==='5101837')expect(p.pop).toBeUndefined();
        if(uf==='RR'&&p.AREA_IMOVEL!=null)northern+=p.AREA_IMOVEL;
      }
    }
    expect(ids.size).toBe(5571);
    expect(northern).toBe(27172);
  });
  it('limita a sincronização à pasta e aos temas esperados',()=>{
    const id='1234567890a';
    expect(folderId('https://drive.google.com/drive/folders/'+id+'?usp=sharing')).toBe(id);
    expect(()=>folderId('https://example.test/'+id)).toThrow();
    const file={id,name:'RR_AREA_IMOVEL.csv',size:'234',md5Checksum:'a'.repeat(32)};
    const states=new Set(['RR']);
    expect(selectFiles([file,{name:'notas.csv'}],states).size).toBe(1);
    expect(()=>selectFiles([file,file],states)).toThrow();
    expect(()=>selectFiles([{...file,name:'RR_APP.csv'}],states)).toThrow();
  });
});
