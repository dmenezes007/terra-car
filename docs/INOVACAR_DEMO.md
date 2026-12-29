# Roteiro de Demonstração Técnica ao Vivo — Terra CAR (~2 min 55 s)

- **Objetivo:** Mostrar o produto funcionando de ponta a ponta em menos de 3 minutos, priorizando evidências verificáveis para a banca do Desafio 3.

---

### [0:00 – 0:25] Entrada e Jornada Territorial (`/`)
- **Ação na tela:** Abrir `/` (Jornada 3D), rolar suavemente do Movimento I ao Movimento II para mostrar a transição contínua e clicar em **Explorar dados** (`/atlas`).
- **Fala:** "Começamos pela Jornada 3D do Terra CAR, que contextualiza o território rural em cinco movimentos reversíveis — com fallback acessível automático para quem usa movimento reduzido ou dispositivos sem WebGL — e leva em um clique aos módulos analíticos."

### [0:25 – 0:55] Perspectivas e Atlas Cartográfico (`/atlas`)
- **Ação na tela:** Apontar para a barra superior **Perspectiva** (alternar brevemente para *Pesquisa e Academia*), exibir camadas oficiais do IBGE (RJ) e a camada demonstrativa CAR com aviso explícito de não oficialidade, e clicar em um município para ver proveniência.
- **Fala:** "Em toda a plataforma, a barra de Perspectivas orienta o contexto para cinco perfis públicos. No Atlas, os dados oficiais do IBGE e a camada demonstrativa de parcelas CAR são sempre diferenciados com metadados completos de proveniência."

### [0:55 – 1:45] Consulta Granular, Semântica Espacial e Exportação OOXML (`/consulta`)
- **Ação na tela:**
  1. Selecionar um recorte espacial BBOX (ex.: *Norte Fluminense*) e alternar **Semântica espacial** entre `intersects`, `contains` e `centroid` mostrando a contagem mudar deterministicamente.
  2. Desmarcar colunas opcionais para mostrar a redução de bytes na barra escura.
  3. Clicar em **Ver equivalente API (`/api/v1/query`)**.
  4. Clicar em **Exportar seleção → XLSX** para baixar a planilha `.xlsx` real.
- **Fala:** "Na Consulta Granular está o coração do Desafio 3: filtragem combinada, semântica espacial explícita, projeção de colunas que reduz o volume transferido sem distorcer a contagem nem a exportação GeoJSON, equivalente exato da API OpenAPI e geração de planilhas OOXML `.xlsx` reais já acompanhadas da aba de Proveniência."

### [1:45 – 2:25] Sala de Evidências e Benchmark ao Vivo (`/evidencias`)
- **Ação na tela:** Abrir `/evidencias`, clicar em **Executar prova espacial ao vivo** e em **Executar benchmark reproduzível**; rolar até a prévia SQL parametrizada PostGIS (`Modo A → Modo B`).
- **Fala:** "Na Sala de Evidências, qualquer avaliador pode reproduzir ao vivo a comparação de semântica espacial e o benchmark de eficiência Cenário A versus Cenário B, além de inspecionar o SQL parametrizado pronto para PostgreSQL/PostGIS com índices GiST."

### [2:25 – 2:55] Monitor, Quarentena LGPD e Encerramento (`/monitor` e `/dados`)
- **Ação na tela:** Mostrar rapidamente `/monitor` (registro honesto de conectores e trilha de quarentena) e `/dados` (especificação OpenAPI 3.1.0).
- **Fala:** "No Monitor, mostramos com transparência o status real de cada conector — sem simular integrações que dependem do Conecta gov.br — e a trilha de quarentena LGPD. Tudo documentado em OpenAPI 3.1.0, testado automaticamente e pronto para escalar."
