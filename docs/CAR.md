## Base geoespacial do CAR

O Atlas usa o PostGIS para a base pública declarada do CAR quando `DATABASE_URL` está configurada. As camadas do IBGE e o modo de demonstração continuam disponíveis independentemente dessa configuração.

### Publicar uma edição

1. Obtenha os arquivos públicos no [SICAR](https://consulta.car.gov.br/) ou no órgão estadual responsável. Confirme distribuição, data de referência, atributos públicos e cobertura por UF e tema. Guarde os arquivos originais e registre a URL de origem. Nunca use arquivos identificados de titulares.
2. Converta cada camada oficial para GeoJSON Sequence (uma Feature por linha, coordenadas em EPSG:4326). Por exemplo, para um shapefile cuja projeção esteja identificada:

   ```sh
   ogr2ogr -f GeoJSONSeq -t_srs EPSG:4326 imoveis-rj.ndjson imoveis-rj.shp
   ```

3. Monte um manifesto. O trecho abaixo mostra a estrutura. A data e os nomes de atributos devem corresponder aos arquivos efetivamente recebidos. Inclua uma entrada para cada UF e tema disponível na mesma edição.

   ```json
   {
     "id": "sicar-edicao-2026-01",
     "referenceDate": "2026-01-01",
     "datasets": [{
       "uf": "RJ",
       "theme": "imoveis",
       "sourceUrl": "https://consulta.car.gov.br/",
       "file": "imoveis-rj.ndjson",
       "fields": {"publicId": "cod_imovel", "municipality": "municipio", "status": "situacao"}
     }]
   }
   ```

   Temas aceitos: `imoveis`, `app`, `reserva-legal` e `vegetacao-nativa`. Os mapeamentos de campos são opcionais e devem apontar exclusivamente para atributos públicos. O serviço descarta os demais atributos. Os arquivos locais são resolvidos a partir da pasta do manifesto.
4. Execute com Node.js 22.20 ou posterior e uma conexão com permissão para instalar PostGIS e criar tabelas. Para a aplicação, configure uma conexão com permissão de leitura nas tabelas do CAR.

   ```sh
   node --env-file=.env scripts/import-car.mts /caminho/manifesto.json
   ```

A ingestão grava cada par UF/tema em uma transação e só publica a edição depois de completar o manifesto e gerar a densidade. A mesma execução pode ser retomada com o mesmo manifesto. IDs já publicados são rejeitados. Uma edição vazia para um tema informa zero registros. Um par UF/tema ausente do manifesto indica ausência de cobertura publicada. Para corrigir ou atualizar uma edição, use um novo ID. As edições anteriores permanecem disponíveis para comparação.

### Coletar perímetros pelo WFS oficial

O coletor usa o serviço WFS do SICAR, solicita somente a geometria e os campos públicos selecionados e confere a contagem antes de gerar o manifesto. Use uma pasta por coleta. Para retomar, execute novamente com as mesmas UFs na mesma pasta. Sem a lista de UFs, o coletor percorre as 27 camadas de perímetros.

```sh
node scripts/download-sicar-wfs.mts .car-staging/coleta-df DF
node --env-file=.env scripts/import-car.mts .car-staging/coleta-df/manifest.json
```

A data dessa edição é a data de coleta. A UF do manifesto identifica a camada que o WFS publicou. A coleta registra divergências entre essa UF e a sigla do código do imóvel. O WFS consultado oferece perímetros de imóveis. APP, reserva legal e remanescentes requerem os arquivos temáticos públicos do portal, que devem ser obtidos pelo fluxo de download disponibilizado pelo SICAR e incluídos no manifesto conforme a edição de origem.

### Operação

Na Vercel, configure `DATABASE_URL` com uma conexão PostgreSQL/PostGIS acessível pela função, preferencialmente via pooler. Execute a ingestão em um ambiente com espaço e tempo suficientes para os arquivos originais. A aplicação produz MVT diretamente no PostGIS, com agregados pré-calculados para o mapa de concentração até o zoom 7. As camadas de polígonos aparecem a partir do zoom 8. A contagem do mapa de concentração é por célula cartográfica e os valores da comparação representam feições declaradas por tema.

O Atlas usa o mesmo polígono e a mesma edição para consultar e exportar. A API devolve resultados paginados, e a exportação síncrona devolve GeoJSON para até 5.000 feições dentro do limite de bytes da função. Ao exceder o limite, o serviço solicita um recorte menor. Os contornos podem ser mantidos inteiros ou recortados no polígono. Uma interseção que apenas toca o limite pode produzir uma geometria de dimensão menor na exportação recortada.

Rotas sob `/api/v1/car`:

| Método e rota | Retorno |
|---|---|
| GET `/catalog` | Edições e cobertura por UF e tema |
| GET `/compare?theme=imoveis&uf=RJ&otherUf=SP` | Contagens por UF e edição |
| GET `/tiles/{snapshot}/{layer}/{z}/{x}/{y}.mvt` | Tiles do tema ou da camada `densidade` |
| POST `/query` | Página de registros selecionados e cursor |
| POST `/export` | Seleção completa em GeoJSON ou XLSX dentro do limite síncrono |

Na exportação, envie `format` com `geojson` (padrão) ou `xlsx`. Passe `snapshot`, `theme` e `area` (GeoJSON Polygon com um anel externo) nas operações POST. `relation` aceita `intersects` ou `inside`. `clip` controla o recorte na exportação. `after` aceita o cursor anterior na consulta.
