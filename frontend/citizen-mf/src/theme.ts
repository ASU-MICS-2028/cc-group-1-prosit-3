import { useEffect, useState } from 'react';

/** The citizen app's colour scheme: follow the phone, or always light / dark. Kept on this device. */
export type CitizenTheme = 'system' | 'light' | 'dark';

const KEY = 'smartcity.citizenTheme';
const EVENT = 'smartcity:citizen-theme';

const read = (): CitizenTheme => {
  const v = window.localStorage.getItem(KEY);
  return v === 'light' || v === 'dark' ? v : 'system';
};

const prefersDark = (): boolean => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;

export function setCitizenTheme(theme: CitizenTheme): void {
  window.localStorage.setItem(KEY, theme);
  window.dispatchEvent(new Event(EVENT));
}

/** Current choice and whether the app should draw dark now; updates when the choice or the phone changes. */
export function useCitizenTheme(): { theme: CitizenTheme; dark: boolean } {
  const [theme, setTheme] = useState<CitizenTheme>(read);
  const [systemDark, setSystemDark] = useState<boolean>(prefersDark);

  useEffect(() => {
    const onChoice = (): void => setTheme(read());
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    const onMedia = (e: MediaQueryListEvent): void => setSystemDark(e.matches);
    window.addEventListener(EVENT, onChoice);
    window.addEventListener('storage', onChoice);
    media?.addEventListener('change', onMedia);
    return () => {
      window.removeEventListener(EVENT, onChoice);
      window.removeEventListener('storage', onChoice);
      media?.removeEventListener('change', onMedia);
    };
  }, []);

  return { theme, dark: theme === 'dark' || (theme === 'system' && systemDark) };
}
