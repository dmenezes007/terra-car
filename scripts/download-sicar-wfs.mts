import {once} from 'node:events';
import {createHash} from 'node:crypto';
import {createWriteStream} from 'node:fs';
import {mkdir, readFile, rename, stat, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';

const [output, ...requested] = process.argv.slice(2);
const ufList = 'AC AL AM AP BA CE DF ES GO MA MG MS MT PA PB PE PI PR RJ RN RO RR RS SC SE SP TO'.split(' ');
if (!output || requested.some((uf) => !ufList.includes(uf))) {
  throw new Error('Uso: node scripts/download-sicar-wfs.mts <pasta-de-saída> [UF ...]');
}
const states = requested.length ? [...new Set(requested)].sort() : ufList;
const source = 'https://geoserver.car.gov.br/geoserver/sicar/wfs';
const folder = resolve(output);
await mkdir(folder, {recursive: true});
const collectionPath = join(folder, 'collection.json');
const metadata = await readFile(collectionPath, 'utf8').catch((error) => {
  if (error.code !== 'ENOENT') throw error;
  return null;
});
const collection = metadata ? JSON.parse(metadata) : {states, referenceDate: new Date().toISOString().slice(0, 10)};
if (JSON.stringify(collection.states) !== JSON.stringify(states)) throw new Error('Retome a coleta com a mesma lista de UFs.');
if (!metadata) await writeFile(collectionPath, JSON.stringify(collection), {flag: 'wx'});
const {referenceDate} = collection;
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
  const file = `imoveis-${uf.toLowerCase()}.ndjson`;
  const target = join(folder, file);
  const checkpoint = target + '.json';
  const saved = await readFile(checkpoint, 'utf8').catch((error) => {
    if (error.code !== 'ENOENT') throw error;
    return null;
  });
  if (saved) {
    const {dataset, bytes} = JSON.parse(saved);
    if ((await stat(target)).size !== bytes) throw new Error(`Tamanho alterado após concluir a coleta de ${uf}.`);
    datasets.push(dataset);
    console.log(uf, dataset.expectedCount, 'coleta anterior conferida');
    continue;
  }
  const inventory = await download({typeNames, resultType: 'hits'});
  const expected = Number(inventory.match(/numberMatched="(\d+)"/)?.[1]);
  if (!Number.isSafeInteger(expected)) throw new Error(`Contagem inválida para ${uf}.`);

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
        ...(previousCode ? {CQL_FILTER: `cod_imovel > '${previousCode}'`} : {}),
        propertyName: 'geo_area_imovel,cod_imovel,status_imovel,municipio',
      }));
      if (!Array.isArray(payload.features) || payload.features.length === 0) throw new Error(`Resposta incompleta do WFS para ${uf}: ${written} de ${expected}.`);
      for (const feature of payload.features) {
        const {cod_imovel, status_imovel, municipio} = feature.properties ?? {};
        if (typeof cod_imovel !== 'string' || !/^[A-Z]{2}-\d{7}-[A-Z0-9.-]+$/i.test(cod_imovel) || cod_imovel === previousCode ||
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
    await rename(temporary, target);
  } catch (error) {
    stream.destroy();
    throw error;
  }
  const dataset = {
    uf, theme: 'imoveis', file,
    sourceUrl: url({typeNames, resultType: 'hits'}),
    fields: {publicId: 'cod_imovel', status: 'status_imovel', municipality: 'municipio'},
    expectedCount: expected,
  };
  await writeFile(checkpoint + '.partial', JSON.stringify({dataset, bytes: (await stat(target)).size}));
  await rename(checkpoint + '.partial', checkpoint);
  datasets.push(dataset);
  console.log(uf, written, {otherUfCodes});
}

const scope = states.length === ufList.length ? 'br' : states.length === 1 ? states[0].toLowerCase() :
  createHash('sha256').update(states.join(',')).digest('hex').slice(0, 12);
const edition = `sicar-wfs-coleta-${referenceDate}-${scope}`;
const manifest = join(folder, 'manifest.json');
await writeFile(manifest + '.partial', JSON.stringify({id: edition, referenceDate, datasets}, null, 2) + '\n');
await rename(manifest + '.partial', manifest);
