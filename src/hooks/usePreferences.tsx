import React, {createContext, useContext, useEffect, useState} from 'react';
import {
  type FavoriteTerritory,
  type SavedQueryItem,
  type UserPreferences,
  loadFavorites,
  loadPreferences,
  loadRecentQueries,
  saveFavorites,
  savePreferences,
  saveRecentQueries,
} from '../lib/storage';

interface PreferencesContextValue {
  prefs: UserPreferences;
  setTheme: (theme: 'light' | 'dark') => void;
  toggleTheme: () => void;
  toggleReduceMotion: () => void;
  toggleLowDataMode: () => void;
  favorites: FavoriteTerritory[];
  toggleFavorite: (item: Omit<FavoriteTerritory, 'savedAt'>) => void;
  isFavorite: (id: string) => boolean;
  recentQueries: SavedQueryItem[];
  addRecentQuery: (q: Omit<SavedQueryItem, 'id' | 'savedAt'>) => void;
  removeRecentQuery: (id: string) => void;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

export function PreferencesProvider({children}: {children: React.ReactNode}) {
  const [prefs, setPrefs] = useState<UserPreferences>(() => loadPreferences());
  const [favorites, setFavorites] = useState<FavoriteTerritory[]>(() => loadFavorites());
  const [recentQueries, setRecentQueries] = useState<SavedQueryItem[]>(() => loadRecentQueries());

  useEffect(() => {
    const root = document.documentElement;
    if (prefs.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    if (prefs.reduceMotion) {
      root.classList.add('reduce-motion');
    } else {
      root.classList.remove('reduce-motion');
    }
    savePreferences(prefs);
  }, [prefs]);

  const setTheme = (theme: 'light' | 'dark') => setPrefs((p) => ({...p, theme}));
  const toggleTheme = () => setPrefs((p) => ({...p, theme: p.theme === 'light' ? 'dark' : 'light'}));
  const toggleReduceMotion = () => setPrefs((p) => ({...p, reduceMotion: !p.reduceMotion}));
  const toggleLowDataMode = () => setPrefs((p) => ({...p, lowDataMode: !p.lowDataMode}));

  const isFavorite = (id: string) => favorites.some((f) => f.id === id);

  const toggleFavorite = (item: Omit<FavoriteTerritory, 'savedAt'>) => {
    setFavorites((prev) => {
      const exists = prev.some((f) => f.id === item.id);
      const next = exists
        ? prev.filter((f) => f.id !== item.id)
        : [{...item, savedAt: new Date().toISOString()}, ...prev];
      saveFavorites(next);
      return next;
    });
  };

  const addRecentQuery = (q: Omit<SavedQueryItem, 'id' | 'savedAt'>) => {
    setRecentQueries((prev) => {
      const next: SavedQueryItem[] = [
        {...q, id: `q-${Date.now()}`, savedAt: new Date().toISOString()},
        ...prev.filter((item) => item.urlPath !== q.urlPath),
      ].slice(0, 20);
      saveRecentQueries(next);
      return next;
    });
  };

  const removeRecentQuery = (id: string) => {
    setRecentQueries((prev) => {
      const next = prev.filter((q) => q.id !== id);
      saveRecentQueries(next);
      return next;
    });
  };

  return (
    <PreferencesContext.Provider
      value={{
        prefs,
        setTheme,
        toggleTheme,
        toggleReduceMotion,
        toggleLowDataMode,
        favorites,
        toggleFavorite,
        isFavorite,
        recentQueries,
        addRecentQuery,
        removeRecentQuery,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences() {
  const ctx = useContext(PreferencesContext);
  if (!ctx) throw new Error('usePreferences must be used within PreferencesProvider');
  return ctx;
}
