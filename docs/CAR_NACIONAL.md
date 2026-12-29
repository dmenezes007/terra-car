# Terra CAR nacional

Abra [Indicadores](http://127.0.0.1:3017/indicadores#ranking-car) para comparar as UFs, mudar de região, alternar entre contagens atuais e históricas e baixar CSV. Selecione uma barra para abrir o recorte estadual no [Atlas](http://127.0.0.1:3017/atlas?uf=DF#nacional). O serviço usa apenas o disco local e fontes públicas. A conexão PostGIS é opcional.

## Dados verificados em 29/12/2026

| Conjunto | Disponibilidade |
| --- | --- |
| SICAR atual | 8.609.197 registros contados via WFS nas 27 UFs. Recortes locais com 811 feições. |
| SICAR histórico | 6.665.000 versões contadas separadamente. Recortes locais com 641 feições. |
| DF | 21.061 registros indexados, com consulta local por envelope. O exemplo do DF faz parte desta cobertura. |
| INPE | Sobreposições raster de Biomas e PRODES dependem da conexão. |
| Temas declarados | Importação local de ZIP e NDJSON. Sem arquivos, a interface marca o tema como indisponível. |

As contagens de [GetCapabilities e GetFeature do SICAR](https://geoserver.car.gov.br/geoserver/sicar/wfs?service=WFS&version=2.0.0&request=GetCapabilities) usam resultType=hits de cada camada. Não some histórico a cadastros atuais. Uma declaração pode ter várias versões. As contagens não são um censo de propriedades únicas. Os exemplos são recortes de navegação. Não representam amostras estatísticas.

O mapa usa a malha estadual do IBGE. [TerraBrasilis](https://terrabrasilis.dpi.inpe.br/) fornece as imagens ambientais. PRODES não mede automaticamente irregularidade de imóveis. A consulta por envelope pode incluir geometrias que não cruzam o polígono real. Para interseção exata em edições publicadas use o painel PostGIS.

## Iniciar no Windows

Com Node 22.20 ou compatível, execute uma vez npm ci e npm run build. O Node 22 identifica node:sqlite como experimental. No PowerShell, execute

~~~powershell
$env:TERRACAR_HOST='127.0.0.1'
$env:PORT='3017'
$env:NODE_ENV='production'
$env:NODE_USE_SYSTEM_CA='1'
npm start
~~~

O npm run preview do Vite serve só arquivos estáticos. Para consultas use o servidor Express. As pastas .car-staging e seus bancos não são publicadas no GitHub ou na Vercel.

## Carregar dados da Consulta Pública

1. Abra [Downloads do CAR](https://consulta.car.gov.br/geoservices). Selecione região, UF e tema. Conclua o CAPTCHA e o login no próprio portal quando solicitados.
2. Salve ZIPs originais em .car-staging/entrada. Mantenha no nome a UF e o tema, por exemplo APP_DF.zip. Em pacotes estaduais, mantenha a UF no nome do ZIP externo. Mantenha uma versão de cada par UF e tema por lote. Preserve a data de referência publicada.
3. O leitor Python foi instalado em .car-staging/python. Para reproduzir a instalação, use Python 3.13 e python -m pip install --target .car-staging/python -r scripts/requirements-car.txt.
4. Execute npm run car:pacotes -- AAAA-MM-DD substituindo a data pela da edição. Revise .car-staging/entrada/manifesto-gerado.json. Nomes não reconhecidos exigem classificação explícita. ZIPs internos são copiados para entrada/pacotes. O leitor exige .shp e .prj correspondentes, converte para EPSG:4326 e não importa o DBF.
5. Execute npm run car:indexar -- .car-staging/entrada/manifesto-gerado.json. A substituição é transacional por UF e tema. Uma falha reverte o par em processamento. Pares anteriores concluídos permanecem. Não substitua uma edição estadual por arquivo municipal. Para importar NDJSON use o manifesto descrito em CAR.md, somente com atributos públicos. Atualize a página do Atlas após a carga.

Um ZIP único também pode ser carregado com npm run car:indexar -- .car-staging/entrada/APP_DF.zip DF app --date AAAA-MM-DD --source https://consulta.car.gov.br/geoservices. O parâmetro --layer seleciona o nome do shapefile sem extensão. Use --expected para validar a quantidade se a fonte a informar. Os identificadores aceitos estão em data/national/themes.json. O leitor não interpreta temas desconhecidos como APP ou reserva legal.

## Atualização e verificação

- npm run car:inventario atualiza o inventário e os pontos de navegação. npm run car:historico atualiza a contagem histórica. Recompile e reinicie o servidor após atualizar os inventários.
- npm run car:recortes e npm run car:recortes -- --historico gravam a primeira página de cada exemplo. Os dados privados de operação ficam fora de public. Não mova arquivos brutos para a pasta pública.
- GET /api/v1/national/catalog retorna inventário, histórico e fontes locais. GET /api/v1/national/features?uf=DF&bbox=-47.81,-15.98,-47.79,-15.95 usa até 100 feições por página. Use start com o valor de next e theme=historico para versões anteriores. O parâmetro live=1 ignora o disco e usa o serviço remoto, com cache em memória por até 15 minutos. Mantenha o mesmo recorte nas páginas. As edições do WFS podem mudar entre chamadas.
- npm test, npm run lint, npm run build, python tests/indexar_car.py e npm run car:validar verificam a aplicação. O último comando requer Chrome e recortes locais. Os testes do ZIP usam um pacote sintético temporário sem inserção no banco de uso real.
## CSVs estaduais

Copie os CSVs públicos originais para geosservicos, preservando UF e tema no nome. Execute npm run car:csv com Python 3.13. A atualização recria o índice com todos os arquivos presentes. Mantenha os lotes anteriores na pasta para conservar a cobertura. A rotina lê UTF-8 com BOM, separador por ponto e vírgula e vírgula decimal. Arquivos idênticos são excluídos pelo SHA-256. Versões conflitantes de um mesmo par UF/tema bloqueiam a atualização. O primeiro registro de cada código de imóvel é mantido. Revise divergências antes de usar uma nova edição.

O relatório fica em .car-staging/auditoria-csv.csv. O índice local attributes.sqlite liga os atributos às feições atuais por UF e cod_imovel. Os limites de temas precisam de dados vetoriais próprios. As áreas declaradas não devem ser somadas sem avaliar sobreposições e a unidade de cada atributo. Não envie os CSVs, índices ou ZIPs ao GitHub. Os recortes do WFS podem divergir dos CSVs por data e abrangência.
