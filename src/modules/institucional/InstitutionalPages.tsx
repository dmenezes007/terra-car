import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useAppState } from '../../state/AppStateContext';

const InstitutionalLayout: React.FC<{
  eyebrow: string;
  title: string;
  subtitle: string;
  children: React.ReactNode;
}> = ({ eyebrow, title, subtitle, children }) => (
  <article className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
    <header className="pb-8 border-b border-[#171A17]/12">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#004D32]">{eyebrow}</p>
      <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#171A17] mt-2 leading-[1.08]">
        {title}
      </h1>
      <p className="mt-4 text-base text-[#434E46] leading-relaxed">{subtitle}</p>
    </header>
    <div className="mt-8 space-y-8 text-sm sm:text-base text-[#2F3832] leading-relaxed">{children}</div>
  </article>
);

export const MetodologiaPage: React.FC = () => (
  <InstitutionalLayout
    eyebrow="Metodologia e transparência técnica"
    title="Como os dados territoriais são verificados, calculados e classificados"
    subtitle="O Terra CAR adota rigor metodológico explícito para que qualquer cidadão, pesquisador ou gestor saiba exatamente de onde veio cada número, qual cálculo foi aplicado e onde estão as limitações."
  >
    <section className="space-y-3">
      <h2 className="font-display text-2xl font-bold text-[#171A17]">1. Taxonomia obrigatória de classificação</h2>
      <p>
        Todo dado, indicador, camada cartográfica e cena visual exibida na plataforma recebe uma classificação explícita:
      </p>
      <ul className="list-disc pl-5 space-y-1.5 text-[#434E46]">
        <li>
          <strong className="text-[#171A17]">Dado oficial verificado:</strong> obtido diretamente de APIs públicas
          oficiais verificadas (IBGE Localidades v1, Malhas Territoriais v3 e PAM 5457) e preservado com data de
          referência e metadados de origem.
        </li>
        <li>
          <strong className="text-[#171A17]">Indicador derivado:</strong> calculado determinística e
          reprodutivelmente a partir de dados oficiais (ex.: razão entre área colhida PAM 2023 e área territorial
          oficial IBGE, ou cálculo de área geodésica em EPSG:4326).
        </li>
        <li>
          <strong className="text-[#171A17]">Dado de demonstração (não oficial):</strong> utilizado estritamente nas 24
          parcelas de esquema compatível com o CAR no recorte do Piloto RJ, uma vez que o download automatizado do
          SICAR possui barreira de CAPTCHA/TLS e os conectores Conecta gov.br exigem credenciais institucionais.
        </li>
        <li>
          <strong className="text-[#171A17]">Visualização conceitual:</strong> utilizada na Jornada 3D e no diagrama
          explicativo do Código Florestal para ilustrar conceitos espaciais (APP, Reserva Legal, Área Consolidada) sem
          representar um imóvel real específico.
        </li>
      </ul>
    </section>

    <section className="space-y-3 pt-6 border-t border-[#171A17]/10">
      <h2 className="font-display text-2xl font-bold text-[#171A17]">2. Cálculo geodésico de área e sistema de referência</h2>
      <p>
        Geometrias vetoriais em GeoJSON seguem o padrão RFC 7946 em coordenadas geográficas{' '}
        <code className="font-mono text-xs bg-[#171A17]/6 px-1.5 py-0.5 rounded">EPSG:4326</code> (equivalente prático
        a SIRGAS 2000 em escalas temáticas). Para geometrias importadas manualmente pelo usuário, o Núcleo calcula a
        área em hectares por excesso esférico sobre o raio médio WGS84, evitando distorções de projeção Web Mercator.
      </p>
      <p className="text-[#434E46]">
        Ressalva oficial: áreas declaradas no CAR possuem caráter autodeclaratório e podem apresentar sobreposições
        entre imóveis vizinhos até validação técnica estadual/federal. Por isso, somatórios brutos de imóveis não
        equivalem necessariamente à área geográfica do município sem etapa formal de deduplicação espacial.
      </p>
    </section>

    <section className="space-y-3 pt-6 border-t border-[#171A17]/10">
      <h2 className="font-display text-2xl font-bold text-[#171A17]">3. Eficiência de transferência e Modo A vs Modo B</h2>
      <p>
        Em vez de obrigar o usuário a baixar arquivos estaduais integrais (de dezenas ou centenas de megabytes), o
        Núcleo Terra CAR aplica filtragem granular, paginação e projeção seletiva de colunas no servidor. Você pode
        verificar a redução real medida no{' '}
        <Link to="/monitor" className="text-[#004D32] font-medium hover:underline">
          Laboratório de Performance em Monitor
        </Link>
        .
      </p>
    </section>
  </InstitutionalLayout>
);

