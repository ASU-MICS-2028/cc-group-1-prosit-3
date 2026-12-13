import React from 'react';
import { Link } from 'react-router-dom';
import { APP_LANGUAGES, BrandLogoStacked, ButtonLink, useLang } from '@smartcity/design';

export function Welcome(): React.ReactElement {
  const { t, lang, language, setLang } = useLang();
  return (
    <div className="mx-auto flex w-full max-w-[440px] flex-col gap-5 pt-4 text-ink">
      <div className="relative mx-auto flex h-56 w-full items-center justify-center overflow-hidden rounded-card bg-brand-tint">
        <span aria-hidden="true" className="absolute -right-8 -top-10 h-40 w-40 rounded-full bg-[rgba(0,102,255,0.12)]" />
        <BrandLogoStacked className="relative h-36 w-auto" />
      </div>
      <h1 className="text-[28px] font-semibold leading-tight">{t('Your part of Accra, in your pocket')}</h1>
      <p className="text-[15px] text-muted">{t("See your area's air, bins, power and water, report problems, and have a say in how the city's AI makes decisions.")}</p>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">{t('Choose your language')}</legend>
        <div className="flex flex-wrap gap-2">
          {APP_LANGUAGES.filter((l) => l.ready).map((l) => (
            <button
              key={l.code}
              type="button"
              lang={l.code}
              aria-pressed={lang === l.code}
              onClick={() => setLang(l.code)}
              className={`rounded-full border px-4 py-2 text-sm ${lang === l.code ? 'border-brand bg-brand-tint font-medium text-brand-dark' : 'border-line hover:bg-raised'}`}
            >
              {l.name}
            </button>
          ))}
        </div>
        {language.draft ? <p className="text-xs text-muted">{t('This language is a first draft. Tell us if a word is wrong.')}</p> : null}
      </fieldset>
      <ButtonLink to="/citizen/sign-in" className="h-14 text-base">
        {t('Get started')}
      </ButtonLink>
      <Link to="/citizen" className="text-center text-sm font-medium text-brand">
        {t('I already have an account')}
      </Link>
    </div>
  );
}
