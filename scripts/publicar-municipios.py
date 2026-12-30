"""Gera pacotes públicos por UF com geometrias, indicadores e contagens anônimas."""
from pathlib import Path
from collections import defaultdict
import json, sys
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'.car-staging/python'))
import shapefile, shapely
from shapely.geometry import shape, mapping

stage=root/'.car-staging'
cache=stage/'ibge'
out=root/'public/municipios'
out.mkdir(parents=True,exist_ok=True)
def read(p):
    return json.loads(p.read_text('utf8'))
def write(path,data):
    path.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'),allow_nan=False),encoding='utf8')
def mt():
    with shapefile.Reader(str(cache/'MT.zip')) as reader:
        rows=list(reader.iterShapeRecords())
        polygons=[shape(row.shape.__geo_interface__) for row in rows]
        simple=shapely.coverage_simplify(polygons,.004)
        result=[]
        for row,poly in zip(rows,simple):
            if poly.is_empty or not poly.is_valid:raise ValueError(row.record.CD_MUN)
            result.append(dict(type='Feature',properties={'codarea':str(row.record.CD_MUN)},
                               geometry=mapping(shapely.set_precision(poly,.00001))))
        return result

catalog=defaultdict(dict)
metrics=defaultdict(dict)
sources={}
for key in ['cities','censo','agro','pam']:
    bundle=read(cache/(key+'.json'))
    sources[key]={k:bundle[k] for k in ['date','url']}
    if key=='cities':
        for row in bundle['data']:
            catalog[row['UF-sigla']][str(row['municipio-id'])]=row['municipio-nome']
        continue
    for v in bundle['data']:
        name={'93':'pop','6318':'area','614':'density','183':'farms','216':'pam'}[v['id']]
        result,=v['resultados']
        for row in result['series']:
            code=row['localidade']['id']
            for year,value in row['serie'].items():
                try: n=float(value)
                except (ValueError,TypeError): n=0 if value=='-' else None
                metrics[code][name+year if name=='pam' else name]=n
if (stage/'municipal-car.json').exists():
    car=read(stage/'municipal-car.json')
else:
    # Refreshing IBGE from a clean checkout must preserve previously published CAR counts.
    car={}
    for path in out.glob('??.json'):
        for feature in read(path)['features']:
            props=feature['properties']
            if 'AREA_IMOVEL' in props:
                car[props['code']]={k:v for k,v in props.items() if k.isupper()}
if len(catalog)!=27:raise ValueError('UFs incompletas')
packages={}
for uf,names in catalog.items():
    bundle=read(cache/('mt-source.json' if uf=='MT' else uf+'.json'))
    features=mt() if uf=='MT' else bundle['data']['features']
    if len(features)!=len(names) or {f['properties']['codarea'] for f in features}!=names.keys():
        raise ValueError('Divergência entre malha e localidades '+uf)
    for f in features:
        code=f['properties']['codarea']
        f['properties']=dict(code=code,name=names[code],**metrics[code],**car.get(code,{}))
    packages[uf]=dict(type='FeatureCollection',features=features,sources=sources,
                      mesh={k:bundle[k] for k in ['date','url']},carMunicipalities=len(names.keys() & car.keys()))
for uf,package in packages.items():
    write(out/(uf+'.json'),package)
print(len(packages),'UFs',sum(map(len,catalog.values())),'unidades municipais',len(car),'com CSV')
