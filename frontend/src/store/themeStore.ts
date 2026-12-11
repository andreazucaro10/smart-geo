import { create } from 'zustand';
import { persist } from 'zustand/middleware';

// Cambio tema senza transizioni: evita di animare i colori di migliaia di elementi
const applicaTema = (isDark: boolean) => {
  const html = document.documentElement;
  html.classList.add('cambio-tema');
  html.classList.toggle('dark', isDark);
  requestAnimationFrame(() => requestAnimationFrame(() => html.classList.remove('cambio-tema')));
};

interface ThemeStore {
  isDark: boolean;
  toggleTheme: () => void;
  setTheme: (isDark: boolean) => void;
}

export const useThemeStore = create<ThemeStore>()(
  persist(
    (set) => ({
      isDark: false,
      toggleTheme: () => set((state) => {
        const newIsDark = !state.isDark;
        applicaTema(newIsDark);
        return { isDark: newIsDark };
      }),
      setTheme: (isDark) => set(() => {
        applicaTema(isDark);
        return { isDark };
      }),
    }),
    {
      name: 'theme-storage',
      onRehydrateStorage: () => (state) => {
        // Applica il tema salvato al caricamento
        if (state?.isDark) {
          document.documentElement.classList.add('dark');
        } else {
          document.documentElement.classList.remove('dark');
        }
      },
    }
  )
); 