export const TransparenciaPage: React.FC = () => (
  <InstitutionalLayout
    eyebrow="Transparência e fontes"
    title="Honestidade sobre fontes verificadas, restrições e tipografia"
    subtitle="O Terra CAR distingue claramente o que está integrado e verificado hoje do que depende de credenciais institucionais, importação manual ou infraestrutura de produção."
  >
    <section className="space-y-3">
      <h2 className="font-display text-2xl font-bold text-[#171A17]">1. Solução tecnológica independente</h2>
      <p>
        O <strong>Terra CAR</strong> é uma plataforma independente de inteligência territorial aberta. Não é um sistema
        oficial do Governo Federal, do Ministério da Gestão e da Inovação em Serviços Públicos (MGI) nem do Serviço
        Florestal Brasileiro (SFB), não reproduz brasões ou marcas governamentais e não substitui consultas, recibos ou
        certidões oficiais emitidos no portal do SICAR.
      </p>
    </section>

    <section className="space-y-3 pt-6 border-t border-[#171A17]/10">
      <h2 className="font-display text-2xl font-bold text-[#171A17]">2. Estado real das integrações externas</h2>
      <p>
        Todas as fontes oficiais do IBGE (Localidades, Malhas v3 e PAM 5457) e o mapa-base vetorial OpenFreeMap foram
        sondados e verificados com sucesso. O portal público de downloads do SICAR apresenta bloqueio automatizado
        (CAPTCHA/TLS), sendo tratado por meio de{' '}
        <Link to="/atlas" className="text-[#004D32] font-medium hover:underline">
          importação manual legítima de GeoJSON no Atlas
        </Link>
        . APIs institucionais via Conecta gov.br permanecem desabilitadas até provisionamento formal de credenciais
        OAuth/mTLS. Consulte a matriz completa em{' '}
        <Link to="/monitor" className="text-[#004D32] font-medium hover:underline">
          Monitor
        </Link>
        .
      </p>
    </section>

    <section className="space-y-3 pt-6 border-t border-[#171A17]/10">
      <h2 className="font-display text-2xl font-bold text-[#171A17]">3. Transparência tipográfica (fonteDisplay)</h2>
      <p>
        O CSS da plataforma preserva exatamente os nomes de família tipográfica previstos (
        <code className="font-mono text-xs bg-[#171A17]/6 px-1.5 py-0.5 rounded">
          &quot;fonteDisplay&quot;, &quot;fonteDisplay Fallback&quot;
        </code>
        ). Como os arquivos binários WOFF2 proprietários originais não estavam presentes no ambiente do projeto, nenhum
        arquivo falso foi fabricado: o sistema utiliza temporariamente fontes abertas de fallback (Bricolage Grotesque
        para títulos e Plus Jakarta Sans para interface), prontas para substituição imediata assim que os arquivos
        oficiais forem fornecidos em <code className="font-mono text-xs">public/fonts/</code>.
      </p>
    </section>
  </InstitutionalLayout>
);

