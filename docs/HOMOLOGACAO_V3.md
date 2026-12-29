# Homologação do Terra CAR V3

Em 29/12/2026, a equipe de desenvolvimento usou um projeto Neon isolado, PostgreSQL 16 e PostGIS 3.3.10. A prévia da Vercel exige login. A conta da aplicação é terra_preview, com leitura e sem permissão de inserção em car_feature. Use uma conta de ingestão separada. Nunca inclua a conexão em VITE_*, arquivos versionados ou registros de execução.

## Base do piloto

A [consulta de contagem do SICAR](https://geoserver.car.gov.br/geoserver/sicar/wfs?service=WFS&version=2.0.0&request=GetFeature&typeNames=sicar%3Asicar_imoveis_df&resultType=hits) refere-se à camada de imóveis do DF. A edição sicar-wfs-coleta-2026-12-29-df contém 21.061 feições e nenhuma geometria inválida após a importação segundo ST_IsValid. Três códigos têm prefixo diferente de DF. Os registros foram mantidos de acordo com a camada de origem. A data indica a coleta, e as informações são declaratórias. Essa edição cobre apenas o tema imóveis.

## Repetir a verificação

1. Instale Node 22.20 ou compatível e Chrome. Execute npm ci, npm test, npm run lint, npm audit e npm run build.
2. Configure DATABASE_URL no ambiente de execução com a conexão de leitura e sslmode=verify-full. Execute npm run homologacao. O script usa servidor temporário em loopback. O teste requer uma edição do DF e usa a mais recente. BROWSER_CHANNEL permite selecionar outro navegador Chromium instalado.
3. Confira /api/v1/readiness para as amostras locais e /api/v1/car/readiness para PostGIS, cobertura e edições publicadas. Uma falha do CAR retorna 503 nessa segunda rota. Para testar na Vercel use vercel curl /api/v1/car/readiness --deployment URL_DA_PREVIA. Verifique também o redirecionamento anônimo para o login.
4. No Atlas, abra a seleção por coordenadas e informe oeste -47.81, sul -15.98, leste -47.79 e norte -15.95. Escolha imóveis e interseção. A edição testada retornou 116 feições na exportação. A API pagina a consulta em grupos de 100. A exportação completa aceita format geojson ou xlsx. A planilha leva os atributos e a proveniência. O recorte de geometrias se aplica ao GeoJSON.
5. Para reproduzir a carga em outro ambiente, siga [CAR.md](CAR.md). Cada publicação exige uma edição distinta. Na implantação, injete a conexão de leitura em tempo de execução para cada prévia.

## Alcance dos testes

O script exercita consulta, exportações e tile MVT reais. Executa 24 consultas com quatro clientes concorrentes. O tempo inclui a rede entre a máquina local e o Neon. Na rodada com p95 de 1.174 ms, as 24 consultas terminaram em 2.798 ms. Os resultados medem um recorte repetido e não permitem estimar capacidade nacional.

O Chrome sem janela verifica 15 rotas em 1366 × 844 e 390 × 844, com movimento reduzido, regras automatizadas axe WCAG 2.0/2.1 A e AA, rolagem horizontal, erros JavaScript e abertura offline da tela Consulta. O acesso offline cobre a interface em cache. Novas consultas e exportações dependem da rede.

## Antes da abertura pública

- Validar outras UFs e temas, possíveis divergências de origem, metas de latência, custos, recuperação de backup e carga prolongada. A prova atual não cobre saturação, failover ou tráfego nacional.
- Os uploads em quarentena, limites por IP, métricas e downloads legados por ID são locais ao processo. Em múltiplas instâncias, usar armazenamento durável e limitação de tráfego compartilhada antes de habilitar curadoria pública. A interface usa POST /api/v1/exports?download=1 para receber o arquivo diretamente. Manter TERRACAR_ADMIN_TOKEN ausente enquanto a curadoria estiver desativada.
- Completar revisão humana de privacidade, acessibilidade com leitor de tela e testes em aparelhos físicos. A varredura das dependências não substitui uma auditoria da aplicação.
- Em falhas, mantenha o domínio de produção apontado para a versão homologada anteriormente. Não promova uma prévia sem verificar a fonte de dados e as permissões do ambiente de destino.
