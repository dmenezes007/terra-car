import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {lazy, Suspense, useEffect, useState} from 'react';
import {BrowserRouter, Navigate, Route, Routes} from 'react-router-dom';
import {AppShell} from './components/AppShell';
import {PreferencesProvider} from './hooks/usePreferences';
import {InicioPage} from './modules/inicio/InicioPage';

// Code splitting for analytical, cartographic, and editorial modules (Section 29)
const AtlasPage = lazy(() => import('./modules/atlas/AtlasPage').then((m) => ({default: m.AtlasPage})));
const IndicadoresPage = lazy(() =>
  import('./modules/indicadores/IndicadoresPage').then((m) => ({default: m.IndicadoresPage}))
);
const EvolucaoPage = lazy(() =>
  import('./modules/evolucao/EvolucaoPage').then((m) => ({default: m.EvolucaoPage}))
);
const ConsultaPage = lazy(() =>
  import('./modules/consulta/ConsultaPage').then((m) => ({default: m.ConsultaPage}))
);
const NarrativasPage = lazy(() =>
  import('./modules/narrativas/NarrativasPage').then((m) => ({default: m.NarrativasPage}))
);
const MonitorPage = lazy(() =>
  import('./modules/monitor/MonitorPage').then((m) => ({default: m.MonitorPage}))
);
const SaberPage = lazy(() => import('./modules/saber/SaberPage').then((m) => ({default: m.SaberPage})));
const DadosPage = lazy(() => import('./modules/dados/DadosPage').then((m) => ({default: m.DadosPage})));
const FavoritosPage = lazy(() =>
  import('./modules/complementares/ComplementaryPages').then((m) => ({default: m.FavoritosPage}))
);
const PreferenciasPage = lazy(() =>
  import('./modules/complementares/ComplementaryPages').then((m) => ({default: m.PreferenciasPage}))
);
const SobrePage = lazy(() =>
  import('./modules/complementares/ComplementaryPages').then((m) => ({default: m.SobrePage}))
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function ModuleSkeleton() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-4">
      <div className="h-8 w-64 bg-[var(--surface-subtle)] animate-pulse" />
      <div className="h-4 w-96 max-w-full bg-[var(--surface-subtle)] animate-pulse" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4">
        <div className="h-44 border border-[var(--border)] bg-[var(--surface)] animate-pulse" />
        <div className="h-44 border border-[var(--border)] bg-[var(--surface)] animate-pulse" />
        <div className="h-44 border border-[var(--border)] bg-[var(--surface)] animate-pulse" />
      </div>
    </div>
  );
}

function PWAUpdateBanner() {
  const [needRefresh, setNeedRefresh] = useState(false);
  const [updateFn, setUpdateFn] = useState<(() => Promise<void>) | null>(null);

  useEffect(() => {
    let active = true;
    import('virtual:pwa-register')
      .then(({registerSW}) => {
        if (!active) return;
        const updateSW = registerSW({
          onNeedRefresh() {
            setNeedRefresh(true);
          },
        });
        setUpdateFn(() => () => updateSW(true));
      })
      .catch(() => {
        // Ignore if service worker registration is unavailable in environment
      });
    return () => {
      active = false;
    };
  }, []);

  if (!needRefresh || !updateFn) return null;

  return (
    <div
      role="status"
      className="fixed bottom-16 lg:bottom-4 right-4 z-50 bg-[#004D32] text-[#F6F6F0] border border-[#C5F64A] px-4 py-3 text-xs flex items-center gap-3"
    >
      <span>Nova versão da Terra CAR disponível.</span>
      <button
        type="button"
        onClick={() => void updateFn()}
        className="bg-[#C5F64A] text-[#171A17] px-3 py-1 font-semibold"
      >
        Atualizar
      </button>
    </div>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <PreferencesProvider>
        <BrowserRouter>
          <AppShell>
            <Suspense fallback={<ModuleSkeleton />}>
              <Routes>
                <Route path="/" element={<InicioPage />} />
                <Route path="/atlas" element={<AtlasPage />} />
                <Route path="/indicadores" element={<IndicadoresPage />} />
                <Route path="/evolucao" element={<EvolucaoPage />} />
                <Route path="/consulta" element={<ConsultaPage />} />
                <Route path="/narrativas" element={<NarrativasPage />} />
                <Route path="/monitor" element={<MonitorPage />} />
                <Route path="/saber" element={<SaberPage />} />
                <Route path="/dados" element={<DadosPage />} />
                <Route path="/favoritos" element={<FavoritosPage />} />
                <Route path="/preferencias" element={<PreferenciasPage />} />
                <Route path="/sobre" element={<SobrePage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
            <PWAUpdateBanner />
          </AppShell>
        </BrowserRouter>
      </PreferencesProvider>
    </QueryClientProvider>
  );
}
