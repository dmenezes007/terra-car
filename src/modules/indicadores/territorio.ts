import states from '../../../data/official/ibge_ufs.json';
import population from '../../../data/official/ibge_uf_pop_2022.json';
import farms from '../../../data/official/ibge_uf_censo_agro_2017.json';
import harvest from '../../../data/official/ibge_uf_pam_area_2015_2023.json';

type Value = number | null;
export interface City {
  code: string; name: string; uf: string;
  pop: Value; farms: Value; area: Value; car: Value; pam: Value[];
}
export const years = Array.from({length:9}, (_, i) => 2015+i);
export const regions = [...new Set(states.map(s=>s.regiao.nome))].sort();
export const ufs = states.sort((a,b)=>a.nome.localeCompare(b.nome,'pt-BR'));
type Series = {localidade:{id:string}; serie:Record<string,string>}[];
function read(series:Series, id:number, year:number) {
  const raw = series.find(s=>s.localidade.id===String(id))?.serie[year];
  return raw === '-' ? 0 : raw && Number.isFinite(Number(raw)) ? Number(raw) : null;
}
function sum(values:Value[]) {
  if (!values.length || values.includes(null)) return null;
  return values.reduce<number>((a,b)=>a+(b??0),0);
}
export function summarize(cities:City[], region='', uf='', code='') {
  const units = ufs.filter(s=>(!region||s.regiao.nome===region)&&(!uf||s.sigla===uf));
  const included = new Set(units.map(s=>s.sigla));
  const rows = cities.filter(c=>included.has(c.uf)&&(!code||c.code===code));
  const city = code ? rows[0] : undefined;
  const total = (series:Series, year:number)=>sum(units.map(s=>read(series,s.id,year)));
  const pop = city ? city.pop : total(population[0].resultados[0].series,2022);
  const area = city ? city.area : sum(rows.filter(c=>c.area!==null).map(c=>c.area));
  const pam = city ? city.pam : years.map(y=>total(harvest[0].resultados[0].series,y));
  const establishments = city ? city.farms : total(farms[0].resultados[0].series,2017);
  return {rows, pop, area, pam, establishments, density: area && pop!==null ? pop/area : null,
    name: city ? city.name+' · '+city.uf : uf ? units[0].nome : region||'Brasil'};
}
