import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import express from 'express';
import {resolve} from 'node:path';
import {createApp} from '../server/app.ts';
import AxeBuilder from '@axe-core/playwright';
const app=createApp();
app.use(express.static('dist'));
app.get('*',(_,res)=>res.sendFile(resolve('dist/index.html')));
const server=app.listen(0,'127.0.0.1');
await new Promise(ok=>server.once('listening',ok));
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
  const catalog=await (await fetch(origin+'/api/v1/national/catalog')).json();
  assert.equal(catalog.rows.length,27);
  let total=0; const links={};
  for(const {uf,example:[x,y]} of catalog.rows){
    const bbox=[x-.01,y-.01,x+.01,y+.01].map(v=>v.toFixed(5)).join(',');
    const r=await fetch(origin+'/api/v1/national/features?uf='+uf+'&bbox='+bbox);
    const page=await r.json();
    assert.ok(page.features?.length,uf);
    assert.match(page.origin,/local/);
    total+=page.features.length;
    if(catalog.tables.some(t=>t.uf===uf))links[uf]=[page.features.filter(f=>f.properties.csvThemes).length,page.features.length];
  }
  console.log('27 UFs',total,links);
  browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
  for(const width of [1366,390]){
    const context=await browser.newContext({viewport:{width,height:844},reducedMotion:'reduce'});
    const page=await context.newPage();
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(12000); page.on('requestfailed',r=>console.log(r.url().slice(0,60),r.failure()?.errorText));page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,120))});
    await page.goto(origin+'/indicadores',{waitUntil:'domcontentloaded'});
    await page.locator('#ranking-car select').selectOption({label:'Nordeste'});
    assert.equal(await page.locator('#ranking-car a').count(),9);
    await page.locator('#ranking-car a[href*="uf=PE"]').click();
    await page.getByText('GeoJSON da página').waitFor();
    const panel=page.locator('#nacional');
    const file=page.waitForEvent('download');
    await panel.getByText('GeoJSON da página').click();
    assert.match((await file).suggestedFilename(),/^PE-/);
    if(catalog.tables.some(t=>t.uf==='AC')){
      await panel.getByLabel('Unidade federativa').selectOption('AC');
      await panel.getByText('Ver exemplo').click();
      await panel.getByText('Áreas declaradas · CSV').first().click();
      await panel.getByText(/Imóvel ·/).first().waitFor();
    }
    await panel.getByLabel('Mapa de registros por UF').check();
    const image=page.waitForResponse(r=>r.url().includes('terrabrasilis.dpi.inpe.br')&&r.status()===200);
    await panel.getByLabel('Biomas').check();
    assert.match((await image).headers()['content-type'],/image\/png/);
    const audit=await new AxeBuilder({page}).include('#nacional').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
    console.log(width,errors,audit.violations.map(v=>v.id),await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth));
    assert.deepEqual(errors,[]);
    assert.equal(audit.violations.length,0);
    await context.close();
  }
}finally{await browser?.close();server.close()}


