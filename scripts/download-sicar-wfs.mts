import {once} from 'node:events';
import {createHash} from 'node:crypto';
import {createWriteStream} from 'node:fs';
import {mkdir, rename, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';

const [output, ...requested] = process.argv.slice(2);
const ufList = 'AC AL AM AP BA CE DF ES GO MA MG MS MT PA PB PE PI PR RJ RN RO RR RS SC SE SP TO'.split(' ');
if (!output || requested.some((uf) => !ufList.includes(uf))) {
  throw new Error('Uso: node scripts/download-sicar-wfs.mts <pasta-de-saída> [UF ...]');
}
const states = requested.length ? [...new Set(requested)].sort() : ufList;
const source = 'https://geoserver.car.gov.br/geoserver/sicar/wfs';
const referenceDate = new Date().toISOString().slice(0, 10);
const folder = resolve(output);
await mkdir(folder, {recursive: true});
const datasets = [];

function url(params: Record<string, string>) {
  return source + '?' + new URLSearchParams({service: 'WFS', version: '2.0.0', request: 'GetFeature', ...params});
}

async function download(params: Record<string, string>) {
  const target = url(params);
  for (let retry = 0; ; retry++) {
    try {
      const response = await fetch(target, {signal: AbortSignal.timeout(60000)});
      if (response.ok) return await response.text();
      if (response.status < 500 && response.status !== 429) throw new Error(`WFS HTTP ${response.status}`, {cause: 'permanent'});
    } catch (error) {
      if (retry >= 3 || (error instanceof Error && error.cause === 'permanent')) throw error;
    }
    if (retry >= 3) throw new Error('O WFS não respondeu após quatro tentativas.');
    await new Promise((done) => setTimeout(done, 1000 * 2 ** retry));
  }
}

for (const uf of states) {
  const typeNames = 'sicar:sicar_imoveis_' + uf.toLowerCase();
  const inventory = await download({typeNames, resultType: 'hits'});
  const expected = Number(inventory.match(/numberMatched="(\d+)"/)?.[1]);
  if (!Number.isSafeInteger(expected)) throw new Error(`Contagem inválida para ${uf}.`);

  const file = `imoveis-${uf.toLowerCase()}.ndjson`;
  const temporary = join(folder, file + '.partial');
  const stream = createWriteStream(temporary);
  await once(stream, 'open');
  let written = 0;
  let otherUfCodes = 0;
  let previousCode = '';
  try {
    while (written < expected) {
      const payload = JSON.parse(await download({
        typeNames,
        outputFormat: 'application/json',
        srsName: 'EPSG:4326',
        sortBy: 'cod_imovel A',
        count: '2000',
        startIndex: String(written),
        propertyName: 'geo_area_imovel,cod_imovel,status_imovel,municipio',
      }));
      if (!Array.isArray(payload.features) || payload.features.length === 0) throw new Error(`Resposta incompleta do WFS para ${uf}: ${written} de ${expected}.`);
      for (const feature of payload.features) {
        const {cod_imovel, status_imovel, municipio} = feature.properties ?? {};
        if (typeof cod_imovel !== 'string' || !/^[A-Z]{2}-\d{7}-/.test(cod_imovel) || cod_imovel === previousCode ||
            !['Polygon', 'MultiPolygon'].includes(feature.geometry?.type)) {
          throw new Error(`Registro inválido ou duplicado em ${uf}, posição ${written}.`);
        }
        if (!cod_imovel.startsWith(uf + '-')) otherUfCodes++;
        previousCode = cod_imovel;
        if (!stream.write(JSON.stringify({
          type: 'Feature',
          geometry: feature.geometry,
          properties: {cod_imovel, status_imovel, municipio},
        }) + '\n')) await once(stream, 'drain');
        written++;
      }
    }
    const finalCount = await download({typeNames, resultType: 'hits'});
    if (written !== expected || Number(finalCount.match(/numberMatched="(\d+)"/)?.[1]) !== expected) {
      throw new Error(`A contagem de ${uf} mudou durante a extração. Repita a coleta.`);
    }
    stream.end();
    await once(stream, 'close');
    await rename(temporary, join(folder, file));
  } catch (error) {
    stream.destroy();
    throw error;
  }
  datasets.push({
    uf, theme: 'imoveis', file,
    sourceUrl: url({typeNames, resultType: 'hits'}),
    fields: {publicId: 'cod_imovel', status: 'status_imovel', municipality: 'municipio'},
    expectedCount: expected,
  });
  console.log(uf, written, {otherUfCodes});
}

const scope = states.length === ufList.length ? 'br' : states.length === 1 ? states[0].toLowerCase() :
  createHash('sha256').update(states.join(',')).digest('hex').slice(0, 12);
const edition = `sicar-wfs-coleta-${referenceDate}-${scope}`;
await writeFile(join(folder, 'manifest.json'), JSON.stringify({id: edition, referenceDate, datasets}, null, 2) + '\n', {flag: 'wx'});
