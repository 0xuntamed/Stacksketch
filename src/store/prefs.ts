import { create } from 'zustand';
import { readSetting, writeSetting } from '../lib/storage';

export type Theme = 'system' | 'light' | 'dark';

type Prefs = {
  theme: Theme;
  systemDark: boolean;
  snap: boolean;
  setTheme: (theme: Theme) => void;
  toggleSnap: () => void;
};

const media = window.matchMedia('(prefers-color-scheme: dark)');

function storedTheme(): Theme {
  const value = readSetting('theme');
  return value === 'light' || value === 'dark' ? value : 'system';
}

export const usePrefs = create<Prefs>()((set, get) => ({
  theme: storedTheme(),
  systemDark: media.matches,
  snap: readSetting('snap') !== 'off',
  setTheme: (theme) => {
    writeSetting('theme', theme);
    set({ theme });
  },
  toggleSnap: () => {
    const snap = !get().snap;
    writeSetting('snap', snap ? 'on' : 'off');
    set({ snap });
  },
}));

const isDark = (s: Prefs) => (s.theme === 'system' ? s.systemDark : s.theme === 'dark');

export const useIsDark = () => usePrefs(isDark);

media.addEventListener('change', (e) => usePrefs.setState({ systemDark: e.matches }));
usePrefs.subscribe((s) => {
  document.documentElement.dataset.theme = isDark(s) ? 'dark' : 'light';
});
