"""Conta imóveis distintos por tema e município sem somar áreas sobrepostas."""
from pathlib import Path
import json, sqlite3
from collections import Counter, defaultdict

base = Path(__file__).resolve().parents[1]/'.car-staging'
cities = {str(m['municipio-id']):m['UF-sigla'] for m in json.loads((base/'ibge/cities.json').read_text('utf8'))['data']}
db = sqlite3.connect((base/'attributes.sqlite').as_uri()+'?mode=ro', uri=True)
result = defaultdict(Counter)
issues = Counter()
report = { (uf,kind):n for uf,kind,n in db.execute('SELECT uf,kind,properties FROM report') }
totals = Counter()
for uf,code,kind,n in db.execute("""
    SELECT uf,substr(code,4,7), 'AREA_IMOVEL', count(*) FROM property
    WHERE substr(code,11,1)='-' GROUP BY 1,2
    UNION ALL
    SELECT p.uf,substr(p.code,4,7),t.kind,count(distinct p.id)
    FROM item i JOIN property p ON p.id=i.property JOIN theme t ON t.id=i.theme
    WHERE substr(p.code,11,1)='-' GROUP BY 1,2,3
"""):
    if cities.get(code)!=uf:
        issues[uf]+=n
        continue
    result[code][kind]=n
    totals[uf,kind]+=n
if issues or any(totals[k]!=n for k,n in report.items()):
    raise ValueError((issues,[(k,n,totals[k]) for k,n in report.items() if totals[k]!=n]))
for code,row in result.items():
    for uf,kind in report:
        if cities[code]==uf:row.setdefault(kind,0)
out=base/'municipal-car.json'
out.write_text(json.dumps(result),encoding='utf8')
print(len(result),sum(r['AREA_IMOVEL'] for r in result.values()),len(report))
