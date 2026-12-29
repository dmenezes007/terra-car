import { chromium } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import express from 'express';
import assert from 'node:assert/strict';
import {createApp} from '../server/app.ts';
import {resolve} from 'node:path';
const app=createApp();
app.use(express.static('dist'));
app.get('*',(_,res)=>res.sendFile(resolve('dist/index.html')));
const server=app.listen(0,'127.0.0.1');
await new Promise(ok=>server.once('listening',ok));
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try {
  const api=async(path,body)=>{
    const r=await fetch(origin+'/api/v1/car/'+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{});
    assert.equal(r.status,200,path+' HTTP '+r.status);
    return r;
  };
  console.log(await (await api('readiness')).json());
  const {snapshots}=await (await api('catalog')).json();
  const snapshot=snapshots.find(s=>s.coverage.some(c=>c.uf==='DF'&&c.theme==='imoveis')).id;
  const bounds=[-47.81,-15.98,-47.79,-15.95];
  const [w,s,e,n]=bounds;
  const q={snapshot,theme:'imoveis',area:{type:'Polygon',coordinates:[[[w,s],[e,s],[e,n],[w,n],[w,s]]]}};
  const first=await (await api('query',q)).json();
  const geo=await (await api('export',q)).json();
  assert.ok(first.items.length && geo.features.length>=first.items.length);
  const excel=Buffer.from(await (await api('export',{...q,format:'xlsx'})).arrayBuffer());
  assert.equal(excel.subarray(0,2).toString(),'PK');
  console.log('GeoJSON',geo.features.length,'XLSX bytes',excel.length);
  const tile=await api('tiles/'+snapshot+'/imoveis/8/94/139.mvt');
  const size=(await tile.arrayBuffer()).byteLength; assert.ok(size>0); console.log('MVT bytes',size);
  const times=[];
  const start=performance.now();
  await Promise.all(Array.from({length:4},async()=>{
    for(let i=0;i<6;i++){
      const t=performance.now();
      const r=await (await api('query',q)).json();
      assert.deepEqual(r.items,first.items);
      times.push(Math.round(performance.now()-t));
    }
  }));
  console.log('24 consultas, concorrência 4, p95 ms',times.sort((a,b)=>a-b)[22],'total ms', Math.round(performance.now()-start));
  browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'});
  for(const width of [1366,390]){
    const context=await browser.newContext({viewport:{width,height:844},isMobile:width===390,hasTouch:width===390,reducedMotion:'reduce'});
    const page=await context.newPage();
    page.setDefaultTimeout(15000);
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    for(const route of ['/','/consulta','/atlas','/monitor','/evidencias','/indicadores','/evolucao','/narrativas','/saber','/dados','/metodologia','/transparencia','/sobre','/acessibilidade','/privacidade']){
      await page.goto(origin+route,{waitUntil:'domcontentloaded'});
      await page.waitForSelector('h1,h2');
      if(route==='/consulta'){
        const file=page.waitForEvent('download');
        await page.getByRole('button',{name:/^xlsx$/i}).click();
        assert.match((await file).suggestedFilename(),/xlsx$/);
      }
      if(route==='/atlas'){
        await page.locator('#car summary').filter({hasText:'coordenadas'}).click();
        for(const [i,name] of ['Oeste','Sul','Leste','Norte'].entries()) await page.locator('#car input[name='+name+']').fill(String(bounds[i]));
        await page.getByText('Aplicar limites',{exact:true}).click();
        const response=page.waitForResponse(r=>r.url().endsWith('/car/query'));
        await page.getByText('Consultar seleção',{exact:true}).click();
        assert.equal((await response).status(),200);
        const dl=page.waitForEvent('download');
        await page.locator('#car').getByText('Exportar XLSX').click();
        assert.match((await dl).suggestedFilename(),/xlsx$/);
      }
      const issues=(await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()).violations;
      const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
      if(issues.length || overflow) {
        console.error(width,route,overflow,issues.map(i=>[i.id,i.nodes[0].target]));
        process.exitCode=1;
      }
    }
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
    await page.reload({waitUntil:'domcontentloaded'});
    await context.setOffline(true);
    await page.goto(origin+'/consulta',{waitUntil:'domcontentloaded'});
    await page.waitForSelector('h1');
    console.log('Offline',width,await page.locator('h1').first().textContent(),'errors',errors.slice(0,2));
    assert.deepEqual(errors, []); await context.close();
  }
} finally {await browser?.close();server.close();}


