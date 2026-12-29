import React, { Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppShell } from './app/AppShell';
import { AppStateProvider } from './state/AppStateContext';

// Strict route-based lazy loading: Three.js + GSAP are NEVER loaded on analytical routes
const ExperienceJourneyPage = React.lazy(() =>
  import('./cinematic/ExperienceJourneyPage').then((m) => ({ default: m.ExperienceJourneyPage })),
);
const AtlasPage = React.lazy(() =>
  import('./modules/atlas/AtlasPage').then((m) => ({ default: m.AtlasPage })),
);
const IndicadoresPage = React.lazy(() =>
  import('./modules/indicadores/IndicadoresPage').then((m) => ({ default: m.IndicadoresPage })),
);
const EvolucaoPage = React.lazy(() =>
  import('./modules/evolucao/EvolucaoPage').then((m) => ({ default: m.EvolucaoPage })),
);
const ConsultaPage = React.lazy(() =>
  import('./modules/consulta/ConsultaPage').then((m) => ({ default: m.ConsultaPage })),
);
const NarrativasPage = React.lazy(() =>
  import('./modules/narrativas/NarrativasPage').then((m) => ({ default: m.NarrativasPage })),
);
const MonitorPage = React.lazy(() =>
  import('./modules/monitor/MonitorPage').then((m) => ({ default: m.MonitorPage })),
);
const SaberPage = React.lazy(() =>
  import('./modules/saber/SaberPage').then((m) => ({ default: m.SaberPage })),
);
const DadosPage = React.lazy(() =>
  import('./modules/dados/DadosPage').then((m) => ({ default: m.DadosPage })),
);
const MetodologiaPage = React.lazy(() =>
  import('./modules/institucional/InstitutionalPages').then((m) => ({ default: m.MetodologiaPage })),
);
const TransparenciaPage = React.lazy(() =>
  import('./modules/institucional/InstitutionalPages').then((m) => ({ default: m.TransparenciaPage })),
);
const SobrePage = React.lazy(() =>
  import('./modules/institucional/InstitutionalPages').then((m) => ({ default: m.SobrePage })),
);
const AcessibilidadePage = React.lazy(() =>
  import('./modules/institucional/InstitutionalPages').then((m) => ({ default: m.AcessibilidadePage })),
);
const PrivacidadePage = React.lazy(() =>
  import('./modules/institucional/InstitutionalPages').then((m) => ({ default: m.PrivacidadePage })),
);
const SalaEvidenciasPage = React.lazy(() =>
  import('./modules/evidencias/SalaEvidenciasPage').then((m) => ({ default: m.SalaEvidenciasPage })),
);

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);
  return null;
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message || 'Erro inesperado ao renderizar o módulo.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="max-w-2xl mx-auto px-6 py-20 text-center">
          <h1 className="font-display text-2xl font-bold text-[#171A17]">
            Não foi possível carregar esta visualização
          </h1>
          <p className="mt-3 text-sm text-[#434E46]">{this.state.message}</p>
          <a
            href="/atlas"
            className="inline-block mt-6 px-4 py-2 text-sm font-medium bg-[#004D32] text-white rounded-lg hover:bg-[#003b26]"
          >
            Abrir Atlas geoespacial
          </a>
        </div>
      );
    }
    return this.props.children;
  }
}

const RouteFallback: React.FC<{ dark?: boolean }> = ({ dark = false }) => (
  <div
    className={`min-h-[60vh] flex items-center justify-center px-6 text-sm ${
      dark ? 'bg-[#142D28] text-[#E8EAE2]/80' : 'text-[#5C6860]'
    }`}
  >
    Carregando módulo Terra CAR...
  </div>
);

function RoutedApp() {
  const location = useLocation();
  const isCinematicRoute = location.pathname === '/' || location.pathname === '/jornada';

  return (
    <AppShell cinematicMode={isCinematicRoute}>
      <ScrollToTop />
      <AppErrorBoundary>
        <Suspense fallback={<RouteFallback dark={isCinematicRoute} />}>
          <Routes>
            {/* Experience Layer A — Immersive Journey */}
            <Route path="/" element={<ExperienceJourneyPage />} />
            <Route path="/jornada" element={<ExperienceJourneyPage />} />

            {/* Experience Layer B — 8 Territorial Intelligence Modules */}
            <Route path="/atlas" element={<AtlasPage />} />
            <Route path="/indicadores" element={<IndicadoresPage />} />
            <Route path="/evolucao" element={<EvolucaoPage />} />
            <Route path="/consulta" element={<ConsultaPage />} />
            <Route path="/narrativas" element={<NarrativasPage />} />
            <Route path="/narrativas/:slug" element={<NarrativasPage />} />
            <Route path="/monitor" element={<MonitorPage />} />
            <Route path="/saber" element={<SaberPage />} />
            <Route path="/dados" element={<DadosPage />} />

            {/* Institutional & Governance Routes */}
            <Route path="/metodologia" element={<MetodologiaPage />} />
            <Route path="/transparencia" element={<TransparenciaPage />} />
            <Route path="/sobre" element={<SobrePage />} />
            <Route path="/acessibilidade" element={<AcessibilidadePage />} />
            <Route path="/privacidade" element={<PrivacidadePage />} />
            <Route path="/evidencias" element={<SalaEvidenciasPage />} />

            {/* Catch-all fallback */}
            <Route path="*" element={<Navigate to="/atlas" replace />} />
          </Routes>
        </Suspense>
      </AppErrorBoundary>
    </AppShell>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppStateProvider>
        <RoutedApp />
      </AppStateProvider>
    </BrowserRouter>
  );
}