export const SobrePage: React.FC = () => (
  <InstitutionalLayout
    eyebrow="Sobre o Terra CAR"
    title="Democratização e eficiência no acesso aos dados territoriais"
    subtitle="Uma arquitetura em duas camadas complementares: narrativa imersiva para explicar o território e inteligência analítica aberta para consultar, cruzar e exportar dados com rigor."
  >
    <section className="space-y-3">
      <h2 className="font-display text-2xl font-bold text-[#171A17]">Propósito e arquitetura</h2>
      <p>
        Dados ambientais e cadastrais do Brasil frequentemente ficam presos entre dois extremos: arquivos estaduais
        pesados difíceis de abrir em máquinas comuns, ou painéis fechados sem rastreabilidade metodológica. O Terra CAR
        propõe uma arquitetura aberta que combina:
      </p>
      <ul className="list-disc pl-5 space-y-1.5 text-[#434E46]">
        <li>
          <strong className="text-[#171A17]">Camada de Experiência A (Jornada):</strong> narrativa tridimensional
          progressiva em WebGL com alternativa acessível completa em HTML/SVG semântico, conduzindo o visitante da
          compreensão conceitual de uma parcela rural até os dados reais.
        </li>
        <li>
          <strong className="text-[#171A17]">Camada de Experiência B (Inteligência Territorial):</strong> oito módulos
          especializados (Atlas, Indicadores, Evolução, Consulta, Narrativas, Monitor, Saber e Dados) alimentados por
          uma API REST unificada e documentada (Núcleo Terra CAR).
        </li>
      </ul>
    </section>

    <section className="space-y-3 pt-6 border-t border-[#171A17]/10">
      <h2 className="font-display text-2xl font-bold text-[#171A17]">Recorte piloto e escala nacional</h2>
      <p>
        A aplicação integra a malha oficial das 27 Unidades da Federação e aprofunda o piloto nos{' '}
        <strong>92 municípios do Estado do Rio de Janeiro</strong> (código IBGE 33), combinando limites oficiais,
        séries históricas de área colhida (IBGE PAM 2014–2023) e um conjunto claramente rotulado de demonstração do
        esquema CAR.
      </p>
      <div className="pt-3 flex flex-wrap gap-4">
        <Link
          to="/atlas"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#004D32] hover:underline"
        >
          Abrir Atlas geoespacial
          <ArrowRight className="w-4 h-4" />
        </Link>
        <Link
          to="/dados"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#004D32] hover:underline"
        >
          Explorar catálogo e API OpenAPI
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </section>
  </InstitutionalLayout>
);

