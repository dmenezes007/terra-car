export interface SavedQueryItem {
  id: string;
  label: string;
  dataset: string;
  paramsSummary: string;
  urlPath: string;
  savedAt: string;
}

export interface FavoriteTerritory {
  id: string;
  codigoIbge: string;
  nome: string;
  nivel: string;
  ufSigla?: string;
  savedAt: string;
}

export interface UserPreferences {
  theme: 'light' | 'dark';
  reduceMotion: boolean;
  lowDataMode: boolean;
  locale: 'pt-BR';
}

const PREFS_KEY = 'terracar:prefs:v1';
const FAVORITES_KEY = 'terracar:favorites:v1';
const QUERIES_KEY = 'terracar:queries:v1';

export function loadPreferences(): UserPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) {
      return {
        theme: 'light',
        reduceMotion:
          typeof window !== 'undefined' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        lowDataMode: false,
        locale: 'pt-BR',
      };
    }
    return {...{theme: 'light', reduceMotion: false, lowDataMode: false, locale: 'pt-BR' as const}, ...JSON.parse(raw)};
  } catch {
    return {theme: 'light', reduceMotion: false, lowDataMode: false, locale: 'pt-BR'};
  }
}

export function savePreferences(prefs: UserPreferences) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadFavorites(): FavoriteTerritory[] {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    return raw ? (JSON.parse(raw) as FavoriteTerritory[]) : [];
  } catch {
    return [];
  }
}

export function saveFavorites(items: FavoriteTerritory[]) {
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(items.slice(0, 40)));
  } catch {
    // Ignore
  }
}

export function loadRecentQueries(): SavedQueryItem[] {
  try {
    const raw = localStorage.getItem(QUERIES_KEY);
    return raw ? (JSON.parse(raw) as SavedQueryItem[]) : [];
  } catch {
    return [];
  }
}

export function saveRecentQueries(items: SavedQueryItem[]) {
  try {
    localStorage.setItem(QUERIES_KEY, JSON.stringify(items.slice(0, 25)));
  } catch {
    // Ignore
  }
}
