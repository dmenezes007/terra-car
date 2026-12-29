"""Índice local de distribuições públicas do CAR. Nunca copia a tabela de atributos."""
import argparse, datetime, json, sqlite3, sys, zlib, zipfile
from pathlib import Path
from contextlib import ExitStack
from urllib.parse import urlparse
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'.car-staging/python'))
import shapefile
from pyproj import Transformer
from shapely.geometry import shape, mapping, box
from shapely.ops import transform
from shapely import make_valid, union_all, get_parts

regions = {r['uf']:r['bounds'] for r in json.loads((ROOT/'data/national/inventory.json').read_text())['rows']}
themes = json.loads((ROOT/'data/national/themes.json').read_text(encoding='utf8'))

def geometries(file, stack, layer):
    if file.suffix.lower() == '.zip':
        archive = stack.enter_context(zipfile.ZipFile(file))
        names = {n.lower():n for n in archive.namelist()}
        options = [n for n in names if n.endswith('.shp') and (not layer or Path(n).stem==layer.lower())]
        if len(options)!=1:
            raise ValueError('Selecione uma camada .shp com --layer. Opções: '+str(options))
        base = options[0][:-4]
        projection = archive.read(names[base+'.prj']).decode('utf-8-sig')
        project = Transformer.from_crs(projection,4326,always_xy=True).transform
        reader = shapefile.Reader(shp=stack.enter_context(archive.open(names[base+'.shp'])))
        for geom in reader.iterShapes():
            yield transform(project,shape(geom.__geo_interface__)), {}
    else:
        for line in stack.enter_context(file.open(encoding='utf-8-sig')):
            if line.strip():
                item = json.loads(line)
                yield shape(item['geometry']), item.get('properties') or {}

def ingest(db,a):
    if urlparse(a.source).scheme!='https' or not urlparse(a.source).hostname:
        raise ValueError('Informe a URL pública HTTPS')
    w,s,e,n=regions[a.uf]
    extent=box(w-0.2,s-0.2,e+0.2,n+0.2)
    with db, ExitStack() as stack:
        dataset=a.uf+'/'+a.theme
        db.execute('DELETE FROM spatial WHERE id IN (SELECT id FROM feature WHERE dataset=?)',(dataset,))
        db.execute('DELETE FROM feature WHERE dataset=?',(dataset,))
        count=0
        for geom,attrs in geometries(a.file,stack,a.layer):
            if not geom.is_valid:
                repaired=make_valid(geom)
                geom=union_all([p for p in get_parts(repaired) if p.geom_type.endswith('Polygon')]) if geom.geom_type.endswith('Polygon') else repaired
            if geom.is_empty or not extent.intersects(geom) or not box(-180,-85,180,85).covers(geom):
                raise ValueError(f'Geometria fora da UF ou vazia na linha {count+1}')
            if geom.geom_type not in ('Polygon','MultiPolygon','Point','MultiPoint','LineString','MultiLineString'):
                raise ValueError(f'Geometria incompatível na linha {count+1}')
            props={k:attrs[k] for k in ('municipio','status_imovel','cod_imovel') if isinstance(attrs.get(k),str)}
            blob=zlib.compress(json.dumps(dict(type='Feature',geometry=mapping(geom),properties=props),separators=(',',':'),allow_nan=False).encode())
            key=db.execute('INSERT INTO feature(dataset,data) VALUES(?,?)',(dataset,blob)).lastrowid
            x,y,X,Y=geom.bounds
            db.execute('INSERT INTO spatial VALUES(?,?,?,?,?)',(key,x,X,y,Y))
            count+=1
        if not count or (a.expected is not None and count!=a.expected): raise ValueError(f'Contagem divergente: {count}')
        db.execute('INSERT OR REPLACE INTO coverage VALUES(?,?,?,?,?,?)',(dataset,a.uf,a.theme,a.date.isoformat(),a.source,count))
        print(dataset,count)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('file',type=Path)
    parser.add_argument('uf',choices=regions,nargs='?')
    parser.add_argument('theme',choices=themes,nargs='?')
    parser.add_argument('--source')
    parser.add_argument('--date',type=datetime.date.fromisoformat)
    parser.add_argument('--expected',type=int)
    parser.add_argument('--layer')
    args=parser.parse_args()
    path=ROOT/'.car-staging/national.sqlite'
    path.parent.mkdir(exist_ok=True)
    db=sqlite3.connect(path)
    db.executescript("""
    CREATE TABLE IF NOT EXISTS coverage(dataset TEXT PRIMARY KEY,uf TEXT,theme TEXT,date TEXT,source TEXT,count INTEGER);
    CREATE TABLE IF NOT EXISTS feature(id INTEGER PRIMARY KEY,dataset TEXT,data BLOB);
    CREATE INDEX IF NOT EXISTS by_dataset ON feature(dataset);
    CREATE VIRTUAL TABLE IF NOT EXISTS spatial USING rtree(id,w,e,s,n);
    """)
    if args.uf:
        if not args.theme or not args.date or not args.source:
            parser.error('Informe tema, --date e --source')
        ingest(db,args)
    else:
        manifest=json.loads(args.file.read_text(encoding='utf-8-sig'))
        tasks=[]
        keys=set()
        for row in manifest['datasets']:
            uf,theme=row['uf'],row['theme']
            if uf not in regions or theme not in themes or (uf,theme) in keys:
                raise ValueError('UF/tema inválido ou duplicado')
            keys.add((uf,theme))
            file=(args.file.parent/row['file']).resolve()
            if not file.is_relative_to(args.file.parent.resolve()) or not file.is_file():
                raise ValueError('Arquivo ausente ou fora do diretório do manifesto')
            tasks.append(argparse.Namespace(uf=uf,theme=theme,file=file,source=row['sourceUrl'],
                date=datetime.date.fromisoformat(manifest['referenceDate']),
                layer=row.get('layer'),expected=row.get('expectedCount')))
        for task in tasks:
            ingest(db,task)
    db.close()
