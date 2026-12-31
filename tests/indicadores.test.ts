import {expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import {summarize,regions,ufs,City} from '../src/modules/indicadores/territorio';

const cities:City[] = ufs.flatMap(({sigla})=>JSON.parse(readFileSync('public/municipios/'+sigla+'.json','utf8'))
  .features.map(({properties:p}:any)=>({...p,uf:sigla,area:p.area??null,pop:p.pop??null,farms:p.farms??null,
    pam:Array.from({length:9},(_,i)=>p['pam'+(2015+i)])})));

it('reconcilia os recortes do IBGE',()=>{
  const br=summarize(cities);
  expect(br.rows).toHaveLength(5571);
  expect(br.pop).toBe(203080756);
  expect(br.establishments).toBe(5073324);
  expect(br.pam[8]).toBe(95730443);
  expect(regions.reduce((n,r)=>n+summarize(cities,r).pop!,0)).toBe(br.pop);
  for(const s of ufs){
    const state=summarize(cities,s.regiao.nome,s.sigla);
    expect(state.rows.length).toBeGreaterThan(0);
    expect(state.pop).toBe(state.rows.reduce((n,c)=>n+(c.pop??0),0));
  }
});
it('consulta por código sem transformar ausência em zero',()=>{
  expect(summarize(cities,'Norte','AC','1200013').pam[8]).toBe(3883);
  const mt=summarize(cities,'Centro-Oeste','MT','5101837');
  expect(mt.pop).toBeNull();
  expect(mt.density).toBeNull();
  expect(mt.pam[8]).toBeNull();
});
