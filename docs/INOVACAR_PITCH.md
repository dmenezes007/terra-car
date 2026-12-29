# Roteiro de Pitch — Terra CAR (InovaCAR · Desafio 3)

- **Duração alvo:** ~2 min 55 s (formato conciso para vídeo ou apresentação oral de 3 minutos)
- **Foco:** Problema público do Desafio 3, solução aberta, evidências reais e caminho de escala

---

### [0:00 – 0:25] Abertura e Problema Público
> "O Cadastro Ambiental Rural é um dos maiores patrimônios de dados ambientais públicos do mundo. Mas, na prática, responder a uma pergunta simples — como consultar um recorte territorial específico com seus atributos essenciais — ainda exige baixar arquivos estaduais inteiros, vencer barreiras manuais e dominar softwares pesados de SIG. Isso sobrecarga a infraestrutura pública e afasta gestores municipais, pesquisadores, órgãos ambientais e a sociedade."

### [0:25 – 0:55] Apresentação do Terra CAR (Desafio 3)
> "Para responder ao Desafio 3 do InovaCAR, construímos o **Terra CAR**: uma plataforma aberta, independente e sem burocracia que transforma a forma de acessar e compreender os dados territoriais do CAR. Sem exigir cadastro nem downloads integrais, o Terra CAR combina uma experiência educativa acessível com oito módulos analíticos — Atlas, Indicadores, Evolução, Consulta Granular, Narrativas, Monitor, Saber e Dados — adaptados por cinco Perspectivas de uso público."

### [0:55 – 1:40] Diferencial Técnico e Eficiência Comprovável
> "No núcleo do Terra CAR está um motor de acesso granular pensado para reduzir o custo operacional do sistema: o usuário filtra por atributos combinados e por recorte espacial com semântica explícita — interseção, contenção ou centroide —, projeta apenas as colunas de que precisa e exporta diretamente em CSV, JSON, GeoJSON ou planilhas Excel OOXML reais com aba automática de proveniência. Em nosso benchmark reproduzível ao vivo sobre os 92 municípios oficiais do Rio de Janeiro, a consulta seletiva reduz drasticamente o volume transferido em relação à carga integral, com respostas em poucos milissegundos e cache HTTP com ETag."

### [1:40 – 2:15] Governança, LGPD e Honestidade Institucional
> "Tratamos transparência e segurança como requisitos de arquitetura. Toda resposta identifica claramente se o dado é oficial verificado, derivado, demonstrativo ou importado em quarentena. Uploads manuais passam por validação WGS 84, checksum SHA-256 e uma allowlist estrita de atributos públicos que bloqueia automaticamente campos pessoais como CPF, CNPJ ou nomes de proprietários — jamais sendo publicados como oficiais sem revisão administrativa autenticada."

### [2:15 – 2:55] Escala Nacional, Sustentabilidade e Encerramento
> "O protótipo funcional já opera hoje no Modo A com suíte automatizada de testes, e traz pronto o esquema PostgreSQL/PostGIS com índices GiST e consultas parametrizadas para escalar do piloto fluminense aos 5.570 municípios brasileiros no Modo B — com stack 100% open-source sob Apache-2.0, sem vendor lock-in e pronto para integrar-se ao Conecta gov.br, OGC API e PMTiles durante a aceleração. Terra CAR: inteligência territorial aberta, transparente e eficiente para consolidar o CAR como Bem Público Digital."
