import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Language, Theme, GameStrategy, Basemap } from '../types';

interface SettingsState {
  language: Language;
  theme: Theme;
  gameStrategy: GameStrategy;
  showLabels: boolean;
  showFoundNames: boolean; // keep the found region/city's name visible on the map
  soundEnabled: boolean;
  /** Metodik o'yinlar (metodik.html) uchun o'zbekcha "yangi lotin" yozuvi */
  uzNewLatin: boolean;
  basemap: Basemap;
  setLanguage: (lang: Language) => void;
  setTheme: (theme: Theme) => void;
  setGameStrategy: (s: GameStrategy) => void;
  setShowLabels: (v: boolean) => void;
  setShowFoundNames: (v: boolean) => void;
  setSoundEnabled: (v: boolean) => void;
  setUzNewLatin: (v: boolean) => void;
  setBasemap: (b: Basemap) => void;
  toggleTheme: () => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set, get) => ({
      language: 'uz',
      theme: 'dark',
      gameStrategy: 'seterra',
      showLabels: true,
      showFoundNames: true,
      soundEnabled: true,
      uzNewLatin: false,
      basemap: 'plain',
      setLanguage: (language) => set({ language }),
      setTheme: (theme) => set({ theme }),
      setGameStrategy: (gameStrategy) => set({ gameStrategy }),
      setShowLabels: (showLabels) => set({ showLabels }),
      setShowFoundNames: (showFoundNames) => set({ showFoundNames }),
      setSoundEnabled: (soundEnabled) => set({ soundEnabled }),
      setUzNewLatin: (uzNewLatin) => set({ uzNewLatin }),
      setBasemap: (basemap) => set({ basemap }),
      toggleTheme: () => set({ theme: get().theme === 'light' ? 'dark' : 'light' }),
    }),
    { name: 'geo-settings' }
  )
);
