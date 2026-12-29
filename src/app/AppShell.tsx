import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  BookOpen,
  Compass,
  Database,
  FileSearch,
  Home,
  Layers,
  Map,
  Menu,
  SlidersHorizontal,
  TrendingUp,
  X,
} from 'lucide-react';
import { TerraCarWordmark } from '../design-system/BrandWordmark';
import { OfflineBanner, PWAInstallButton } from '../pwa/PWAControls';
import { PERSPECTIVES, useAppState } from '../state/AppStateContext';
import type { PerspectiveId } from '../types/terracar';

export const CORE_MODULES = [
  { name: 'Atlas', path: '/atlas', desc: 'Exploração cartográfica, geográfica e territorial.', icon: Map },
  { name: 'Indicadores', path: '/indicadores', desc: 'Inteligência analítica, estatísticas e infografia interativa.', icon: BarChart3 },
  { name: 'Evolução', path: '/evolucao', desc: 'Séries históricas, mudanças ambientais e evolução cadastral.', icon: TrendingUp },
  { name: 'Consulta', path: '/consulta', desc: 'Pesquisa granular, filtros avançados e exportação seletiva.', icon: FileSearch },
  { name: 'Narrativas', path: '/narrativas', desc: 'Storytelling ambiental, experiências editoriais e motion design.', icon: Layers },
  { name: 'Monitor', path: '/monitor', desc: 'Acompanhamento operacional, disponibilidade e qualidade dos dados.', icon: Activity },
  { name: 'Saber', path: '/saber', desc: 'Conhecimento ambiental, jurídico, regulatório e metodológico.', icon: BookOpen },
  { name: 'Dados', path: '/dados', desc: 'Catálogo de dados, documentação de APIs e interoperabilidade.', icon: Database },
] as const;

const INSTITUTIONAL_LINKS = [
  { name: 'Sala de Evidências', path: '/evidencias' },
  { name: 'Jornada', path: '/jornada' },
  { name: 'Metodologia', path: '/metodologia' },
  { name: 'Transparência', path: '/transparencia' },
  { name: 'Acessibilidade', path: '/acessibilidade' },
  { name: 'Privacidade', path: '/privacidade' },
  { name: 'Sobre', path: '/sobre' },
];

interface AppShellProps {
  children: React.ReactNode;
  cinematicMode?: boolean;
}

