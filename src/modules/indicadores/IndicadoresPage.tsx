import {useEffect, useMemo, useRef, useState} from 'react';
import * as echarts from 'echarts';
import cities from 'virtual:municipios';
import {regions, summarize, ufs, years} from './territorio';
import {NationalRanking} from '../atlas/NationalAtlas';

const field = 'mt-1 block w-full rounded border border-stone-300 bg-white p-3 text-base';
const box = 'bg-white border border-stone-200 p-5 space-y-4';
const title = 'font-display text-2xl font-semibold';
const fmt = (n:number|null) => n===null ? 'Indisponível' : n.toLocaleString('pt-BR');
const normalize = (s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const sorted = [...cities].sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
const labels = ['População residente','Área territorial (km²)','Estabelecimentos agropecuários','Área colhida (ha)'];

function Chart({option,label}:{option:echarts.EChartsOption;label:string}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const chart = echarts.init(ref.current!);
    chart.setOption(option);
    const observer = new ResizeObserver(()=>chart.resize());
    observer.observe(ref.current!);
    return ()=>{observer.disconnect();chart.dispose()};
  },[option]);
  return <div ref={ref} className="h-72 w-full" role="img" aria-label={label}/>;
}

export function IndicadoresPage(){
  const [region,setRegion] = useState('');
  const [uf,setUf] = useState('');
  const [code,setCode] = useState('');
  const [query,setQuery] = useState('');
  const [metric,setMetric] = useState(3);
  const [year,setYear] = useState(2023);
  const scope = useMemo(()=>summarize(sorted,region,uf),[region,uf]);
  const data = useMemo(()=>code?summarize(sorted,region,uf,code):scope,[scope,region,uf,code]);
  const matches = scope.rows.filter(c=>normalize(c.name+' '+c.uf+' '+c.code).includes(normalize(query.trim())));
  function selectState(value:string){
    if(value) setRegion(ufs.find(s=>s.sigla===value)!.regiao.nome);
    setUf(value); setCode(''); setQuery('');
  }
  function choose(value:string){
    const city = sorted.find(c=>c.code===value);
    if(city) selectState(city.uf);
    setCode(value); setQuery('');
  }
  const cards = [
    [labels[0],data.pop,2022], [labels[1],data.area,2022],
    ['Densidade (hab./km²)',data.density,2022],
    [labels[2],data.establishments,2017], [labels[3],data.pam[year-2015],year],
    ['Unidades municipais no recorte',data.rows.length,'Malha atual'],
  ] as const;
  const ranking = data.rows.map(c=>({city:c,value:[c.pop,c.area,c.farms,c.pam[year-2015]][metric]}))
    .filter(r=>r.value!==null).sort((a,b)=>b.value!-a.value!);
  const max = ranking[0]?.value||1;
  const points = data.rows.filter(c=>c.area!==null&&c.pam[year-2015]!==null);
  const groups = new Map<string,number>();
  for(const c of data.rows){
    const key = uf ? c.name : c.uf;
    if(c.area!==null) groups.set(key,(groups.get(key)||0)+c.area);
  }
  return <div className="mx-auto max-w-[1440px] px-4 py-8 space-y-6 text-[#142D28]">
    <h1 className="headline-chapter">Indicadores Territoriais</h1>
    <section className={box}>
      <div className="flex flex-wrap justify-between gap-3">
        <h2 className={title} aria-live="polite">{data.name}</h2>
        <button className="underline" onClick={()=>{setRegion('');selectState('')}}>Voltar ao Brasil</button>
      </div>
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
        <label>Região<select className={field} value={region} onChange={e=>{setRegion(e.target.value);selectState('')}}>
          <option value="">Brasil</option>{regions.map(r=><option key={r}>{r}</option>)}
        </select></label>
        <label>UF<select className={field} value={uf} onChange={e=>selectState(e.target.value)}>
          <option value="">Todas as UFs</option>{ufs.filter(s=>!region||s.regiao.nome===region).map(s=>
            <option key={s.sigla} value={s.sigla}>{s.nome}</option>)}
        </select></label>
        <label>Buscar no recorte<input type="search" placeholder="Nome ou código IBGE" className={field} value={query}
          onChange={e=>{setCode('');setQuery(e.target.value)}} onKeyDown={e=>{if(e.key==='Enter'&&matches.length===1)choose(matches[0].code)}}/></label>
        <label>Município<select className={field} value={code} onChange={e=>choose(e.target.value)}>
          <option value="">{query?matches.length+' encontrados':'Todos os municípios'}</option>
          {matches.map(c=><option key={c.code} value={c.code}>{c.name} · {c.uf}</option>)}
        </select></label>
      </div>
      <div className="flex items-center gap-3 flex-wrap">
        <label>Ano da área colhida <select className="border p-2" value={year} onChange={e=>setYear(+e.target.value)}>
          {years.map(y=><option key={y}>{y}</option>)}</select></label>
        <span className="text-sm">IBGE · {code||fmt(data.rows.length)+' unidades municipais'}</span>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-px bg-stone-200">
        {cards.map(([label,value,date])=><article className="bg-[#f6f6f0] p-5" key={label}>
          <h3>{label} · {date}</h3><strong className="block mt-2 text-2xl tabular-nums">{fmt(value)}</strong>
        </article>)}
      </div>
      <p className="text-sm">Fontes do IBGE · {[[4714,'Censo 2022'],[6753,'Censo Agropecuário 2017'],[5457,'PAM']].map(([id,name])=>
        <a key={id} className="underline mr-3" href={'https://sidra.ibge.gov.br/tabela/'+id}>{name}</a>)}</p>
      <p className="text-sm">Brasil e regiões somam as UFs. A área soma as unidades com referência em 2022 e a densidade divide a população pela área. A malha atual inclui o DF e Fernando de Noronha. Municípios criados depois da pesquisa podem ficar sem valor. A área colhida pode incluir mais de uma safra na mesma terra.</p>
    </section>
    <div className="grid lg:grid-cols-2 gap-5">
      <section className={box+' min-w-0'}>
        <h2 className={title}>Área colhida · {data.name}</h2>
        {data.pam.some(v=>v!==null)?<Chart label="Área colhida em hectares de 2015 a 2023" option={{
          tooltip:{trigger:'axis'},grid:{containLabel:true,left:8,right:15,bottom:10,top:35},
          xAxis:{type:'category',data:years.map(String)},yAxis:{type:'value',name:'ha'},
          series:[{type:'bar',data:data.pam.map((value,i)=>({value,itemStyle:{color:years[i]===year?'#007c54':'#aac4ae'}}))}]
        }}/>:<p>Série indisponível neste município.</p>}
        <details><summary>Consultar série em hectares</summary>{years.map((y,i)=><p key={y}>{y} · {fmt(data.pam[i])}</p>)}</details>
      </section>
      <section className={box+' min-w-0'}>
        <h2 className={title}>Comparação municipal</h2>
        <select className={field} aria-label="Indicador da comparação" value={metric} onChange={e=>setMetric(+e.target.value)}>
          {labels.map((l,i)=><option value={i} key={l}>{l} · {[2022,2022,2017,year][i]}</option>)}
        </select>
        <p>Com valor disponível em {ranking.length} de {data.rows.length} unidades</p>
        {ranking.slice(0,10).map(({city,value})=><button className="block w-full text-left text-sm" key={city.code} onClick={()=>choose(city.code)}>
          <span className="float-right">{fmt(value)}</span>{city.name} · {city.uf}
          <span className="block h-1 bg-[#007c54]" style={{width:100*value!/max+'%'}}/>
        </button>)}
      </section>
      {!code&&groups.size>0&&<section className={box+' min-w-0'}>
        <h2 className={title}>Distribuição territorial · km²</h2>
        <Chart label="Área por unidade territorial" option={{tooltip:{},series:[{type:'treemap',roam:false,nodeClick:false,
          breadcrumb:{show:false},color:['#004d32','#56744f','#299fc8','#344f3c'],
          data:Array.from(groups,([name,value])=>({name,value:+value.toFixed(3)}))}]}}/>
      </section>}
      {!code&&points.length>0&&<section className={box+' min-w-0'}>
        <h2 className={title}>Área territorial e colheita · {year}</h2>
        <p className="text-sm">Cada ponto representa um município com os dois valores disponíveis.</p>
        <Chart label="Área territorial em km² e área colhida em ha" option={{
          tooltip:{renderMode:'richText',formatter:'{b} · {c}'},
          grid:{containLabel:true,left:5,right:30,bottom:42},
          xAxis:{type:'value',name:'Território (km²)',nameLocation:'middle',nameGap:30},
          yAxis:{type:'value',name:'Colheita (ha)'},
          series:[{type:'scatter',symbolSize:7,color:'#007c54',data:points.map(c=>({name:c.name+' · '+c.uf,value:[c.area!,c.pam[year-2015]!]}))}]
        }}/>
      </section>}
    </div>
    <div id="ranking-car" className="scroll-mt-20">
      {code?<section className={box}><h2 className={title}>Imóveis declarados no CAR · {data.name}</h2>
        <p>{data.rows[0].car===null?'Contagem municipal indisponível neste recorte.':fmt(data.rows[0].car)+' registros no CSV do SICAR. Data de corte desconhecida.'}</p>
        <a className="underline" href={'/atlas?uf='+uf}>Consultar camadas no Atlas</a></section>
        :<NationalRanking key={region+uf} scopeRegion={region} uf={uf}/>}
    </div>
  </div>;
}