export const AcessibilidadePage: React.FC = () => {
  const { reducedMotion, setReducedMotion, qualityProfile, setQualityProfile } = useAppState();

  return (
    <InstitutionalLayout
      eyebrow="Acessibilidade e inclusão"
      title="Controles de movimento, leitura e alternativas semânticas"
      subtitle="Recursos projetados para navegação por teclado, leitores de tela, preferência de movimento reduzido e dispositivos sem aceleração WebGL."
    >
      <section className="bg-white border border-[#171A17]/12 rounded-xl p-6 space-y-5">
        <h2 className="font-display text-xl font-bold text-[#171A17]">Preferências imediatas desta sessão</h2>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#171A17]/10">
          <div>
            <p className="font-semibold text-[#171A17]">Reduzir movimento e animações</p>
            <p className="text-xs text-[#5C6860] mt-0.5">
              Substitui a cena WebGL 3D da Jornada por uma versão editorial estática em HTML e diagrama SVG interativo.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={reducedMotion}
            onClick={() => setReducedMotion(!reducedMotion)}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
              reducedMotion
                ? 'bg-[#004D32] text-white'
                : 'bg-[#F7F8F3] text-[#171A17] border border-[#171A17]/20'
            }`}
          >
            {reducedMotion ? 'Ativado (modo acessível)' : 'Desativado'}
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="font-semibold text-[#171A17]">Perfil gráfico da Jornada 3D</p>
            <p className="text-xs text-[#5C6860] mt-0.5">
              Ajuste o detalhamento gráfico conforme a capacidade do dispositivo ou prefira o modo alternativo sem WebGL.
            </p>
          </div>
          <select
            aria-label="Perfil gráfico da Jornada 3D"
            value={qualityProfile}
            onChange={(e) => setQualityProfile(e.target.value as typeof qualityProfile)}
            className="text-xs bg-white border border-[#171A17]/20 rounded-lg px-3 py-2 text-[#171A17]"
          >
            <option value="high">Alto (WebGL completo)</option>
            <option value="standard">Padrão (equilibrado)</option>
            <option value="light">Leve (economia de GPU/bateria)</option>
            <option value="fallback">Alternativo HTML/SVG (sem WebGL)</option>
          </select>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-2xl font-bold text-[#171A17]">Medidas implementadas e limitação de auditoria</h2>
        <ul className="list-disc pl-5 space-y-1.5 text-[#434E46]">
          <li>Atalho de pulo para o conteúdo principal (&ldquo;Ir para o conteúdo&rdquo;) e foco visível de alto contraste.</li>
          <li>Navegação completa por teclado em menus, tabelas, formulários, capítulos e diagrama do Código Florestal.</li>
          <li>Alternativa tabular acessível no Atlas e versão semântica completa da Jornada para movimento reduzido.</li>
          <li>Áudio ambiental da Jornada estritamente desligado por padrão, acionado apenas por consentimento explícito.</li>
        </ul>
        <p className="text-xs text-[#5C6860]">
          Nota de transparência: as boas práticas WCAG 2.1 AA orientam o desenvolvimento desta aplicação, porém uma
          certificação formal de conformidade depende de auditoria independente com leitores de tela reais (NVDA,
          VoiceOver, JAWS) e usuários com deficiência.
        </p>
      </section>
    </InstitutionalLayout>
  );
};

export const PrivacidadePage: React.FC = () => (
  <InstitutionalLayout
    eyebrow="Privacidade e LGPD"
    title="Minimização de dados e proteção de informações pessoais"
    subtitle="O Terra CAR segue os princípios da Lei Geral de Proteção de Dados Pessoais (Lei 13.709/2018) e da Lei de Acesso à Informação (Lei 12.527/2011)."
  >
    <section className="space-y-3">
      <h2 className="font-display text-2xl font-bold text-[#171A17]">1. Coleta zero de dados pessoais do visitante</h2>
      <p>
        Esta plataforma não exige criação de conta, não solicita CPF, e-mail ou telefone, não utiliza rastreadores de
        terceiros para publicidade e não grava dados pessoais em banco remoto. Preferências opcionais de interface
        (movimento reduzido, perfil gráfico, territórios favoritos e consultas salvas) permanecem exclusivamente no{' '}
        <code className="font-mono text-xs bg-[#171A17]/6 px-1.5 py-0.5 rounded">localStorage</code> do seu navegador.
      </p>
    </section>

    <section className="space-y-3 pt-6 border-t border-[#171A17]/10">
      <h2 className="font-display text-2xl font-bold text-[#171A17]">2. Saneamento automático em importações manuais</h2>
      <p>
        Ao importar um arquivo GeoJSON obtido manualmente do SICAR no módulo Atlas, o servidor aplica saneamento
        automático removendo campos potencialmente pessoais (como <code className="font-mono text-xs">cpf</code>,{' '}
        <code className="font-mono text-xs">cnpj</code>, <code className="font-mono text-xs">proprietario</code>,{' '}
        <code className="font-mono text-xs">email</code> e <code className="font-mono text-xs">telefone</code>) antes
        de processar as geometrias em memória da sessão.
      </p>
    </section>

    <section className="space-y-3 pt-6 border-t border-[#171A17]/10">
      <h2 className="font-display text-2xl font-bold text-[#171A17]">3. Exportações temporárias e segurança de rede</h2>
      <p>
        Arquivos gerados em <code className="font-mono text-xs">/api/v1/exports</code> expiram automaticamente em 15
        minutos e são descartados da memória. Sondagens externas no Monitor aceitam apenas domínios públicos oficiais
        em lista positiva (proteção anti-SSRF), e os cabeçalhos HTTP incluem Content-Security-Policy, limitação de taxa
        e validação estrita de entrada.
      </p>
    </section>
  </InstitutionalLayout>
);
