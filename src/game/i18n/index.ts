import { useSyncExternalStore } from 'react';
import { ar } from './locales/ar';
import { arEG } from './locales/ar-EG';
import { en } from './locales/en';
import {
  LOCALE_OPTIONS,
  type Locale,
  type LocaleOption,
  type PluralCategory,
  type PluralEntry,
  type TranslationDict,
  type TranslationValue,
  type TranslationVars,
} from './types';

export type { Locale, LocaleOption, PluralCategory, PluralEntry, TranslationDict, TranslationValue, TranslationVars };
export { LOCALE_OPTIONS };

const DICTS: Record<Locale, TranslationDict> = {
  en,
  ar,
  'ar-EG': arEG,
};

let currentLocale: Locale = 'en';
const listeners = new Set<() => void>();
const pluralRulesCache = new Map<string, Intl.PluralRules>();

export function isValidLocale(value: unknown): value is Locale {
  return value === 'en' || value === 'ar' || value === 'ar-EG';
}

export function detectInitialLocale(): Locale {
  if (typeof navigator === 'undefined') return 'en';
  const candidates =
    Array.isArray(navigator.languages) && navigator.languages.length > 0
      ? navigator.languages
      : [navigator.language];
  for (const raw of candidates) {
    if (!raw) continue;
    const norm = raw.toLowerCase();
    if (norm === 'ar-eg' || norm.startsWith('ar-eg-')) return 'ar-EG';
    if (norm === 'ar' || norm.startsWith('ar-')) return 'ar';
    if (norm === 'en' || norm.startsWith('en-')) return 'en';
  }
  return 'en';
}

export function getLocale(): Locale {
  return currentLocale;
}

export function setLocale(locale: Locale): void {
  if (!isValidLocale(locale) || locale === currentLocale) return;
  currentLocale = locale;
  for (const listener of listeners) listener();
}

export function subscribeLocale(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getLocaleOption(locale: Locale = currentLocale): LocaleOption {
  return LOCALE_OPTIONS.find((opt) => opt.code === locale) ?? LOCALE_OPTIONS[0];
}

export function isRtl(locale: Locale = currentLocale): boolean {
  return getLocaleOption(locale).dir === 'rtl';
}

export function registerTranslations(locale: Locale, entries: TranslationDict): void {
  Object.assign(DICTS[locale], entries);
}

function getPluralRules(locale: Locale): Intl.PluralRules {
  let pr = pluralRulesCache.get(locale);
  if (!pr) {
    pr = new Intl.PluralRules(locale === 'ar-EG' ? 'ar-EG' : locale);
    pluralRulesCache.set(locale, pr);
  }
  return pr;
}

function interpolate(template: string, vars?: TranslationVars): string {
  if (!vars) return template;
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, name: string) => {
    const val = vars[name];
    return val === undefined || val === null ? match : String(val);
  });
}

function lookupRaw(key: string, locale: Locale): TranslationValue | undefined {
  const active = DICTS[locale];
  if (active && Object.prototype.hasOwnProperty.call(active, key)) {
    return active[key];
  }
  if (locale !== 'en') {
    const fallbackDict = DICTS.en;
    if (fallbackDict && Object.prototype.hasOwnProperty.call(fallbackDict, key)) {
      return fallbackDict[key];
    }
  }
  return undefined;
}

export function t(key: string, vars?: TranslationVars, fallback?: string): string {
  const raw = lookupRaw(key, currentLocale);
  if (typeof raw === 'string') return interpolate(raw, vars);
  if (raw && typeof raw === 'object') return interpolate(raw.other, vars);
  return interpolate(fallback ?? key, vars);
}

export function tp(key: string, count: number, vars?: TranslationVars): string {
  const mergedVars: TranslationVars = { ...vars, count };
  const activeDict = DICTS[currentLocale];
  let entry = activeDict && Object.prototype.hasOwnProperty.call(activeDict, key) ? activeDict[key] : undefined;
  let effectiveLocale: Locale = currentLocale;

  if (!entry && currentLocale !== 'en') {
    entry = DICTS.en[key];
    effectiveLocale = 'en';
  }

  if (typeof entry === 'string') return interpolate(entry, mergedVars);
  if (entry && typeof entry === 'object') {
    const category = getPluralRules(effectiveLocale).select(Math.abs(count)) as PluralCategory;
    const template =
      (count === 0 && entry.zero) ||
      (count === 1 && entry.one) ||
      (count === 2 && entry.two) ||
      entry[category] ||
      entry.other;
    return interpolate(template, mergedVars);
  }
  return interpolate(key, mergedVars);
}

export function tc(key: string, context: string, vars?: TranslationVars, fallback?: string): string {
  const contextualKey = `${key}.${context}`;
  const contextual = lookupRaw(contextualKey, currentLocale);
  if (contextual !== undefined) {
    return t(contextualKey, vars, fallback);
  }
  return t(key, vars, fallback);
}

export function formatNumber(value: number, options?: Intl.NumberFormatOptions): string {
  const intlLocale = currentLocale === 'en' ? 'en-US' : `${currentLocale}-u-nu-latn`;
  return new Intl.NumberFormat(intlLocale, options).format(value);
}

export function formatPercent(fractionOrPct: number, isFraction = true): string {
  const pct = isFraction ? Math.round(fractionOrPct * 100) : Math.round(fractionOrPct);
  return `${formatNumber(pct)}%`;
}

export function useLocale(): Locale {
  return useSyncExternalStore(subscribeLocale, getLocale, getLocale);
}

export function useI18n() {
  const locale = useLocale();
  const option = getLocaleOption(locale);
  return {
    locale,
    dir: option.dir,
    isRtl: option.dir === 'rtl',
    t,
    tp,
    tc,
    formatNumber,
    formatPercent,
  };
}
