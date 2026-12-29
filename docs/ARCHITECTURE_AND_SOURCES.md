# Arquitetura, Fontes de Dados, Segurança e Rastreabilidade — Terra CAR

## 1. Visão Arquitetural (Núcleo Transversal)

O servidor `server.ts` (Express + TypeScript) expõe a API REST `/api/v1/*` com:
- **Validação de entrada:** Zod em consultas, exportações e importações GeoJSON.
- **Cache em memória (Modo A):** LRU + TTL com suporte a `ETag` e contagem real de `cacheHits`/`cacheMisses`.
- **Segurança:** CSP, CORS restritivo, limitação de taxa em janela deslizante, lista positiva (allowlist) anti-SSRF em `POST /api/v1/sources/:id/probe` e remoção automática de atributos pessoais (LGPD) em `POST /api/v1/import/geojson`.
- **Separação de bundles:** `src/App.tsx` usa `React.lazy` para isolar a Camada A (`three`, `gsap`) dos módulos analíticos da Camada B (`maplibre-gl`, `echarts`, `d3`).

## 2. Registro de Fontes Verificadas e Restritas

| Fonte | Situação real | Uso na aplicação |
| --- | --- | --- |
| IBGE Localidades v1 (UFs e 92 municípios RJ) | Verificada e funcional (HTTP 200) | Snapshot oficial em `data/samples/ibge_ufs.json` e `ibge_rj_municipios.json` |
| IBGE Malhas Territoriais v3 (BR e RJ) | Verificada e funcional (HTTP 200) | Polígonos GeoJSON oficiais no Atlas e Consulta |
| IBGE PAM Tabela 5457 (2014–2023) | Verificada e funcional (HTTP 200) | Séries históricas oficiais em Evolução e Indicadores |
| OpenFreeMap Positron | Verificada e funcional (HTTP 200) | Mapa-base vetorial do Atlas |
| INPE TerraBrasilis | Funcional com limitações | Portal alcançável; camadas WFS específicas dependem de inspeção de GetCapabilities |
| SICAR Consulta Pública (`consultapublica.car.gov.br`) | Dependente de importação manual | Bloqueio automatizado (CAPTCHA/TLS); suportado por upload manual GeoJSON no Atlas |
| Conecta gov.br / APIs CAR restritas | Dependente de credenciais | Conectores desabilitados até credenciamento formal OAuth/mTLS |
| 24 Parcelas CAR no Piloto RJ | Dado de demonstração (não oficial) | Esquema compatível com CAR rotulado explicitamente como `demonstration` |

## 3. Tipografia e Ativos Visuais

- `src/index.css` declara `--font-display: "fonteDisplay", "fonteDisplay Fallback", "Bricolage Grotesque", ...`.
- Nenhum arquivo WOFF2 falso foi criado. Para ativar a fonte oficial no futuro, adicione `@font-face` apontando para os binários licenciados em `public/fonts/`.
- Ícones PWA (`/public/icon.svg`, `pwa-192x192.png`, `pwa-512x512.png`, `pwa-maskable-512x512.png`, `apple-touch-icon.png`) e texturas da cena 3D (FBM procedural em canvas) são 100% originais e sem dependências externas de mídia proprietária.

## 4. Privacidade (LGPD), Acessibilidade e Sustentabilidade

- **LGPD:** coleta zero de dados pessoais do visitante; preferências apenas em `localStorage`; remoção automática de chaves pessoais (`cpf`, `cnpj`, `proprietario`, `nome_proprietario`, `email`, `telefone`) em GeoJSON importados manualmente; expiração de exportações em 15 minutos.
- **Acessibilidade:** skip-link, foco visível, alternativa tabular no Atlas, diagrama SVG interativo no Saber, versão HTML/SVG semântica da Jornada para `prefers-reduced-motion` ou ausência de WebGL, e áudio procedural desligado por padrão. Limitação declarada: conformidade WCAG 2.1 AA formal depende de auditoria humana com leitores de tela.
- **Sustentabilidade digital:** consultas seletivas com projeção de colunas e paginação reduzem substancialmente os bytes transferidos frente ao download de malhas estaduais completas (medição ao vivo disponível em `/monitor` via `POST /api/v1/benchmark`).