export const AppShell: React.FC<AppShellProps> = ({ children, cinematicMode = false }) => {
  const location = useLocation();
  const {
    reducedMotion,
    setReducedMotion,
    selectedTerritoryName,
    perspective,
    activePerspectiveProfile,
    setPerspective,
    selectedPeriod,
  } = useAppState();
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen]);

  const isActive = (path: string) =>
    path === '/' ? location.pathname === '/' : location.pathname === path || location.pathname.startsWith(`${path}/`);

  const headerSurface = cinematicMode
    ? 'bg-[#142D28]/88 text-[#E8EAE2] border-b border-[#E8EAE2]/12'
    : 'bg-[#F6F6F0]/95 text-[#171A17] border-b border-[#171A17]/12';

  return (
    <div className="min-h-dvh flex flex-col">
      {/* WCAG Skip Link */}
      <a
        href="#conteudo-principal"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-2 focus:bg-[#C5F64A] focus:text-[#142D28] focus:text-sm focus:font-semibold"
      >
        Pular para o conteúdo principal
      </a>

      {/* Clean 3-Zone Top Bar */}
      <header className={`fixed top-0 inset-x-0 z-40 h-14 transition-colors ${headerSurface}`}>
        <div className="max-w-[1440px] mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-6">
          {/* Zone 1: Single-line Wordmark */}
          <Link
            to="/"
            title="Página inicial"
            className="whitespace-nowrap shrink-0 focus-visible:outline-offset-4"
          >
            <TerraCarWordmark variant={cinematicMode ? 'light' : 'dark'} />
          </Link>

          {/* Zone 2: Clean single-line navigation links */}
          <nav aria-label="Navegação principal" className="hidden lg:flex items-center gap-6 text-sm font-medium">
            <Link
              to="/atlas"
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                isActive('/atlas')
                  ? cinematicMode
                    ? 'border-[#C5F64A] text-[#C5F64A]'
                    : 'border-[#004D32] text-[#004D32]'
                  : 'border-transparent hover:opacity-75'
              }`}
            >
              Atlas
            </Link>
            <Link
              to="/indicadores"
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                isActive('/indicadores')
                  ? cinematicMode
                    ? 'border-[#C5F64A] text-[#C5F64A]'
                    : 'border-[#004D32] text-[#004D32]'
                  : 'border-transparent hover:opacity-75'
              }`}
            >
              Indicadores
            </Link>
            <Link
              to="/consulta"
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                isActive('/consulta')
                  ? cinematicMode
                    ? 'border-[#C5F64A] text-[#C5F64A]'
                    : 'border-[#004D32] text-[#004D32]'
                  : 'border-transparent hover:opacity-75'
              }`}
            >
              Consulta
            </Link>
            <Link
              to="/narrativas"
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                isActive('/narrativas')
                  ? cinematicMode
                    ? 'border-[#C5F64A] text-[#C5F64A]'
                    : 'border-[#004D32] text-[#004D32]'
                  : 'border-transparent hover:opacity-75'
              }`}
            >
              Narrativas
            </Link>
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-expanded={drawerOpen}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 py-1 hover:opacity-75 transition-opacity cursor-pointer"
            >
              <Menu className="w-4 h-4" aria-hidden="true" />
              <span>Módulos</span>
            </button>
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center gap-3 shrink-0">
            {cinematicMode ? (
              <Link
                to="/atlas"
                className="px-4 py-2 text-xs sm:text-sm font-semibold bg-[#C5F64A] text-[#142D28] hover:bg-[#d4fa70] transition-colors whitespace-nowrap shrink-0"
              >
                Explorar dados
              </Link>
            ) : (
              <Link
                to="/jornada"
                className="px-4 py-2 text-xs sm:text-sm font-semibold bg-[#142D28] text-[#E8EAE2] hover:bg-[#004D32] transition-colors whitespace-nowrap shrink-0"
              >
                Iniciar jornada
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main id="conteudo-principal" className={cinematicMode ? 'flex-1' : 'flex-1 pt-14 pb-20 lg:pb-0'}>
        {/* Subtle Editorial Perspectivas & Territorial Context Strip (Analytical Routes Only) */}
        {!cinematicMode && (
          <div className="border-b border-[#171A17]/10 bg-[#F6F6F0] text-[#434E46]">
            <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-x-6 gap-y-1.5 text-xs">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <label htmlFor="terracar-perspective-select" className="font-semibold text-[#171A17]">
                  Perspectiva:
                </label>
                <select
                  id="terracar-perspective-select"
                  value={perspective}
                  onChange={(e) => setPerspective(e.target.value as PerspectiveId)}
                  className="bg-transparent border-b border-[#171A17]/25 py-0.5 pr-2 font-medium text-[#004D32] focus:outline-none focus:border-[#004D32] cursor-pointer"
                >
                  {PERSPECTIVES.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
                <span className="hidden md:inline text-[#5C6860]" aria-hidden="true">·</span>
                <span className="hidden md:inline text-[#5C6860] truncate max-w-md">
                  {activePerspectiveProfile.boundaryNote ?? activePerspectiveProfile.focus}
                </span>
              </div>
              <div className="flex items-center gap-x-4 text-[11px] font-mono-data text-[#5C6860] shrink-0">
                <span>Território: {selectedTerritoryName}</span>
                <span className="hidden sm:inline" aria-hidden="true">·</span>
                <span className="hidden sm:inline">Série: {selectedPeriod}</span>
                <span aria-hidden="true">·</span>
                <Link
                  to="/evidencias"
                  className={`font-sans text-xs font-medium hover:underline ${
                    isActive('/evidencias') ? 'text-[#004D32] underline' : 'text-[#004D32]'
                  }`}
                >
                  Sala de Evidências
                </Link>
              </div>
            </div>
          </div>
        )}
        {children}
      </main>

      {/* Editorial Footer for Analytical & Institutional Routes */}
      {!cinematicMode && (
        <footer className="border-t border-[#171A17]/12 bg-[#F6F6F0] text-[#434E46] pb-20 lg:pb-10">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
              <div className="md:col-span-5 space-y-3">
                <TerraCarWordmark variant="dark" compact />
                <p className="text-sm text-[#434E46] max-w-md leading-relaxed">
                  Inteligência territorial aberta. Solução tecnológica independente voltada à democratização dos dados públicos do Cadastro Ambiental Rural (CAR). Não constitui sistema oficial governamental.
                </p>
                <div className="pt-1 flex flex-wrap items-center gap-3">
                  <PWAInstallButton variant="dark" />
                  <button
                    type="button"
                    onClick={() => setReducedMotion(!reducedMotion)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#434E46] border border-[#171A17]/20 hover:bg-[#DFE9D4]/60 transition-colors cursor-pointer"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{reducedMotion ? 'Movimento reduzido: Ativo' : 'Reduzir movimento'}</span>
                  </button>
                </div>
              </div>

              <div className="md:col-span-4">
                <h2 className="text-xs font-semibold text-[#171A17] mb-3">Módulos da plataforma</h2>
                <ul className="grid grid-cols-2 gap-y-2 gap-x-4 text-sm">
                  {CORE_MODULES.map((m) => (
                    <li key={m.path}>
                      <Link to={m.path} className="hover:text-[#004D32] hover:underline">
                        {m.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="md:col-span-3">
                <h2 className="text-xs font-semibold text-[#171A17] mb-3">Governança e referência</h2>
                <ul className="space-y-2 text-sm">
                  {INSTITUTIONAL_LINKS.map((item) => (
                    <li key={item.path}>
                      <Link to={item.path} className="hover:text-[#004D32] hover:underline">
                        {item.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-[#171A17]/10 flex flex-wrap items-center justify-between gap-4 text-xs text-[#5C6860]">
              <span>Terra CAR — A Terra em Todas as Suas Dimensões · Território ativo: {selectedTerritoryName}</span>
              <span>Código original sob proposta Apache-2.0 · Fontes oficiais atribuídas individualmente</span>
            </div>
          </div>
        </footer>
      )}

      {/* Mobile Bottom Navigation (5 primary destinations, Section 22) */}
      <nav
        aria-label="Navegação móvel"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#F6F6F0]/98 border-t border-[#171A17]/14 safe-pb"
      >
        <div className="grid grid-cols-5 h-14">
          <Link
            to="/"
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
              isActive('/') ? 'text-[#004D32]' : 'text-[#5C6860]'
            }`}
          >
            <Home className="w-4 h-4" aria-hidden="true" />
            <span>Início</span>
          </Link>
          <Link
            to="/atlas"
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
              isActive('/atlas') ? 'text-[#004D32]' : 'text-[#5C6860]'
            }`}
          >
            <Map className="w-4 h-4" aria-hidden="true" />
            <span>Atlas</span>
          </Link>
          <Link
            to="/consulta"
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
              isActive('/consulta') ? 'text-[#004D32]' : 'text-[#5C6860]'
            }`}
          >
            <FileSearch className="w-4 h-4" aria-hidden="true" />
            <span>Consulta</span>
          </Link>
          <Link
            to="/indicadores"
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
              isActive('/indicadores') ? 'text-[#004D32]' : 'text-[#5C6860]'
            }`}
          >
            <BarChart3 className="w-4 h-4" aria-hidden="true" />
            <span>Indicadores</span>
          </Link>
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-[#5C6860] cursor-pointer"
          >
            <Menu className="w-4 h-4" aria-hidden="true" />
            <span>Mais</span>
          </button>
        </div>
      </nav>

      {/* Full Ecosystem Navigation Drawer (Desktop & Mobile "Mais") */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#142D28]/70 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Todos os módulos da plataforma Terra CAR"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            className="w-full max-w-md bg-[#F6F6F0] text-[#171A17] h-full overflow-y-auto p-6 flex flex-col justify-between"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-[#171A17]/12">
                <TerraCarWordmark variant="dark" compact />
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Fechar menu de módulos"
                  className="p-2 text-[#171A17] hover:bg-[#DFE9D4] transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="mt-5">
                <Link
                  to="/jornada"
                  onClick={() => setDrawerOpen(false)}
                  className="flex items-center justify-between p-4 bg-[#142D28] text-[#E8EAE2] hover:bg-[#004D32] transition-colors"
                >
                  <div>
                    <div className="font-display font-semibold text-base">Jornada Imersiva 3D</div>
                    <div className="text-xs text-[#E8EAE2]/75 mt-0.5">Cinco movimentos pela terra brasileira</div>
                  </div>
                  <Compass className="w-5 h-5 text-[#C5F64A]" aria-hidden="true" />
                </Link>
              </div>

              <div className="mt-6">
                <h2 className="text-xs font-semibold text-[#5C6860] mb-3">Oito módulos analíticos</h2>
                <div className="divide-y divide-[#171A17]/10 border-y border-[#171A17]/10">
                  {CORE_MODULES.map((mod) => {
                    const Icon = mod.icon;
                    const active = isActive(mod.path);
                    return (
                      <Link
                        key={mod.path}
                        to={mod.path}
                        onClick={() => setDrawerOpen(false)}
                        className={`flex items-start gap-3 py-3 px-2 transition-colors ${
                          active ? 'bg-[#DFE9D4]/70 text-[#004D32]' : 'hover:bg-[#DFE9D4]/40'
                        }`}
                      >
                        <Icon className="w-4 h-4 mt-0.5 shrink-0 text-[#004D32]" aria-hidden="true" />
                        <div>
                          <div className="text-sm font-semibold">{mod.name}</div>
                          <div className="text-xs text-[#5C6860]">{mod.desc}</div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>

              <div className="mt-6">
                <h2 className="text-xs font-semibold text-[#5C6860] mb-3">Transparência e preferências</h2>
                <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
                  {INSTITUTIONAL_LINKS.map((item) => (
                    <Link
                      key={item.path}
                      to={item.path}
                      onClick={() => setDrawerOpen(false)}
                      className="text-[#171A17] hover:text-[#004D32] hover:underline"
                    >
                      {item.name}
                    </Link>
                  ))}
                </div>

                <div className="mt-5 pt-4 border-t border-[#171A17]/10 flex flex-wrap items-center gap-3">
                  <PWAInstallButton variant="dark" />
                  <button
                    type="button"
                    onClick={() => setReducedMotion(!reducedMotion)}
                    className="px-3 py-1.5 text-xs font-medium border border-[#171A17]/20 hover:bg-[#DFE9D4]/60 cursor-pointer"
                  >
                    {reducedMotion ? 'Ativar animações 3D' : 'Modo movimento reduzido'}
                  </button>
                </div>
              </div>
            </div>

            <p className="mt-8 text-xs text-[#5C6860]">
              Terra CAR é uma plataforma aberta e independente. Dados oficiais e demonstrações são sempre diferenciados.
            </p>
          </div>
        </div>
      )}

      <OfflineBanner />
    </div>
  );
};
