"""Audita CSVs estaduais do SICAR, preservando os originais e a precisão decimal."""
import csv, json, hashlib, re, sqlite3, os, tempfile
from pathlib import Path
from collections import Counter
from decimal import Decimal, InvalidOperation
ROOT=Path(__file__).resolve().parents[1]
folder=Path(os.environ.get('SICAR_CSV_DIR', ROOT/'geosservicos'))
out=ROOT/'.car-staging'
out.mkdir(exist_ok=True)
kinds=['AREA_IMOVEL','APP','AREA_CONSOLIDADA','AREA_POUSIO','HIDROGRAFIA','RESERVA_LEGAL','SERVIDAO_ADMINISTRATIVA','USO_RESTRITO','VEGETACAO_NATIVA']
states={r['uf'] for r in json.loads((ROOT/'data/national/inventory.json').read_text())['rows']}
seen={}
files={}
audit=[]
for p in sorted(folder.glob('*.csv'),key=lambda p:(len(p.name),p.name)):
    name=re.sub(r'\s*\(\d+\)$','',p.stem).upper()
    uf,_,kind=name.partition('_')
    with p.open('rb') as stream: digest=hashlib.file_digest(stream,'sha256').hexdigest()
    if digest in seen:
        audit.append(dict(file=p.name,duplicate=seen[digest],sha256=digest))
        continue
    if kind not in kinds or uf not in states:
        audit.append(dict(file=p.name,unknown=True,sha256=digest))
        continue
    if (uf,kind) in files:raise ValueError('Duas versões diferentes de '+name)
    files[uf,kind]=(p,digest)
    seen[digest]=p.name
if not files:raise ValueError('Nenhum CSV estadual reconhecido')
fd,path=tempfile.mkstemp(dir=out,suffix='.sqlite',prefix='import-')
os.close(fd)
tmp=Path(path)
db=sqlite3.connect(tmp)
db.executescript("""
CREATE TABLE property(id INTEGER PRIMARY KEY,uf TEXT,code TEXT,city TEXT,status TEXT,area TEXT);
CREATE TABLE theme(id INTEGER PRIMARY KEY,kind TEXT,label TEXT);
CREATE TABLE item(property INTEGER,theme INTEGER,area TEXT);
CREATE TABLE report(uf TEXT,kind TEXT,records INTEGER,properties INTEGER,unmatched INTEGER,invalid INTEGER,PRIMARY KEY(uf,kind));
""")
labels={}
seq=0
for uf in sorted(set(k[0] for k in files)):
    ids={}
    for kind in kinds:
        if (uf,kind) not in files:
            audit.append(dict(uf=uf,kind=kind,missing=True))
            continue
        p,digest=files[uf,kind]
        codes=set()
        counts=Counter()
        categories=Counter()
        batch=[]
        with p.open(encoding='utf-8-sig',newline='') as f:
            rows=csv.reader(f,delimiter=';')
            header=next(rows)
            positions=[header.index(x) for x in ['cod_imovel','cod_estado','municipio','nom_tema','ind_status','num_area']]
            for row in rows:
                counts['records']+=1
                if len(row)!=len(header):
                    counts['invalid']+=1
                    continue
                code,state,city,label,status,area=(row[i].strip() for i in positions)
                if not code or state!=uf or not label:
                    counts['key_or_uf']+=1
                    counts['invalid']+=1
                    continue
                if not code.startswith(uf+'-'):counts['prefix']+=1
                try:
                    value=Decimal(area.replace(',','.'))
                    if not value.is_finite() or value<0:raise InvalidOperation
                except InvalidOperation:
                    counts['area_invalid']+=1
                    counts['invalid']+=1
                    continue
                categories[label]+=1
                codes.add(code)
                if kind=='AREA_IMOVEL':
                    if code in ids:
                        counts['repeated_property']+=1
                        continue
                    seq+=1
                    ids[code]=seq
                    batch.append((seq,uf,code,city,status,str(value)))
                elif code in ids:
                    key=(kind,label)
                    if key not in labels: labels[key]=len(labels)+1
                    batch.append((ids[code],labels[key],str(value)))
                else:
                    counts['unmatched']+=1
                if len(batch)>=5000:
                    db.executemany('INSERT INTO property VALUES(?,?,?,?,?,?)' if kind=='AREA_IMOVEL' else 'INSERT INTO item VALUES(?,?,?)',batch)
                    batch.clear()
        if batch:db.executemany('INSERT INTO property VALUES(?,?,?,?,?,?)' if kind=='AREA_IMOVEL' else 'INSERT INTO item VALUES(?,?,?)',batch)
        counts['properties']=len(codes)
        counts['unmatched_codes']=len(codes-ids.keys())
        db.execute('INSERT INTO report VALUES(?,?,?,?,?,?)',(uf,kind,counts['records'],len(codes),counts['unmatched'],counts['invalid']))
        audit.append(dict(file=p.name,uf=uf,kind=kind,sha256=digest,categories=dict(categories),**counts))
    db.commit()
    print(uf,len(ids),flush=True)
db.executemany('INSERT INTO theme VALUES(?,?,?)',[(i,k,v) for (k,v),i in labels.items()])
db.executescript('CREATE UNIQUE INDEX by_code ON property(uf,code); CREATE INDEX by_property ON item(property);')
assert db.execute('PRAGMA quick_check').fetchone()[0]=='ok'
db.close()
os.replace(tmp,out/'attributes.sqlite')
(out/'auditoria-csv.json').write_text(json.dumps(audit,ensure_ascii=False,indent=2),encoding='utf8')
with (out/'auditoria-csv.csv').open('w',encoding='utf-8-sig',newline='') as f:
    fields='uf kind file records properties invalid unmatched unmatched_codes prefix repeated_property area_invalid missing duplicate sha256'.split()
    writer=csv.DictWriter(f,fields,delimiter=';',extrasaction='ignore')
    writer.writeheader()
    for r in audit:writer.writerow({k:r.get(k,0 if k in fields[3:11] else '') for k in fields})

