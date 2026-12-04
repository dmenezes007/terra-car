import {
  Activity,
  BarChart3,
  BookOpen,
  Compass,
  Database,
  FileSearch,
  History,
  Home,
  Info,
  Layers,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Star,
  Sun,
  WifiOff,
  X,
} from 'lucide-react';
import React, {useEffect, useState} from 'react';
import {Link, NavLink, useLocation, useNavigate} from 'react-router-dom';
import {TerraCarMark} from '../design-system/illustrations/TerraIllustrations';
import {usePreferences} from '../hooks/usePreferences';
import {usePWAInstall} from '../hooks/usePWAInstall';
import {api} from '../services/apiClient';
import type {TerritoryRecord} from '../types/api';
import {PWAInstallButton} from './PWAInstallButton';

interface NavModule {
  to: string;
  label: string;
  description: string;
  icon: React.ComponentType<{className?: string}>;
}

export const EIGHT_MODULES: NavModule[] = [
  {to: '/atlas', label: 'Atlas', description: 'Exploração cartográfica e camadas', icon: Compass},
  {to: '/indicadores', label: 'Indicadores', description: 'Estatísticas e infografia analítica', icon: BarChart3},
  {to: '/evolucao', label: 'Evolução', description: 'Séries históricas e variações', icon: History},
  {to: '/consulta', label: 'Consulta', description: 'Filtros granulares e exportação', icon: FileSearch},
  {to: '/narrativas', label: 'Narrativas', description: 'Storytelling territorial interativo', icon: Layers},
  {to: '/monitor', label: 'Monitor', description: 'Qualidade, fluxos e desempenho', icon: Activity},
  {to: '/saber', label: 'Saber', description: 'Base legal, CAR e metodologias', icon: BookOpen},
  {to: '/dados', label: 'Dados', description: 'Catálogo, conectores e OpenAPI 3.1', icon: Database},
];

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Início',
  '/atlas': 'Atlas',
  '/indicadores': 'Indicadores',
  '/evolucao': 'Evolução',
  '/consulta': 'Consulta',
  '/narrativas': 'Narrativas',
  '/monitor': 'Monitor',
  '/saber': 'Saber',
  '/dados': 'Dados',
  '/favoritos': 'Favoritos e Histórico',
  '/preferencias': 'Preferências e Acessibilidade',
  '/sobre': 'Sobre, Transparência e Privacidade',
};

