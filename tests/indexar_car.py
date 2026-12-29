from pathlib import Path
import sys,tempfile,zipfile,sqlite3,argparse,datetime
sys.path.insert(0,str(Path('.car-staging/python').resolve()))
sys.path.insert(0,str(Path('scripts').resolve()))
import shapefile,pyproj,runpy
tool=runpy.run_path('scripts/indexar-car.py')
with tempfile.TemporaryDirectory() as tmp:
    base=Path(tmp)/'APP'
    with shapefile.Writer(str(base)) as writer:
        writer.field('cpf','C')
        writer.poly([[[-47.81,-15.98],[-47.81,-15.95],[-47.79,-15.95],[-47.79,-15.98],[-47.81,-15.98]]])
        writer.record('REMOVER')
    base.with_suffix('.prj').write_text(pyproj.CRS.from_epsg(4674).to_wkt())
    path=Path(tmp)/'teste.zip'
    with zipfile.ZipFile(path,'w') as archive:
        for f in Path(tmp).glob('APP.*'): archive.write(f,f.name)
    db=sqlite3.connect(':memory:')
    db.executescript('CREATE TABLE coverage(dataset TEXT PRIMARY KEY,uf TEXT,theme TEXT,date TEXT,source TEXT,count INTEGER);CREATE TABLE feature(id INTEGER PRIMARY KEY,dataset TEXT,data BLOB);CREATE VIRTUAL TABLE spatial USING rtree(id,w,e,s,n);')
    a=argparse.Namespace(file=path,uf='DF',theme='app',source='https://example.org',date=datetime.date.today(),expected=1,layer=None)
    tool['ingest'](db,a)
    assert b'REMOVER' not in tool['zlib'].decompress(db.execute('SELECT data FROM feature').fetchone()[0])
    a.expected=2
    try: tool['ingest'](db,a)
    except ValueError: pass
    else: raise AssertionError()
    assert db.execute('SELECT count(*) FROM spatial').fetchone()[0]==1
