# Triagem socioambiental no Atlas

Abra o painel do CAR nacional no Atlas, selecione as referências ambientais e consulte um recorte. Selecione um polígono da página ou abra um ZIP local. Um arquivo local tem precedência até ser removido. As referências são baixadas sob demanda. A seleção e os cruzamentos são processados no navegador.

O [catálogo iLoveGIS](https://ilovegis.com.br/camadas) e o [guia de download do CAR](https://ilovegis.com.br/guias/como-baixar-shapefile-do-car) são referências de descoberta. Para dados de terceiros, observe as condições de acesso da respectiva fonte. A aplicação não utiliza credenciais nem serviços privados do catálogo.

## Fontes

- [FUNAI](https://www.gov.br/funai/pt-br/atuacao/terras-indigenas/geoprocessamento-e-mapas/geprocessamento) fornece polígonos de terras indígenas. A data de coleta não indica a data de atualização de cada registro.
- [MMA, Cadastro Nacional de Unidades de Conservação](https://dados.mma.gov.br/dataset/unidadesdeconservacao), atribuição Creative Commons. A versão publicada usa a edição de agosto de 2025. Inclui polígonos de proteção integral e uso sustentável. Exclui pontos e uma feição sem geometria.
- Para atualizar, execute npm run atlas:ambiental com as dependências de scripts/requirements-car.txt instaladas em .car-staging/python. O script tenta obter o CNUC de julho de 2026 e usa a edição de agosto de 2025 se a transferência falhar. Confira a edição e a contagem antes de publicar. Atualize também o registro de fontes.

O processamento elimina campos alheios à análise, corrige geometrias inválidas e simplifica os polígonos com tolerância angular de 0,0007 grau. O teste de interseção inclui toque entre bordas. O recorte por envelope filtra candidatos. Os resultados dependem da resolução, da data e da completude das bases. Não servem como certificação de conformidade nem como cálculo de área afetada.

Para ZIPs de até 32 MB, use arquivos SHP, DBF e PRJ correspondentes, sem ZIPs aninhados. O leitor admite até 80 MB descompactados de componentes e 5.000 polígonos por lote. Para bases estaduais maiores use recortes menores. O relatório inclui a geometria selecionada e os contatos por camada. Avalie a privacidade antes de compartilhá-lo.