export function AppShell({children}: {children: React.ReactNode}) {
  const location = useLocation();
  const navigate = useNavigate();
  const {prefs, toggleTheme} = usePreferences();
  const {isOnline} = usePWAInstall();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [searchResults, setSearchResults] = useState<TerritoryRecord[]>([]);
  const [searching, setSearching] = useState(false);

  const currentTitle = ROUTE_TITLES[location.pathname] || 'Terra CAR';
  const isFullBleedMap = location.pathname === '/atlas';

  // Keyboard shortcut Ctrl/Cmd + K for global territorial search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setMoreOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!searchOpen) return;
    const trimmed = searchText.trim();
    if (!trimmed) {
      setSearchResults([]);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const timer = setTimeout(() => {
      api
        .getTerritories({q: trimmed, pageSize: 8})
        .then((res) => {
          if (!cancelled) setSearchResults(res.items);
        })
        .catch(() => {
          if (!cancelled) setSearchResults([]);
        })
        .finally(() => {
          if (!cancelled) setSearching(false);
        });
    }, 180);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchText, searchOpen]);

  return (
    <div className="min-h-screen flex bg-[var(--bg)] text-[var(--text-primary)]">
      {/* WCAG 2.2 AA Skip link */}
      <a
        href="#conteudo-principal"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] bg-[#004D32] text-[#C5F64A] px-4 py-2 text-sm font-semibold"
      >
        Pular para o conteúdo principal
      </a>

      {/* Desktop Collapsible Sidebar */}
      <aside
        aria-label="Navegação principal"
        className={`hidden lg:flex flex-col shrink-0 border-r border-[var(--border)] bg-[var(--surface)] transition-[width] duration-200 ${
          sidebarCollapsed ? 'w-[72px]' : 'w-[244px]'
        }`}
      >
        <div className="h-14 px-4 flex items-center justify-between border-b border-[var(--border)]">
          <Link to="/" className="flex items-center gap-2.5 min-w-0">
            <TerraCarMark className="w-7 h-7 shrink-0" />
            {!sidebarCollapsed && (
              <span className="font-display font-bold text-base tracking-tight whitespace-nowrap">
                Terra CAR
              </span>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label={sidebarCollapsed ? 'Expandir barra lateral' : 'Recolher barra lateral'}
            className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            {sidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-0.5">
          <NavLink
            to="/"
            end
            className={({isActive}) =>
              `flex items-center gap-3 px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-[#004D32] text-[#C5F64A]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]'
              }`
            }
          >
            <Home className="w-4 h-4 shrink-0" aria-hidden="true" />
            {!sidebarCollapsed && <span>Início</span>}
          </NavLink>

          <div className="pt-2 pb-1 px-3">
            {!sidebarCollapsed && (
              <span className="text-[11px] font-mono text-[var(--text-muted)]">Módulos</span>
            )}
          </div>

          {EIGHT_MODULES.map((mod) => {
            const Icon = mod.icon;
            return (
              <NavLink
                key={mod.to}
                to={mod.to}
                title={sidebarCollapsed ? mod.label : undefined}
                className={({isActive}) =>
                  `flex items-center gap-3 px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-[#004D32] text-[#C5F64A]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                {!sidebarCollapsed && <span>{mod.label}</span>}
              </NavLink>
            );
          })}

          <div className="pt-4 mt-4 border-t border-[var(--border)] space-y-0.5">
            <NavLink
              to="/favoritos"
              className={({isActive}) =>
                `flex items-center gap-3 px-3 py-2 text-xs font-medium whitespace-nowrap ${
                  isActive
                    ? 'bg-[var(--surface-subtle)] text-[var(--text-primary)] font-semibold'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`
              }
            >
              <Star className="w-4 h-4 shrink-0" aria-hidden="true" />
              {!sidebarCollapsed && <span>Favoritos</span>}
            </NavLink>
            <NavLink
              to="/sobre"
              className={({isActive}) =>
                `flex items-center gap-3 px-3 py-2 text-xs font-medium whitespace-nowrap ${
                  isActive
                    ? 'bg-[var(--surface-subtle)] text-[var(--text-primary)] font-semibold'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`
              }
            >
              <Info className="w-4 h-4 shrink-0" aria-hidden="true" />
              {!sidebarCollapsed && <span>Sobre e Transparência</span>}
            </NavLink>
          </div>
        </nav>

        <div className="p-3 border-t border-[var(--border)] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            className="flex items-center gap-2 px-2.5 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] w-full"
            aria-label={prefs.theme === 'light' ? 'Ativar tema escuro' : 'Ativar tema claro'}
          >
            {prefs.theme === 'light' ? (
              <Moon className="w-4 h-4 shrink-0" />
            ) : (
              <Sun className="w-4 h-4 shrink-0" />
            )}
            {!sidebarCollapsed && (
              <span className="whitespace-nowrap">
                {prefs.theme === 'light' ? 'Tema escuro' : 'Tema claro'}
              </span>
            )}
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Clean 3-Zone Top Bar */}
        <header className="sticky top-0 z-30 h-14 bg-[var(--surface)] border-b border-[var(--border)] px-4 lg:px-6 flex items-center justify-between gap-4">
          {/* Zone 1: Mobile brand OR Desktop breadcrumb */}
          <div className="flex items-center gap-3 min-w-0">
            <Link to="/" className="lg:hidden flex items-center gap-2 shrink-0">
              <TerraCarMark className="w-7 h-7" />
              <span className="font-display font-bold text-base tracking-tight whitespace-nowrap">
                Terra CAR
              </span>
            </Link>
            <nav aria-label="Caminho de navegação" className="hidden lg:flex items-center gap-2 text-xs text-[var(--text-muted)]">
              <Link to="/" className="hover:text-[var(--text-primary)] whitespace-nowrap">
                Terra CAR
              </Link>
              <span aria-hidden="true">/</span>
              <span className="font-medium text-[var(--text-primary)] whitespace-nowrap">
                {currentTitle}
              </span>
            </nav>
          </div>

          {/* Zone 2: Global territorial search trigger */}
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="flex items-center justify-between gap-3 w-full max-w-xs md:max-w-sm border border-[var(--border)] bg-[var(--bg)] hover:border-[var(--border-strong)] px-3 py-1.5 text-xs text-[var(--text-muted)] min-h-[38px] transition-colors"
            aria-label="Buscar município, UF ou código IBGE"
          >
            <span className="flex items-center gap-2 truncate">
              <Search className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">Buscar território ou código IBGE...</span>
            </span>
            <kbd className="hidden sm:inline font-mono text-[10px] text-[var(--text-muted)]">
              Ctrl K
            </kbd>
          </button>

          {/* Zone 3: Primary action / PWA install */}
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton compact />
            <Link
              to="/consulta"
              className="hidden sm:inline-flex items-center bg-[#171A17] dark:bg-[#C5F64A] text-[#F6F6F0] dark:text-[#171A17] hover:opacity-90 px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 min-h-[38px]"
            >
              Consultar dados
            </Link>
          </div>
        </header>

        {/* Non-intrusive offline connectivity alert */}
        {!isOnline && (
          <div
            role="status"
            className="bg-[#FFB43B] text-[#171A17] px-4 py-2 text-xs font-medium flex items-center justify-center gap-2"
          >
            <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              Modo offline — exibindo dados públicos previamente armazenados no cache local.
            </span>
          </div>
        )}

        {/* Main Content Viewport */}
        <main
          id="conteudo-principal"
          className={`flex-1 min-w-0 ${isFullBleedMap ? '' : 'pb-20 lg:pb-12'}`}
        >
          {children}
        </main>

        {/* Quiet Editorial Footer (hidden on full-bleed map) */}
        {!isFullBleedMap && (
          <footer className="hidden lg:block border-t border-[var(--border)] bg-[var(--surface)] px-8 py-8 text-xs text-[var(--text-secondary)]">
            <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <p className="font-display font-semibold text-sm text-[var(--text-primary)]">
                  Terra CAR — Inteligência territorial aberta.
                </p>
                <p className="mt-1 text-[var(--text-muted)]">
                  Solução independente em desenvolvimento para o InovaCAR (Enap e parceiros — Desafio 3). Não representa portal oficial do Governo Federal.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-5">
                <Link to="/sobre" className="hover:text-[var(--text-primary)] whitespace-nowrap">
                  Transparência e Metodologia
                </Link>
                <Link to="/preferencias" className="hover:text-[var(--text-primary)] whitespace-nowrap">
                  Preferências e Acessibilidade
                </Link>
                <Link to="/dados" className="hover:text-[var(--text-primary)] whitespace-nowrap">
                  OpenAPI 3.1
                </Link>
                <Link to="/saber" className="hover:text-[var(--text-primary)] whitespace-nowrap">
                  Base Legal
                </Link>
              </div>
            </div>
          </footer>
        )}
      </div>

      {/* Mobile Fixed Bottom Navigation Bar — 5 Destinations (Section 11) */}
      <nav
        aria-label="Navegação inferior móvel"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[var(--surface)] border-t border-[var(--border)] pb-safe"
      >
        <div className="grid grid-cols-5 h-14">
          {[
            {to: '/', label: 'Início', icon: Home, end: true},
            {to: '/atlas', label: 'Atlas', icon: Compass},
            {to: '/consulta', label: 'Consulta', icon: FileSearch},
            {to: '/indicadores', label: 'Indicadores', icon: BarChart3},
          ].map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({isActive}) =>
                  `flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[10px] font-medium ${
                    isActive
                      ? 'text-[#004D32] dark:text-[#C5F64A] font-semibold'
                      : 'text-[var(--text-muted)]'
                  }`
                }
              >
                <Icon className="w-5 h-5" aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            aria-label="Abrir mais módulos e configurações"
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[10px] font-medium ${
              moreOpen ? 'text-[#004D32] dark:text-[#C5F64A] font-semibold' : 'text-[var(--text-muted)]'
            }`}
          >
            <Menu className="w-5 h-5" aria-hidden="true" />
            <span>Mais</span>
          </button>
        </div>
      </nav>

      {/* Mobile "Mais" Bottom Sheet */}
      {moreOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/60 flex items-end"
          role="dialog"
          aria-modal="true"
          aria-label="Mais módulos da Terra CAR"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="w-full bg-[var(--surface)] border-t border-[var(--border-strong)] p-5 pb-8 max-h-[82vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border)]">
              <span className="font-display font-semibold text-base">Todos os módulos</span>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Fechar menu"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-3 grid grid-cols-1 divide-y divide-[var(--border)]">
              {[
                ...EIGHT_MODULES.filter((m) =>
                  ['/evolucao', '/narrativas', '/monitor', '/saber', '/dados'].includes(m.to)
                ),
                {to: '/favoritos', label: 'Favoritos', description: 'Territórios e consultas salvos localmente', icon: Star},
                {to: '/preferencias', label: 'Preferências', description: 'Tema, acessibilidade e baixo consumo', icon: Sun},
                {to: '/sobre', label: 'Sobre e Transparência', description: 'Metodologia, privacidade e InovaCAR', icon: Info},
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.to}
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      navigate(item.to);
                    }}
                    className="flex items-center gap-3.5 py-3.5 text-left min-h-[52px]"
                  >
                    <Icon className="w-5 h-5 text-[#004D32] dark:text-[#C5F64A] shrink-0" />
                    <div>
                      <div className="text-sm font-semibold">{item.label}</div>
                      <div className="text-xs text-[var(--text-muted)]">{item.description}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 pt-4 border-t border-[var(--border)] flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={toggleTheme}
                className="flex items-center gap-2 border border-[var(--border)] px-3.5 py-2.5 text-xs font-medium min-h-[44px]"
              >
                {prefs.theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
                <span>{prefs.theme === 'light' ? 'Tema escuro' : 'Tema claro'}</span>
              </button>
              <PWAInstallButton />
            </div>
          </div>
        </div>
      )}

      {/* Global Territorial Search Dialog */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-start justify-center p-4 pt-16 sm:pt-24"
          role="dialog"
          aria-modal="true"
          aria-label="Busca territorial global"
          onClick={() => setSearchOpen(false)}
        >
          <div
            className="w-full max-w-xl bg-[var(--surface)] border border-[var(--border-strong)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 px-4 py-3 border-b border-[var(--border)]">
              <Search className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
              <input
                type="search"
                autoFocus
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Digite o nome de um município do RJ, UF, bioma ou código IBGE..."
                className="w-full bg-transparent text-sm text-[var(--text-primary)] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Fechar busca"
                className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto divide-y divide-[var(--border)]">
              {searching && (
                <div className="px-4 py-6 text-xs text-[var(--text-muted)]">Pesquisando na base IBGE...</div>
              )}
              {!searching && searchText.trim() === '' && (
                <div className="p-4 text-xs text-[var(--text-secondary)] space-y-2">
                  <p className="font-mono text-[11px] text-[var(--text-muted)]">Sugestões rápidas (Piloto RJ & Brasil)</p>
                  <div className="flex flex-wrap gap-2">
                    {['Petrópolis', 'Campos dos Goytacazes', 'Nova Friburgo', 'Rio de Janeiro', 'Mata Atlântica', '3303906'].map(
                      (term) => (
                        <button
                          key={term}
                          type="button"
                          onClick={() => setSearchText(term)}
                          className="border border-[var(--border)] hover:border-[var(--border-strong)] px-2.5 py-1.5 text-xs"
                        >
                          {term}
                        </button>
                      )
                    )}
                  </div>
                </div>
              )}
              {!searching && searchText.trim() !== '' && searchResults.length === 0 && (
                <div className="px-4 py-6 text-xs text-[var(--text-muted)]">
                  Nenhum território encontrado para &ldquo;{searchText}&rdquo;.
                </div>
              )}
              {searchResults.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setSearchOpen(false);
                    setSearchText('');
                    navigate(`/atlas?territory=${encodeURIComponent(t.id)}`);
                  }}
                  className="w-full px-4 py-3 text-left hover:bg-[var(--surface-subtle)] flex items-center justify-between gap-4"
                >
                  <div>
                    <div className="text-sm font-semibold">{t.nome}</div>
                    <div className="text-xs text-[var(--text-muted)]">
                      {t.nivel.toUpperCase()} · {t.regiao} · {t.biomaPredominante}
                    </div>
                  </div>
                  <span className="font-mono text-xs tabular-nums text-[var(--text-secondary)]">
                    IBGE {t.codigoIbge}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
