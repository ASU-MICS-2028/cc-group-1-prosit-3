import { useEffect, useState } from 'react';

/**
 * The residents' colour scheme from the brand kit: follow the phone, or always light or dark.
 * Kept on this device. The shell and every remote read it, so header, pages and tab bar switch together.
 */
export type ResidentTheme = 'system' | 'light' | 'dark';

const KEY = 'smartcity.citizenTheme';
const EVENT = 'smartcity:citizen-theme';
const ROLE_KEY = 'smartcity.activeRole';
const RESIDENT_ROLES = ['CITIZEN', 'BUSINESS_OWNER'];

const read = (): ResidentTheme => {
  const v = window.localStorage.getItem(KEY);
  return v === 'light' || v === 'dark' ? v : 'system';
};

const prefersDark = (): boolean => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
const isResident = (): boolean => RESIDENT_ROLES.includes(window.localStorage.getItem(ROLE_KEY) ?? '');

export function setResidentTheme(theme: ResidentTheme): void {
  window.localStorage.setItem(KEY, theme);
  window.dispatchEvent(new Event(EVENT));
}

/** The resident's choice and whether to draw dark now; updates when the choice or the phone changes. */
export function useResidentTheme(): { theme: ResidentTheme; dark: boolean } {
  const [theme, setTheme] = useState<ResidentTheme>(read);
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

/** Dark only for residents: staff dashboards stay in the light theme. */
export function useResidentDark(role?: string): boolean {
  const { dark } = useResidentTheme();
  const resident = role ? RESIDENT_ROLES.includes(role) : isResident();
  return dark && resident;
}
