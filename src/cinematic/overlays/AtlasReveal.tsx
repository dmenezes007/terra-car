import React, { useEffect, useRef } from 'react';
import states from '../../../data/official/ibge_br_uf_malha.geojson?raw';
import towns from '../../../data/official/ibge_rj_mun_malha.geojson?raw';

type Ring = [number,number][];
type Shape = {type:'Polygon',coordinates:Ring[]} | {type:'MultiPolygon',coordinates:Ring[][]};

function boundaries(raw:string) {
  return JSON.parse(raw).features.map(({geometry,properties}:{geometry:Shape,properties:{codarea:string}}) => {
    const path = new Path2D();
    const polygons = geometry.type==='Polygon' ? [geometry.coordinates] : geometry.coordinates;
    for(const polygon of polygons) for(const ring of polygon){
      ring.forEach(([lon,lat],i)=>i ? path.lineTo(lon,-lat) : path.moveTo(lon,-lat));
      path.closePath();
    }
    return { path, code:properties.codarea };
  }) as {path:Path2D,code:string}[];
}

export function AtlasReveal({progress}:{progress:number}){
  const ref=useRef<HTMLCanvasElement>(null);
  const maps=useRef<ReturnType<typeof boundaries>[] | null>(null);
  useEffect(()=>{
    const canvas=ref.current;
    const ctx=canvas?.getContext('2d');
    if(!canvas || !ctx) return;
    const [uf,municipios]=maps.current ??= [boundaries(states),boundaries(towns)];
    function draw(){
      if(!canvas || !ctx) return;
      const w=canvas.clientWidth,h=canvas.clientHeight;
      const dpr=Math.min(2,devicePixelRatio);
      canvas.width=w*dpr;
      canvas.height=h*dpr;
      const portrait=w<h;
      const t=Math.min(1,Math.max(0,(progress-.845)/.115));
      const k=t*t*(3-2*t);
      const scale=Math.min(w*(portrait?.9:.48),h*(portrait?.37:.68))/(7*Math.pow(6,k));
      ctx.setTransform(dpr,0,0,dpr,0,0);
      ctx.translate(w*(portrait?.5:.73),h*(portrait?.32:.51));
      ctx.scale(scale,scale);
      ctx.translate(42.6+12*k,-21.9+7.7*k);
      ctx.lineJoin='round';
      ctx.lineWidth=1/scale;
      for(const {path,code} of uf){
        ctx.fillStyle=code==='33'?'#b9e966':'#23755f';
        ctx.strokeStyle='#a3debd';
        ctx.fill(path,'evenodd');
        ctx.stroke(path);
      }
      ctx.globalAlpha=1-k;
      ctx.strokeStyle='#214a3e';
      for(const {path} of municipios) ctx.stroke(path);
    }
    draw();
    window.addEventListener('resize',draw);
    return ()=>window.removeEventListener('resize',draw);
  },[progress]);
  return <div className="absolute inset-0 bg-[#0a3436]" style={{opacity:Math.min(1,(progress-.8)/.043)}}>
    <canvas ref={ref} className="w-full h-full" role="img"
      aria-label="Malhas do IBGE dos municípios do Rio de Janeiro e das unidades da Federação"/>
    <span className="absolute top-[15%] sm:top-auto sm:bottom-20 lg:bottom-9 right-[6%] text-xs tracking-widest text-white">
      IBGE · {progress<.89?'RIO DE JANEIRO':'BRASIL'}
    </span>
  </div>;
}
