# Atlas municipal

Abra /atlas para carregar os municípios das 27 UFs. Procure um nome, sigla ou código IBGE no painel municipal. A seleção de um município abre o recorte da UF e mantém o indicador quando disponível. Use “Buscar em todo o Brasil” para voltar. Links como /atlas?uf=PA carregam só a UF solicitada. O ranking, a pesquisa e o CSV funcionam sem WebGL. No mapa, selecionar um município pela lista aproxima o enquadramento. Clicar no polígono também define um recorte de 0,02° para a consulta de imóveis. O recorte pode incluir vizinhos. O Rio de Janeiro usa o mesmo fluxo das demais UFs.

## Dados e limites

Cada pacote em public/municipios tem a malha, links e datas da extração IBGE. A API de Localidades inclui o DF e Fernando de Noronha como unidades de nível municipal. O código de sete dígitos identifica cada unidade. A malha simplificada v3 é usada em 26 UFs. Para MT, a malha municipal de 2024 é simplificada em conjunto, incluindo Boa Esperança do Norte. Use os polígonos para visualização regional. Limites atuais podem diferir dos vigentes no ano de cada pesquisa.

- IBGE 4714, variáveis 93, 6318 e 614, Censo 2022.
- IBGE 6753, variável 183, Censo Agropecuário 2017, classificações totais.
- IBGE 5457, variável 216, categoria 782 total, PAM de 2015 a 2023. Área colhida não equivale a cobertura física exclusiva.
- SICAR, contagens por código municipal incorporado ao identificador do imóvel. O script confere UF, código e totais de cada tabela. Cada imóvel conta uma vez por tema, mesmo com vários subtipos. Os temas podem se sobrepor. Um registro temático não comprova regularidade ambiental nem área positiva. A data de corte dos CSVs é desconhecida.

O traço do SIDRA é tratado como zero. Valores indisponíveis, códigos sem correspondência histórica e municípios sem registros no arquivo de imóveis ficam sem dado. Um tema disponível sem linhas para os imóveis do município tem contagem zero.

## Atualização

Use Node 22 e Python 3.13 com as dependências de scripts/requirements-car.txt em .car-staging/python. Execute na raiz do projeto.

1. Execute npm run ibge:municipios para preencher o cache local. Acrescente -- --refresh para substituir as respostas.
2. Para atualizar o CAR a partir de geosservicos, execute npm run car:csv e depois npm run car:municipios.
3. Execute npm run atlas:municipios para reconstruir os pacotes. Sem um índice agregado local, a rotina mantém os totais já versionados.
4. Confira os resultados, execute npm test e npm run build. A publicação usa somente os pacotes municipais consolidados. Nenhum script faz deploy. Atualize os testes de cobertura quando uma nova edição mudar as contagens de referência.

## Google Drive

Aponte SICAR_DRIVE_FOLDER para a URL ou ID de uma pasta dedicada com todos os CSVs na raiz, no padrão UF_TEMA.csv. O Drive é uma fonte de ingestão. Os visitantes leem arquivos municipais estáticos sem autenticação do Drive. O cruzamento detalhado por imóvel permanece local.

### Leitura pública sem chave

Com Chrome e Playwright instalados, defina SICAR_DRIVE_FOLDER no terminal. Execute npm run car:drive:publico para listar arquivos visíveis sem login e comparar os downloads com a auditoria local por SHA-256. O relatório fica em .car-staging/drive/publico.json. A opção -- --process aciona o processamento se o lote estiver completo e os downloads forem válidos. Esta opção depende da interface web do Drive. Mudanças na listagem, limites de acesso ou pedidos de confirmação do Google podem interromper a coleta. Para arquivos que exigem confirmação use a API oficial ou o original local.

Para concluir o mesmo envio em andamento, --resume reaproveita os arquivos já verificados da coleta anterior, sem consultar alterações posteriores de conteúdo. Omita essa opção em atualizações regulares. Com --local-on-confirmation, páginas de confirmação para arquivos já auditados permitem usar a cópia original de geosservicos se o SHA-256 coincidir. O relatório separa arquivos locais, verificados, reaproveitados e alterados. A cópia local não comprova o conteúdo da versão remota.

### API oficial

Configure no ambiente do processo de coleta SICAR_DRIVE_TOKEN com um token OAuth de leitura autorizado ou SICAR_DRIVE_API_KEY com uma chave da API Drive para arquivos públicos. Nunca use prefixo VITE_, nem publique credenciais, o índice de imóveis ou os arquivos brutos. A pasta pode permanecer privada com OAuth.

Execute npm run car:drive para conferir e baixar um lote em .car-staging/drive. Use npm run car:drive -- --process para também recriar o índice local e os pacotes municipais após a coleta do IBGE. A opção de processamento substitui o índice local. Inclua todas as UFs anteriores na pasta. O script rejeita arquivos duplicados, lotes sem AREA_IMOVEL, falhas de integridade e a falta de tabelas da auditoria anterior. A coleta é executada sob demanda. O script não muda permissões nem agendamentos.
