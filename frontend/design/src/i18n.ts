import { useCallback, useSyncExternalStore } from 'react';
import { STRINGS } from './i18n-strings';

/**
 * The language of the resident screens. Each micro-frontend bundles its own copy of this kit, so the choice lives in
 * localStorage and a window event, not in module state: picking a language on Me changes the tab bar (shell) and every
 * resident page at once. English is the source; Twi, Ga, Ewe and Hausa are drafts (see i18n-strings.ts). Dagbani is
 * listed but can't be picked until a native speaker writes it, as in HealthConnect.
 */
export type LangCode = 'en' | 'tw' | 'gaa' | 'ee' | 'ha' | 'dag';

export interface AppLanguage {
  code: LangCode;
  /** The language's name in itself. */
  name: string;
  /** The name an English speaker knows it by. */
  englishName: string;
  ready: boolean;
  draft: boolean;
}

export const APP_LANGUAGES: readonly AppLanguage[] = [
  { code: 'en', name: 'English', englishName: 'English', ready: true, draft: false },
  { code: 'tw', name: 'Twi', englishName: 'Twi (Akan)', ready: true, draft: true },
  { code: 'gaa', name: 'Gã', englishName: 'Ga', ready: true, draft: true },
  { code: 'ee', name: 'Eʋegbe', englishName: 'Ewe', ready: true, draft: true },
  { code: 'ha', name: 'Hausa', englishName: 'Hausa', ready: true, draft: true },
  { code: 'dag', name: 'Dagbanli', englishName: 'Dagbani', ready: false, draft: true },
];

/** "Twi (Akan)", "Gã · Ga": what a language is called in a picker. */
export const languageLabel = (l: AppLanguage): string => (l.englishName.startsWith(l.name) ? l.englishName : `${l.name} · ${l.englishName}`);

const STORAGE_KEY = 'smartcity.lang';
const EVENT = 'smartcity:lang';

const isReady = (code: string | null): code is LangCode => APP_LANGUAGES.some((l) => l.code === code && l.ready);

export const getLang = (): LangCode => {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return isReady(saved) ? saved : 'en';
  } catch {
    return 'en';
  }
};

export const setLang = (code: LangCode): void => {
  if (!isReady(code)) {
    return;
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, code);
  } catch {
    // storage blocked: the choice lasts until reload
  }
  document.documentElement.lang = code;
  window.dispatchEvent(new Event(EVENT));
};

const subscribe = (onChange: () => void): (() => void) => {
  const onStorage = (e: StorageEvent): void => {
    if (e.key === STORAGE_KEY) onChange();
  };
  window.addEventListener(EVENT, onChange);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener('storage', onStorage);
  };
};

/** `text` in `lang`, with {name} filled in from `vars`. Falls back to the English. */
export const translate = (lang: LangCode, text: string, vars?: Record<string, string | number>): string => {
  const own = lang === 'en' || lang === 'dag' ? undefined : STRINGS[text]?.[lang];
  let out = own ?? text;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      out = out.split(`{${k}}`).join(String(v));
    }
  }
  return out;
};

/** The chosen language and a `t` for it. Re-renders when the language changes anywhere on the page. */
export function useLang(): { lang: LangCode; language: AppLanguage; t: (text: string, vars?: Record<string, string | number>) => string; setLang: (code: LangCode) => void } {
  const lang = useSyncExternalStore(subscribe, getLang, () => 'en' as LangCode);
  const t = useCallback((text: string, vars?: Record<string, string | number>) => translate(lang, text, vars), [lang]);
  return { lang, language: APP_LANGUAGES.find((l) => l.code === lang) ?? APP_LANGUAGES[0], t, setLang };
}
