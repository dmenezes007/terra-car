"""Deriva polígonos de triagem. Mantém arquivos de origem fora da publicação."""
from pathlib import Path

import sys, io, zipfile, json, gzip
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'.car-staging/python'))
import shapefile
from shapely.geometry import shape, mapping
from shapely import make_valid, get_parts, set_precision, union_all

cache=root/'.car-staging/ambiental'
out=root/'public/ambiental'
out.mkdir(exist_ok=True)
meta=json.loads((cache/'source.json').read_text())
meta['withoutGeometry']={}
layers={'ti':[], 'integral':[], 'sustentavel':[]}

def polygons(g):
    if g.geom_type=='Polygon':yield g
    elif hasattr(g,'geoms'):
        for part in g.geoms:yield from polygons(part)

for key in ('ti','cnuc'):
    with zipfile.ZipFile(cache/(key+'.zip')) as z:
        base,=[n[:-4] for n in z.namelist() if n.lower().endswith('.shp') and 'pont' not in n.lower()]
        if 'sirgas' not in z.read(base+'.prj').decode().lower():raise ValueError('CRS inesperado')
        reader=shapefile.Reader(**{ext:io.BytesIO(z.read(base+'.'+ext)) for ext in ('shp','dbf','shx')},encodingErrors='replace',encoding='latin1' if key=='ti' else 'utf8')
        for row in reader.iterShapeRecords():
            if row.shape.shapeType==0:
                meta['withoutGeometry'][key]=meta['withoutGeometry'].get(key,0)+1
                continue
            r=row.record.as_dict()
            if key=='ti':
                layer='ti'
                props=dict(name=r['terrai_nom'],code=str(r['terrai_cod']),category=r['fase_ti'])
            else:
                layer={'Proteção Integral':'integral','Uso Sustentável':'sustentavel'}[r['grupo']]
                props=dict(name=r['nome_uc'],code=r['cd_cnuc'],category=r['categoria'],scope=r['esfera'])
            if any('\ufffd' in str(v) for v in props.values()):raise ValueError(props)
            g=shape(row.shape.__geo_interface__)
            if not g.is_valid:g=union_all(list(polygons(make_valid(g))))
            geom=set_precision(g.simplify(.0007,preserve_topology=True),.00001)
            if geom.is_empty or not geom.is_valid or geom.geom_type not in ['Polygon','MultiPolygon']:raise ValueError(props)
            layers[layer].append(dict(type='Feature',properties=props,bbox=geom.bounds,geometry=mapping(geom)))
        print(key,len(reader),flush=True)
for key,features in layers.items():
    if not features:raise ValueError(key)
    data=dict(type='FeatureCollection',features=features)
    payload=gzip.compress(json.dumps(data,separators=(',',':'),ensure_ascii=False).encode(),mtime=0)
    (out/(key+'.gz')).write_bytes(payload)
    print(key,len(features),len(payload))
meta['counts']={key:len(features) for key,features in layers.items()}
(root/'data/national/environment.json').write_text(json.dumps(meta,indent=2))
(out/'catalog.json').write_text(json.dumps(meta,indent=2))
