"""Reconhece pacotes do SICAR em .car-staging/entrada. Não extrai caminhos externos."""
from pathlib import Path
import re, json, sys, zipfile, shutil, hashlib, datetime, unicodedata, subprocess
root=Path(__file__).resolve().parents[1]
folder=root/'.car-staging/entrada'
folder.mkdir(parents=True,exist_ok=True)
ufs={r['uf'] for r in json.loads((root/'data/national/inventory.json').read_text())['rows']}
aliases={'AREA_IMOVEL':'imoveis','IMOVEIS':'imoveis','APP':'app','AREA_PRESERVACAO_PERMANENTE':'app',
    'RESERVA_LEGAL':'reserva-legal','VEGETACAO_NATIVA':'vegetacao-nativa','REMANESCENTE_VEGETACAO_NATIVA':'vegetacao-nativa',
    'AREA_CONSOLIDADA':'area-consolidada','USO_RESTRITO':'uso-restrito','AREA_USO_RESTRITO':'uso-restrito',
    'HIDROGRAFIA':'hidrografia','NASCENTE':'nascentes','NASCENTES':'nascentes','SERVIDAO_ADMINISTRATIVA':'servidao',
    'AREA_POUSIO':'pousio','POUSIO':'pousio','BANHADO':'banhado','VEREDA':'vereda','MANGUEZAL':'manguezal',
    'RESTINGA':'restinga','DECLIVIDADE':'declividade','BORDA_CHAPADA':'borda-chapada','TOPO_MORRO':'topo-morro'}
def tokens(name):
    clean=unicodedata.normalize('NFKD',name).encode('ascii','ignore').decode().upper()
    return re.sub('[^A-Z0-9]+','_',clean).strip('_')
def scan(path,context):
    with zipfile.ZipFile(path) as archive:
        for entry in archive.infolist():
            if entry.is_dir():continue
            ext=Path(entry.filename).suffix.lower()
            if ext=='.zip' and path.parent==folder:
                if not entry.compress_size or entry.file_size>entry.compress_size*200 or entry.file_size+2**30>shutil.disk_usage(folder).free:
                    raise ValueError('Confira o tamanho do ZIP interno.')
                dest=folder/'pacotes'
                dest.mkdir(exist_ok=True)
                name=hashlib.sha256((path.name+entry.filename+str(entry.CRC)).encode()).hexdigest()+'.zip'
                child=dest/name
                if not child.exists():
                    with archive.open(entry) as f, child.with_suffix('.tmp').open('wb') as out:
                        shutil.copyfileobj(f,out)
                    child.with_suffix('.tmp').replace(child)
                yield from scan(child,context+'_'+entry.filename)
            if ext!='.shp':continue
            token=tokens(context+'_'+entry.filename)
            states=ufs.intersection(token.split('_'))
            layer=Path(entry.filename).stem
            theme=next((aliases[k] for k in sorted(aliases,key=len,reverse=True) if '_'+k+'_' in '_'+token+'_'),None)
            if len(states)!=1 or not theme:
                print('Classificação manual necessária:',context,layer)
                continue
            yield dict(uf=next(iter(states)),theme=theme,layer=layer,file=path.relative_to(folder).as_posix(),sourceUrl='https://consulta.car.gov.br/geoservices')
if __name__=='__main__':
    if len(sys.argv)<2:raise SystemExit('Informe a data de referência AAAA-MM-DD.')
    date=datetime.date.fromisoformat(sys.argv[1])
    items=[d for f in folder.glob('*.zip') for d in scan(f,f.stem)]
    if len({(i['uf'],i['theme']) for i in items})!=len(items):
        raise SystemExit('Há várias versões da mesma UF e tema. Separe os pacotes por edição.')
    print(len(items),'camadas reconhecidas')
    if items:
        target=folder/'manifesto-gerado.json'
        target.write_text(json.dumps(dict(referenceDate=date.isoformat(),datasets=items),indent=2),encoding='utf8')
        if '--importar' in sys.argv:
            subprocess.run([sys.executable,str(root/'scripts/indexar-car.py'),str(target)],check=True)
