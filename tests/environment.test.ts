import {it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import catalog from '../data/national/environment.json';
import {keys,contacts,sanitize,type PolygonFeature} from '../src/modules/atlas/environment';

const ring=(a:number,b:number)=>[[-50+a,-10+a],[-50+b,-10+a],[-50+b,-10+b],[-50+a,-10+b],[-50+a,-10+a]];
function area(a:number,b:number):PolygonFeature{
  return {type:'Feature',properties:{cpf:'excluir',NOM_TEMA:'APP'},geometry:{type:'Polygon',coordinates:[ring(a,b)]}};
}
it('respeita furos e inclui contatos de borda',()=>{
  const polygon=area(0,6);
  polygon.geometry.coordinates.push(ring(1,5).reverse() as never);
  expect(contacts(polygon,[area(2,3),area(6,7),area(7,8)])).toEqual([area(6,7)]);
});
it('limita os atributos do ZIP e recusa coordenadas inválidas',()=>{
  expect(sanitize(area(1,2)).properties).toEqual({nom_tema:'APP'});
  expect(()=>sanitize(area(50,60))).toThrow();
});
it('confere todas as camadas com o catálogo público',()=>{
  for(const key of keys){
    const data=JSON.parse(gunzipSync(readFileSync('public/ambiental/'+key+'.gz')).toString());
    expect(data.features).toHaveLength(catalog.counts[key]);
    expect(data.features.every((f:PolygonFeature)=>f.bbox?.length===4&&f.properties?.name)).toBe(true);
  }
});
