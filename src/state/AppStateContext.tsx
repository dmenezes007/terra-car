import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { PerspectiveId } from '../types/terracar';

export type QualityProfile = 'high' | 'standard' | 'light' | 'fallback';
export type BiomePreset = 'mata-atlantica' | 'amazonia' | 'cerrado' | 'caatinga' | 'pantanal' | 'pampa';

export interface PerspectiveProfile {
  id: PerspectiveId;
  label: string;
  shortLabel: string;
  focus: string;
  recommendedPath: string;
  boundaryNote?: string;
}

export const PERSPECTIVES: readonly PerspectiveProfile[] = [
  {
    id: 'administracao_publica',
    label: 'Administração Pública',
    shortLabel: 'Gestão Pública',
    focus: 'Prioriza síntese municipal, monitoramento operacional de conectores e conformidade federativa.',
    recommendedPath: '/indicadores',
  },
  {
    id: 'pesquisa',
    label: 'Pesquisa e Academia',
    shortLabel: 'Pesquisa',
    focus: 'Prioriza consultas granulares reproduzíveis, semântica espacial explícita, exportação OOXML/GeoJSON e API OpenAPI.',
    recommendedPath: '/consulta',
  },
  {
    id: 'meio_ambiente',
    label: 'Meio Ambiente e Restauração',
    shortLabel: 'Meio Ambiente',
    focus: 'Prioriza leitura cartográfica em camadas, APP, Reserva Legal (esquema demonstrativo) e evolução territorial 2014–2023.',
    recommendedPath: '/atlas',
  },
  {
    id: 'credito_sustentavel',
    label: 'Crédito Sustentável e Conformidade',
    shortLabel: 'Crédito Sustentável',
    focus: 'Facilita verificação transparente de atributos públicos, proveniência e regras do Código Florestal (Lei nº 12.651/2012).',
    recommendedPath: '/saber',
    boundaryNote:
      'Apenas leitura pública e rastreabilidade documental: o Terra CAR não realiza pontuação, classificação de risco ou aprovação automatizada de crédito rural.',
  },
  {
    id: 'sociedade',
    label: 'Sociedade e Jornalismo de Dados',
    shortLabel: 'Sociedade',
    focus: 'Prioriza narrativas territoriais guiadas, indicadores legíveis e transparência metodológica.',
    recommendedPath: '/narrativas',
  },
] as const;

export interface SavedQueryBookmark {
  id: string;
  label: string;
  dataset: 'municipios_rj' | 'estados_br' | 'demonstracao_parcelas_car';
  params: Record<string, unknown>;
  savedAt: string;
}

interface AppContextValue {
  selectedTerritoryId: string;
  selectedTerritoryName: string;
  setSelectedTerritory: (id: string, name: string) => void;
  perspective: PerspectiveId;
  activePerspectiveProfile: PerspectiveProfile;
  setPerspective: (id: PerspectiveId) => void;
  selectedPeriod: string;
  setSelectedPeriod: (period: string) => void;
  activeLayers: string[];
  toggleActiveLayer: (layerId: string) => void;
  reducedMotion: boolean;
  setReducedMotion: (val: boolean) => void;
  qualityProfile: QualityProfile;
  setQualityProfile: (profile: QualityProfile) => void;
  biomePreset: BiomePreset;
  setBiomePreset: (preset: BiomePreset) => void;
  soundEnabled: boolean;
  setSoundEnabled: (val: boolean) => void;
  favorites: string[];
  toggleFavorite: (id: string) => void;
  savedQueries: SavedQueryBookmark[];
  saveQueryBookmark: (bookmark: Omit<SavedQueryBookmark, 'id' | 'savedAt'>) => void;
  removeQueryBookmark: (id: string) => void;
  hasVisitedJourney: boolean;
  markJourneyVisited: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const PREFS_STORAGE_KEY = 'terracar.preferences.v1';

interface StoredPrefs {
  perspective?: PerspectiveId;
  selectedPeriod?: string;
  reducedMotion?: boolean;
  qualityProfile?: QualityProfile;
  favorites?: string[];
  savedQueries?: SavedQueryBookmark[];
  hasVisitedJourney?: boolean;
}

function loadPrefs(): StoredPrefs {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as StoredPrefs) : {};
  } catch {
    return {};
  }
}

