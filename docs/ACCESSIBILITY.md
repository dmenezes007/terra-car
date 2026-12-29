# Acessibilidade Digital — Terra CAR (WCAG 2.1 AA / eMAG)

## 1. Controles Implementados e Verificados

1. **Pular para o conteúdo principal (Skip Link):** presente em todas as rotas no `AppShell`, visível sob foco de teclado (`Tab`).
2. **Hierarquia Semântica Única:** cada página mantém um único `<h1>` principal; no `AccessibleFallbackJourney`, o Movimento I usa `<h1>` e os Movimentos II–V utilizam `<h2>`, garantindo navegação correta por leitores de tela.
3. **Preferência de Movimento Reduzido (`prefers-reduced-motion`):**
   - Detectada automaticamente no boot (`AppStateContext`) e alternável manualmente pelo usuário no rodapé, no menu de módulos e na página `/acessibilidade`.
   - Ativa automaticamente o fallback editorial sem WebGL na Jornada 3D e aplica classe `.reduced-motion` no elemento raiz.
4. **Fallback sem WebGL:** ambientes sem aceleração gráfica ou com WebGL indisponível recebem automaticamente o `AccessibleFallbackJourney` com acesso integral aos dados, textos e atalhos para os módulos analíticos.
5. **Navegação por Teclado:**
   - Modais e gavetas (`AppShell`, `PWAInstallButton`) fecham com tecla `Escape`.
   - Controles interativos usam elementos nativos `<button>`, `<a>`, `<select>` e `<input>` com labels explícitos e `aria-expanded` / `role="status"` / `role="alert"`.
6. **Contraste e Legibilidade Tipográfica:**
   - Paleta de alto contraste (`#171A17` e `#142D28` sobre `#F6F6F0`/`#FFFFFF`; `#E8EAE2` e `#C5F64A` sobre `#142D28`).
   - Números em tabelas e métricas usam `tabular-nums` para evitar deslocamento visual e facilitar leitura comparativa.
   - Tipografia `"fonteDisplay", "fonteDisplay Fallback"` com fallbacks declarados transparentemente; ativos `.woff2` proprietários ausentes não são simulados.

---

## 2. Limitações Conhecidas e Evolução (Aceleração 2027)

- Mapas vetoriais interativos (MapLibre GL JS) possuem limitações inerentes para leitores de tela; por isso, todos os dados do Atlas possuem alternativa tabular completa e filtrável nos módulos **Consulta** (`/consulta`) e **Indicadores** (`/indicadores`).
- Auditoria formal com usuários reais de leitores de tela (NVDA, VoiceOver, TalkBack) e certificação WCAG 2.1 AA completa estão previstas para o ciclo de aceleração (Mar–Jun 2027).
