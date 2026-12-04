import {useQuery} from '@tanstack/react-query';
import {ArrowRight, ArrowUpRight, MapPin} from 'lucide-react';
import {motion} from 'motion/react';
import {useState} from 'react';
import {Link, useNavigate} from 'react-router-dom';
import {EIGHT_MODULES} from '../../components/AppShell';
import {ProvenancePanel} from '../../design-system/components/ProvenancePanel';
import {TerritorialLayersHeroSvg} from '../../design-system/illustrations/TerraIllustrations';
import {usePreferences} from '../../hooks/usePreferences';
import {formatHa, formatNumberPtBr, formatPercent} from '../../lib/format';
import {api} from '../../services/apiClient';

export function InicioPage() {
  const navigate = useNavigate();
  const {prefs} = usePreferences();
  const [scope, setScope] = useState<'RJ' | 'BR'>('RJ');
  const [territoryTab, setTerritoryTab] = useState<'regiao' | 'uf' | 'municipio' | 'bioma'>('municipio');

  const indicatorsQuery = useQuery({
    queryKey: ['indicators', scope],
    queryFn: () => api.getIndicators(scope),
  });

  const territoriesQuery = useQuery({
    queryKey: ['territories-home', territoryTab],
    queryFn: () =>
      api.getTerritories({
        nivel: territoryTab,
        sortBy: territoryTab === 'municipio' ? 'areaTerritorialHa' : 'nome',
        sortDir: territoryTab === 'municipio' ? 'desc' : 'asc',
        pageSize: territoryTab === 'municipio' ? 12 : 27,
      }),
  });

  const narrativesQuery = useQuery({
    queryKey: ['narratives'],
    queryFn: () => api.getNarratives(),
  });

  const sourcesQuery = useQuery({
    queryKey: ['sources'],
    queryFn: () => api.getSources(),
  });

  const verifiedCount = sourcesQuery.data?.summary.verifiedAndFunctional ?? 0;
  const totalSources = sourcesQuery.data?.summary.total ?? 0;

  return (
    <div className="w-full">
      {/* HERO — Swiss Editorial 12-Column Grid */}
      <section className="border-b border-[var(--border)] bg-[var(--surface)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <motion.div
            initial={prefs.reduceMotion ? false : {opacity: 0, y: 12}}
            animate={{opacity: 1, y: 0}}
            transition={{duration: 0.45, ease: [0.16, 1, 0.3, 1]}}
            className="lg:col-span-7 flex flex-col justify-between"
          >
            <div>
              <p className="font-mono text-xs text-[#004D32] dark:text-[#C5F64A] tracking-wide">
                Terra CAR · Inteligência territorial aberta · Piloto UF 33 (Rio de Janeiro)
              </p>
              <h1 className="display-hero mt-4 text-[var(--text-primary)]">
                Conhecer a terra.
                <br />
                Transformar o futuro.
              </h1>
              <p className="mt-6 text-base sm:text-lg text-[var(--text-secondary)] max-w-2xl leading-relaxed">
                Plataforma aberta de inteligência territorial e democratização dos dados do Cadastro
                Ambiental Rural. Consulte recortes geoespaciais oficiais com agilidade, proveniência
                explícita e baixo processamento operacional — sem cadastro obrigatório.
              </p>
            </div>

            <div className="mt-8 pt-6 border-t border-[var(--border)] flex flex-wrap items-center gap-3">
              <Link
                to="/atlas"
                className="inline-flex items-center gap-2 bg-[#004D32] text-[#C5F64A] hover:bg-[#003b26] px-6 py-3.5 text-sm font-semibold transition-colors whitespace-nowrap min-h-[46px]"
              >
                <span>Explorar território</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                to="/consulta"
                className="inline-flex items-center gap-2 border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] px-6 py-3.5 text-sm font-semibold transition-colors whitespace-nowrap min-h-[46px]"
              >
                <span>Consultar dados</span>
              </Link>
              <Link
                to="/dados"
                className="inline-flex items-center gap-1.5 px-3 py-3 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline underline-offset-4 whitespace-nowrap"
              >
                <span>API OpenAPI 3.1</span>
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>
          </motion.div>

          <div className="lg:col-span-5 flex flex-col justify-center border border-[var(--border)] bg-[var(--bg)] p-4 sm:p-6">
            <TerritorialLayersHeroSvg className="w-full h-auto" />
            <p className="mt-3 text-[11px] font-mono text-[var(--text-muted)] text-center">
              Ilustração vetorial autoral · Representação conceitual das camadas territoriais (não constitui prova geográfica)
            </p>
          </div>
        </div>
      </section>

      {/* O BRASIL EM NÚMEROS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[var(--border)]">
          <div>
            <p className="font-mono text-xs text-[var(--text-muted)]">01. Panorama quantitativo verificado</p>
            <h2 className="display-section mt-1">O Brasil em números</h2>
          </div>

          <div
            role="group"
            aria-label="Selecionar recorte territorial dos indicadores"
            className="inline-flex border border-[var(--border)] bg-[var(--surface)] p-1 self-start"
          >
            <button
              type="button"
              onClick={() => setScope('RJ')}
              className={`px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap min-h-[38px] ${
                scope === 'RJ'
                  ? 'bg-[#004D32] text-[#C5F64A]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Piloto RJ (92 municípios)
            </button>
            <button
              type="button"
              onClick={() => setScope('BR')}
              className={`px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap min-h-[38px] ${
                scope === 'BR'
                  ? 'bg-[#004D32] text-[#C5F64A]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Brasil (27 UFs)
            </button>
          </div>
        </div>

        {indicatorsQuery.isLoading ? (
          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({length: 6}).map((_, i) => (
              <div key={i} className="h-44 border border-[var(--border)] bg-[var(--surface)] animate-pulse p-5" />
            ))}
          </div>
        ) : indicatorsQuery.isError ? (
          <div className="mt-6 border border-[var(--border-strong)] bg-[var(--surface)] p-6 text-sm">
            Não foi possível carregar os indicadores oficiais. Verifique a conexão com a API local.
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-px bg-[var(--border)] border border-[var(--border)]">
            {indicatorsQuery.data?.items.slice(0, 6).map((ind) => (
              <article key={ind.id} className="bg-[var(--surface)] p-6 flex flex-col justify-between">
                <div>
                  <p className="text-xs font-medium text-[var(--text-secondary)]">{ind.title}</p>
                  <p className="mt-3 font-display text-3xl sm:text-4xl font-bold tracking-tight tabular-nums text-[var(--text-primary)]">
                    {ind.formattedValue}
                  </p>
                  <p className="mt-2 text-xs text-[var(--text-muted)] leading-relaxed">{ind.description}</p>
                </div>
                <ProvenancePanel provenance={ind.provenance} compact />
              </article>
            ))}
          </div>
        )}

        {/* Transparent SICAR status strip */}
        {indicatorsQuery.data?.items[6] && (
          <div className="mt-4 border border-[var(--border)] bg-[var(--surface-subtle)] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="max-w-3xl">
              <p className="text-xs font-mono text-[var(--text-primary)] font-semibold">
                Transparência SICAR / CAR (Imóveis, Reserva Legal e APP declarados)
              </p>
              <p className="mt-1 text-xs text-[var(--text-secondary)] leading-relaxed">
                {indicatorsQuery.data.items[6].description} A Terra CAR não substitui dados públicos oficiais
                por números fictícios.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Link
                to="/dados"
                className="border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 py-2 text-xs font-semibold hover:bg-[var(--bg)] whitespace-nowrap min-h-[40px] inline-flex items-center"
              >
                Importar GeoJSON SICAR
              </Link>
              <Link
                to="/atlas?demo=1"
                className="bg-[#171A17] dark:bg-[#C5F64A] text-[#F6F6F0] dark:text-[#171A17] px-3.5 py-2 text-xs font-semibold whitespace-nowrap min-h-[40px] inline-flex items-center"
              >
                Ver camada demonstrativa RJ
              </Link>
            </div>
          </div>
        )}
      </section>

      {/* EXPLORE POR TERRITÓRIO */}
      <section className="border-y border-[var(--border)] bg-[var(--surface)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[var(--border)]">
            <div>
              <p className="font-mono text-xs text-[var(--text-muted)]">02. Navegação escalável por código IBGE</p>
              <h2 className="display-section mt-1">Explore por território</h2>
            </div>

            <div className="flex flex-wrap border border-[var(--border)] bg-[var(--bg)] p-1">
              {(
                [
                  {id: 'municipio', label: 'Município (Piloto RJ)'},
                  {id: 'uf', label: 'Estado (UF)'},
                  {id: 'regiao', label: 'Região'},
                  {id: 'bioma', label: 'Bioma'},
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTerritoryTab(tab.id)}
                  className={`px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap min-h-[38px] ${
                    territoryTab === tab.id
                      ? 'bg-[#004D32] text-[#C5F64A]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {territoriesQuery.data?.items.slice(0, 12).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => navigate(`/atlas?territory=${encodeURIComponent(t.id)}`)}
                className="text-left border border-[var(--border)] bg-[var(--bg)] hover:border-[var(--border-strong)] p-4 transition-colors flex flex-col justify-between min-h-[120px]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[var(--text-muted)]">
                    <span>IBGE {t.codigoIbge}</span>
                    <span>{t.biomaPredominante}</span>
                  </div>
                  <h3 className="mt-1.5 text-base font-display font-semibold text-[var(--text-primary)]">
                    {t.nome}
                    {t.ufSigla && t.nivel === 'municipio' ? ` (${t.ufSigla})` : ''}
                  </h3>
                </div>
                <div className="mt-3 pt-2.5 border-t border-[var(--border)] flex items-center justify-between text-xs text-[var(--text-secondary)] tabular-nums">
                  <span>{formatHa(t.areaTerritorialHa, 0)}</span>
                  <span className="inline-flex items-center gap-1 font-medium text-[#004D32] dark:text-[#C5F64A]">
                    <MapPin className="w-3 h-3" />
                    <span>{formatPercent(t.taxaOcupacaoAgroPct, 1)} agro</span>
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* CONHEÇA AS DIMENSÕES DO TERRITÓRIO (8 MÓDULOS) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        <div className="pb-6 border-b border-[var(--border)]">
          <p className="font-mono text-xs text-[var(--text-muted)]">03. Arquitetura modular aberta</p>
          <h2 className="display-section mt-1">Conheça as dimensões do território</h2>
        </div>

        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-[var(--border)] border border-[var(--border)]">
          {EIGHT_MODULES.map((mod, idx) => {
            const Icon = mod.icon;
            return (
              <Link
                key={mod.to}
                to={mod.to}
                className="group bg-[var(--surface)] hover:bg-[#004D32] hover:text-[#F6F6F0] p-6 transition-colors flex flex-col justify-between min-h-[168px]"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-[var(--text-muted)] group-hover:text-[#C5F64A]">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <Icon className="w-5 h-5 text-[#004D32] dark:text-[#C5F64A] group-hover:text-[#C5F64A]" />
                </div>
                <div className="mt-6">
                  <h3 className="font-display text-xl font-bold">{mod.label}</h3>
                  <p className="mt-1.5 text-xs text-[var(--text-secondary)] group-hover:text-[#DFE9D4]">
                    {mod.description}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* NARRATIVAS EM DESTAQUE */}
      <section className="border-t border-[var(--border)] bg-[var(--surface)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[var(--border)]">
            <div>
              <p className="font-mono text-xs text-[var(--text-muted)]">04. Jornalismo de dados e infografia</p>
              <h2 className="display-section mt-1">O Brasil em todas as suas dimensões</h2>
            </div>
            <Link
              to="/narrativas"
              className="text-xs font-semibold text-[#004D32] dark:text-[#C5F64A] inline-flex items-center gap-1 hover:underline"
            >
              <span>Ver todas as narrativas</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-6">
            {narrativesQuery.data?.items.map((story) => (
              <Link
                key={story.id}
                to={`/narrativas?story=${encodeURIComponent(story.slug)}`}
                className="border border-[var(--border)] bg-[var(--bg)] hover:border-[var(--border-strong)] p-6 transition-colors flex flex-col justify-between"
              >
                <div>
                  <div className="text-xs text-[var(--text-muted)] font-mono">
                    {story.category} · {story.readingTimeMin} min de leitura · {story.chapters.length} capítulos
                  </div>
                  <h3 className="mt-2 font-display text-xl font-bold text-[var(--text-primary)]">
                    {story.title}
                  </h3>
                  <p className="mt-2 text-sm text-[var(--text-secondary)] leading-relaxed">
                    {story.subtitle}
                  </p>
                </div>
                <div className="mt-5 pt-3 border-t border-[var(--border)] flex items-center justify-between text-xs font-semibold text-[#004D32] dark:text-[#C5F64A]">
                  <span>Abrir narrativa interativa</span>
                  <ArrowRight className="w-4 h-4" />
                </div>
              </Link>
            ))}
          </div>

          {/* Operational Transparency Strip */}
          <div className="mt-10 pt-6 border-t border-[var(--border)] grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
            <div>
              <p className="font-mono text-[var(--text-muted)]">Fontes integradas e verificadas</p>
              <p className="mt-1 text-sm font-semibold tabular-nums">
                {formatNumberPtBr(verifiedCount)} de {formatNumberPtBr(totalSources)} conectores verificados ao vivo
              </p>
              <Link to="/dados" className="mt-1 inline-block underline text-[var(--text-secondary)]">
                Auditar registro de conectores
              </Link>
            </div>
            <div>
              <p className="font-mono text-[var(--text-muted)]">Cobertura desta versão</p>
              <p className="mt-1 text-sm font-semibold">
                Piloto Estadual RJ (92 municípios) + Panorama Nacional (27 UFs)
              </p>
              <Link to="/sobre" className="mt-1 inline-block underline text-[var(--text-secondary)]">
                Ler escopo e metodologia
              </Link>
            </div>
            <div>
              <p className="font-mono text-[var(--text-muted)]">Independência e privacidade</p>
              <p className="mt-1 text-sm font-semibold">
                Sem cadastro obrigatório · Zero CPF/CNPJ · Código aberto
              </p>
              <Link to="/monitor" className="mt-1 inline-block underline text-[var(--text-secondary)]">
                Abrir Laboratório de Desempenho
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