export const AppStateProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initial = useMemo(() => loadPrefs(), []);
  const systemReducedMotion =
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const [selectedTerritoryId, setSelectedTerritoryId] = useState<string>('33');
  const [selectedTerritoryName, setSelectedTerritoryName] = useState<string>('Rio de Janeiro (Piloto)');
  const [perspective, setPerspective] = useState<PerspectiveId>(
    initial.perspective ?? 'administracao_publica',
  );
  const [selectedPeriod, setSelectedPeriod] = useState<string>(initial.selectedPeriod ?? '2014–2023');
  const [activeLayers, setActiveLayers] = useState<string[]>(['rj_municipios', 'car_demo_parcelas']);
  const [reducedMotion, setReducedMotionState] = useState<boolean>(
    initial.reducedMotion ?? systemReducedMotion,
  );
  const [qualityProfile, setQualityProfileState] = useState<QualityProfile>(
    initial.qualityProfile ?? (systemReducedMotion ? 'fallback' : 'standard'),
  );
  const [biomePreset, setBiomePreset] = useState<BiomePreset>('mata-atlantica');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false); // Always disabled by default
  const [favorites, setFavorites] = useState<string[]>(initial.favorites ?? ['33', '3301009', '3305802']);
  const [savedQueries, setSavedQueries] = useState<SavedQueryBookmark[]>(initial.savedQueries ?? []);
  const [hasVisitedJourney, setHasVisitedJourney] = useState<boolean>(initial.hasVisitedJourney ?? false);

  useEffect(() => {
    document.documentElement.classList.toggle('reduced-motion', reducedMotion);
  }, [reducedMotion]);

  useEffect(() => {
    try {
      const payload: StoredPrefs = {
        perspective,
        selectedPeriod,
        reducedMotion,
        qualityProfile,
        favorites,
        savedQueries,
        hasVisitedJourney,
      };
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [perspective, selectedPeriod, reducedMotion, qualityProfile, favorites, savedQueries, hasVisitedJourney]);

  const setSelectedTerritory = useCallback((id: string, name: string) => {
    setSelectedTerritoryId(id);
    setSelectedTerritoryName(name);
  }, []);

  const toggleActiveLayer = useCallback((layerId: string) => {
    setActiveLayers((prev) =>
      prev.includes(layerId) ? prev.filter((id) => id !== layerId) : [...prev, layerId],
    );
  }, []);

  const setReducedMotion = useCallback((val: boolean) => {
    setReducedMotionState(val);
    if (val) setQualityProfileState('fallback');
  }, []);

  const setQualityProfile = useCallback((profile: QualityProfile) => {
    setQualityProfileState(profile);
    if (profile !== 'fallback') setReducedMotionState(false);
  }, []);

  const toggleFavorite = useCallback((id: string) => {
    setFavorites((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  }, []);

  const saveQueryBookmark = useCallback((bookmark: Omit<SavedQueryBookmark, 'id' | 'savedAt'>) => {
    setSavedQueries((prev) => [
      {
        ...bookmark,
        id: `bm_${Date.now().toString(36)}`,
        savedAt: new Date().toISOString(),
      },
      ...prev.slice(0, 14),
    ]);
  }, []);

  const removeQueryBookmark = useCallback((id: string) => {
    setSavedQueries((prev) => prev.filter((q) => q.id !== id));
  }, []);

  const markJourneyVisited = useCallback(() => {
    setHasVisitedJourney(true);
  }, []);

  const activePerspectiveProfile = useMemo(
    () => PERSPECTIVES.find((p) => p.id === perspective) ?? PERSPECTIVES[0],
    [perspective],
  );

  const value = useMemo<AppContextValue>(
    () => ({
      selectedTerritoryId,
      selectedTerritoryName,
      setSelectedTerritory,
      perspective,
      activePerspectiveProfile,
      setPerspective,
      selectedPeriod,
      setSelectedPeriod,
      activeLayers,
      toggleActiveLayer,
      reducedMotion,
      setReducedMotion,
      qualityProfile,
      setQualityProfile,
      biomePreset,
      setBiomePreset,
      soundEnabled,
      setSoundEnabled,
      favorites,
      toggleFavorite,
      savedQueries,
      saveQueryBookmark,
      removeQueryBookmark,
      hasVisitedJourney,
      markJourneyVisited,
    }),
    [
      selectedTerritoryId,
      selectedTerritoryName,
      setSelectedTerritory,
      perspective,
      activePerspectiveProfile,
      selectedPeriod,
      activeLayers,
      toggleActiveLayer,
      reducedMotion,
      setReducedMotion,
      qualityProfile,
      setQualityProfile,
      biomePreset,
      soundEnabled,
      favorites,
      toggleFavorite,
      savedQueries,
      saveQueryBookmark,
      removeQueryBookmark,
      hasVisitedJourney,
      markJourneyVisited,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useAppState(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useAppState deve ser usado dentro de AppStateProvider');
  return ctx;
}
